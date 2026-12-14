const mongoose = require('mongoose');
const Submission = require('../models/Submission');

const ALLOWED_STATUSES = ['PENDING_REVIEW', 'APPROVED', 'REJECTED'];

function normalizeFinding(item) {
  if (typeof item === 'string') {
    return {
      claim: item,
      issue: item,
      severity: 'Medium',
      explanation: '',
      correction: '',
      guideline_reference: '',
    };
  }

  const claim =
    item?.claim || item?.issue || item?.rule || item?.violation || 'Flagged item';
  const issue =
    item?.issue || item?.claim || item?.rule || item?.violation || 'Compliance issue';

  return {
    claim,
    issue,
    severity: item?.severity || 'Medium',
    explanation: item?.explanation || item?.reason || item?.details || '',
    correction: item?.correction || item?.suggested_correction || item?.fix || '',
    guideline_reference:
      item?.guideline_reference || item?.reference || item?.source || '',
  };
}

function normalizeUnverifiedClaims(rawClaims) {
  let list = rawClaims;

  if (typeof list === 'string') {
    const trimmed = list.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      list = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [{ claim: trimmed, note: '' }];
    }
  }

  if (!Array.isArray(list)) return [];

  const flattened = [];
  for (const item of list) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('[')) {
        try {
          const parsedArr = JSON.parse(trimmed);
          if (Array.isArray(parsedArr)) {
            flattened.push(...parsedArr);
            continue;
          }
        } catch {
          // fallback to plain string claim
        }
      }
      flattened.push({ claim: trimmed, note: '' });
    } else if (item && typeof item === 'object') {
      flattened.push({
        claim: String(item.claim || item.statement || '').trim(),
        note: String(item.note || item.reason || item.explanation || '').trim(),
      });
    }
  }

  return flattened.filter((entry) => entry.claim || entry.note);
}

function normalizeChunks(chunks) {
  if (!Array.isArray(chunks)) return [];
  return chunks.map((chunk, idx) => ({
    documentTitle:
      chunk?.documentTitle || chunk?.title || `Document Source ${idx + 1}`,
    chunkText: chunk?.chunkText || chunk?.textChunk || chunk?.text || chunk?.content || '',
    score:
      typeof chunk?.score === 'number' ? chunk.score : Number(chunk?.score) || 0,
  }));
}

function normalizeAuditReport(auditReport = {}) {
  const rawFindings = Array.isArray(auditReport?.violations)
    ? auditReport.violations
    : Array.isArray(auditReport?.audit_findings)
      ? auditReport.audit_findings
      : [];

  const normalizedFindings = rawFindings.map(normalizeFinding);

  const score =
    auditReport?.overall_compliance_score ??
    auditReport?.compliance_score ??
    auditReport?.audit_summary?.compliance_score ??
    0;

  const status =
    auditReport?.compliance_status ||
    auditReport?.audit_summary?.compliance_status ||
    'Unknown';

  const summary =
    typeof auditReport?.audit_summary === 'string'
      ? auditReport.audit_summary
      : auditReport?.audit_summary?.summary ||
        auditReport?.summary ||
        'No summary available';

  const totalViolations =
    auditReport?.audit_summary?.total_violations_identified ??
    auditReport?.total_violations_identified ??
    normalizedFindings.length;

  return {
    audit_summary: {
      compliance_status: status,
      compliance_score: Number(score) || 0,
      summary,
      total_violations_identified: Number(totalViolations) || 0,
    },
    violations: normalizedFindings,
    audit_findings: normalizedFindings,
    recommendations: Array.isArray(auditReport?.recommendations)
      ? auditReport.recommendations
      : [],
    unverified_or_out_of_scope_claims: normalizeUnverifiedClaims(
      auditReport?.unverified_or_out_of_scope_claims
    ),
  };
}

// 1. Creator submits audit report to Admin queue
exports.submitAudit = async (req, res) => {
  try {
    const {
      creatorId: bodyCreatorId,
      creatorName,
      categoryId,
      categoryName,
      inputType,
      originalFileName,
      contentToAudit,
      auditReport,
      relevantChunks,
    } = req.body;

    if (!inputType || !contentToAudit) {
      return res.status(400).json({
        success: false,
        message: 'inputType and contentToAudit are required.',
      });
    }

    const rawCreatorId =
      req.user?.userId || req.user?._id || req.user?.id || bodyCreatorId || null;
    const creatorId =
      rawCreatorId && mongoose.Types.ObjectId.isValid(rawCreatorId)
        ? rawCreatorId
        : null;

    const resolvedCreatorName =
      (typeof creatorName === 'string' && creatorName.trim()) ||
      req.user?.name ||
      req.user?.fullName ||
      req.user?.username ||
      req.user?.email ||
      'Creator';

    const newSubmission = new Submission({
      creatorId,
      creatorName: resolvedCreatorName,
      categoryId: categoryId || null,
      categoryName:
        (typeof categoryName === 'string' && categoryName.trim()) || 'General',
      inputType,
      originalFileName: originalFileName || null,
      contentToAudit,
      auditReport: normalizeAuditReport(auditReport),
      relevantChunks: normalizeChunks(relevantChunks),
      status: 'PENDING_REVIEW',
      adminNotes: '',
      reviewedBy: null,
      reviewedAt: null,
    });

    await newSubmission.save();

    return res.status(201).json({
      success: true,
      message: 'Audit report submitted to Admin for review.',
      data: newSubmission,
    });
  } catch (error) {
    console.error('Error saving submission:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

// 2. Creator views own submissions (status, score, findings, and admin message)
exports.getMySubmissions = async (req, res) => {
  try {
    const userId = req.user?.userId || req.user?._id || req.user?.id;
    const creatorNameQuery = req.query.creatorName?.trim();
    const statusFilter = req.query.status?.trim();

    const filter = {};

    if (userId) {
      filter.$or = [{ creatorId: userId }];
      if (creatorNameQuery) {
        filter.$or.push({ creatorName: creatorNameQuery });
      }
    } else if (creatorNameQuery) {
      filter.creatorName = creatorNameQuery;
    }

    if (statusFilter && ALLOWED_STATUSES.includes(statusFilter)) {
      filter.status = statusFilter;
    }

    const submissions = await Submission.find(filter).sort({ createdAt: -1 });
    return res.json({ success: true, submissions });
  } catch (error) {
    console.error('Error fetching creator submissions:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

// 3. Admin fetches all submissions (with optional status filter & summary counts)
exports.getAllSubmissions = async (req, res) => {
  try {
    const statusFilter = req.query.status?.trim();
    const query =
      statusFilter && ALLOWED_STATUSES.includes(statusFilter)
        ? { status: statusFilter }
        : {};

    const [submissions, pendingCount, approvedCount, rejectedCount] =
      await Promise.all([
        Submission.find(query).sort({ createdAt: -1 }),
        Submission.countDocuments({ status: 'PENDING_REVIEW' }),
        Submission.countDocuments({ status: 'APPROVED' }),
        Submission.countDocuments({ status: 'REJECTED' }),
      ]);

    return res.json({
      success: true,
      counts: {
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        total: pendingCount + approvedCount + rejectedCount,
      },
      submissions,
    });
  } catch (error) {
    console.error('Error fetching submissions:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

// 4. Admin fetches single submission with full audit & RAG chunk details
exports.getSubmissionById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid submission ID.',
      });
    }

    const submission = await Submission.findById(req.params.id);
    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found.',
      });
    }

    return res.json({ success: true, submission });
  } catch (error) {
    console.error('Error fetching submission details:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

// 5. Admin approves or rejects submission and sends feedback/message to Creator
exports.updateStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid submission ID.',
      });
    }

    const { status, adminNotes } = req.body;

    if (!['APPROVED', 'REJECTED', 'PENDING_REVIEW'].includes(status)) {
      return res.status(400).json({
        success: false,
        message:
          'Invalid status. Allowed values: APPROVED, REJECTED, PENDING_REVIEW.',
      });
    }

    const updatePayload = {
      status,
      adminNotes: typeof adminNotes === 'string' ? adminNotes.trim() : '',
      reviewedBy: req.user?.email || req.user?.userId || 'Admin',
      reviewedAt: status === 'PENDING_REVIEW' ? null : new Date(),
    };

    const updated = await Submission.findByIdAndUpdate(
      req.params.id,
      updatePayload,
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found.',
      });
    }

    return res.json({
      success: true,
      message: `Submission marked as ${status}.`,
      updated,
    });
  } catch (error) {
    console.error('Error updating submission status:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};