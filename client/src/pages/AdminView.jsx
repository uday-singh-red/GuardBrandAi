import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaExclamationTriangle,
  FaShieldAlt,
  FaBookOpen,
  FaLightbulb,
  FaFileAlt,
  FaChevronDown,
  FaChevronUp,
  FaPaperPlane,
  FaUserCheck,
  FaCalendarAlt,
  FaTimes,
} from 'react-icons/fa';
import {
  getAllSubmissionsAPI,
  updateSubmissionStatusAPI,
} from '../services/submissionServices';
import './AdminView.css';

function toLocalDateInputValue(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTimestamp(dateInput) {
  if (!dateInput) return 0;
  const ts = new Date(dateInput).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

export default function AdminView() {
  const [submissions, setSubmissions] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, total: 0 });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  // Expanded submission strips map: { [submissionId]: boolean }
  const [expandedById, setExpandedById] = useState({});

  // Per-submission custom admin message state: { [submissionId]: "message text" }
  const [notesById, setNotesById] = useState({});

  // Track expanded chunk: `${submissionId}-${chunkIndex}` or null
  const [expandedChunkKey, setExpandedChunkKey] = useState(null);

  const isAllDatesActive = !selectedDate;

  // 1. Fetch all submissions + counts from backend
  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAllSubmissionsAPI(statusFilter);
      const list = Array.isArray(data.submissions) ? [...data.submissions] : [];

      // Sort strictly from recent to past
      list.sort((a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt));

      setSubmissions(list);

      if (data.counts) {
        setCounts(data.counts);
      }

      // Seed notes input with existing adminNotes if present
      setNotesById((prev) => {
        const next = { ...prev };
        list.forEach((item) => {
          if (next[item._id] === undefined) {
            next[item._id] = item.adminNotes || '';
          }
        });
        return next;
      });
    } catch (err) {
      console.error('Failed to fetch submissions:', err);
      setFeedbackBanner({
        type: 'error',
        text: err.message || 'Failed to load submissions from backend.',
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  const filteredSubmissions = useMemo(() => {
    const baseList = !selectedDate
      ? submissions
      : submissions.filter(
          (sub) => toLocalDateInputValue(sub.createdAt) === selectedDate
        );

    return [...baseList].sort(
      (a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt)
    );
  }, [submissions, selectedDate]);

  const toggleSubmissionStrip = (id) => {
    setExpandedById((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleNoteChange = (id, value) => {
    setNotesById((prev) => ({
      ...prev,
      [id]: value,
    }));
  };

  // 2. Send custom message + Approve / Reject status to backend
  const handleUpdateStatus = async (id, status) => {
    setSubmittingId(id);
    setFeedbackBanner(null);

    const typedMessage = (notesById[id] || '').trim();
    const finalMessage =
      typedMessage ||
      (status === 'APPROVED'
        ? 'Approved for publishing after review.'
        : 'Rejected due to policy or compliance issues.');

    try {
      const data = await updateSubmissionStatusAPI(id, {
        status,
        adminNotes: finalMessage,
      });

      setNotesById((prev) => ({
        ...prev,
        [id]: data.updated?.adminNotes ?? finalMessage,
      }));
      setFeedbackBanner({
        type: 'success',
        text: `Submission marked as ${status} and message saved for creator.`,
      });
      await fetchSubmissions();
    } catch (err) {
      console.error('Failed to update status:', err);
      setFeedbackBanner({
        type: 'error',
        text: err.message || 'Could not update submission status.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const toggleChunk = (subId, cIndex) => {
    const key = `${subId}-${cIndex}`;
    setExpandedChunkKey((prevKey) => (prevKey === key ? null : key));
  };

  return (
    <div className="view-section admin-view">
      <div className="admin-hero">
        <div className="hero-icon">
          <FaShieldAlt />
        </div>
        <div className="hero-copy">
          <span className="eyebrow">INKLOOM AI · GOVERNANCE CONTROL</span>
          <h2>Admin Governance Dashboard</h2>
          <p>
            Review creator submissions, verify AI audits, inspect flagged claims, send custom feedback, and manage approvals.
          </p>
        </div>
      </div>

      {/* Summary Counts, Status Filter & Date Wise Filter */}
      <div className="admin-toolbar">
        <div className="status-filter-group">
          {[
            { key: 'ALL', label: 'All', count: counts.total },
            { key: 'PENDING_REVIEW', label: 'PENDING REVIEW', count: counts.pending },
            { key: 'APPROVED', label: 'APPROVED', count: counts.approved },
            { key: 'REJECTED', label: 'REJECTED', count: counts.rejected },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              className={`filter-pill-btn ${statusFilter === item.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(item.key)}
            >
              <span>{item.label}</span>
              <span className="filter-pill-count">{item.count ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="date-filter-group">
          <button
            type="button"
            className={`all-dates-btn ${isAllDatesActive ? 'active' : ''}`}
            onClick={() => setSelectedDate('')}
          >
            All Dates
          </button>

          <label htmlFor="admin-date-filter" className="date-filter-label">
            <FaCalendarAlt />
            <span>Date</span>
          </label>

          <input
            id="admin-date-filter"
            type="date"
            className="date-filter-input"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />

          {selectedDate && (
            <button
              type="button"
              className="clear-date-btn"
              onClick={() => setSelectedDate('')}
              title="Clear selected date"
            >
              <FaTimes />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {feedbackBanner && (
        <div className={`feedback-banner ${feedbackBanner.type}`}>
          {feedbackBanner.text}
        </div>
      )}

      {loading ? (
        <p>Loading submissions from database...</p>
      ) : (
        <div className="submissions-list">
          {filteredSubmissions.length === 0 ? (
            <p>
              {selectedDate
                ? `No submissions found for ${selectedDate}.`
                : 'No submissions found for this filter.'}
            </p>
          ) : (
            filteredSubmissions.map((sub) => {
              const isOpen = Boolean(expandedById[sub._id]);
              const auditReport = sub.auditReport || {};
              const summary = auditReport.audit_summary || {};
              const findings =
                auditReport.violations && auditReport.violations.length > 0
                  ? auditReport.violations
                  : auditReport.audit_findings || [];
              const recommendations = auditReport.recommendations || [];
              const unverifiedClaims = auditReport.unverified_or_out_of_scope_claims || [];
              const chunks = Array.isArray(sub.relevantChunks)
                ? sub.relevantChunks.filter(
                    (c) => c && (c.chunkText || c.textChunk || c.text || c.documentTitle)
                  )
                : [];

              const complianceText = String(summary.compliance_status || '');
              const isCompliant =
                complianceText.toLowerCase().includes('compliant') &&
                !complianceText.toLowerCase().includes('non-compliant');

              const previewContent = sub.contentToAudit || 'Uploaded File';
              const shortPreview =
                previewContent.length > 72
                  ? `${previewContent.slice(0, 72)}...`
                  : previewContent;

              const statusClass = sub.status
                ? sub.status.toLowerCase()
                : 'pending_review';

              return (
                <div
                  key={sub._id}
                  className={`submission-card ${isOpen ? 'is-expanded' : 'is-strip'}`}
                >
                  {/* Compact Clickable Strip Header */}
                  <div
                    className="sub-header submission-strip"
                    role="button"
                    tabIndex={0}
                    aria-expanded={isOpen}
                    onClick={() => toggleSubmissionStrip(sub._id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSubmissionStrip(sub._id);
                      }
                    }}
                  >
                    <div className="creator-meta">
                      <strong className="strip-creator-name">
                        {sub.creatorName || 'Creator'}
                      </strong>
                      <span className="strip-meta-item">
                        · <strong>Category:</strong> {sub.categoryName || 'General'}
                      </span>
                      <span className="strip-meta-item">
                        · <strong>Score:</strong> {summary.compliance_score ?? 0}/100
                      </span>
                      <span className="strip-preview-text">· {shortPreview}</span>
                      <span className="sub-date">
                        {sub.createdAt ? new Date(sub.createdAt).toLocaleString() : ''}
                      </span>
                      {sub.originalFileName && (
                        <span className="file-tag">
                          <FaFileAlt /> {sub.originalFileName}
                        </span>
                      )}
                    </div>

                    <div className="strip-right-controls">
                      <span className={`status-badge ${statusClass}`}>
                        {sub.status === 'PENDING_REVIEW' && <FaClock />}
                        {sub.status === 'APPROVED' && <FaCheckCircle />}
                        {sub.status === 'REJECTED' && <FaTimesCircle />}
                        <span>{sub.status ? sub.status.replace('_', ' ') : 'PENDING REVIEW'}</span>
                      </span>

                      <span className="chevron-icon">
                        {isOpen ? <FaChevronUp /> : <FaChevronDown />}
                      </span>
                    </div>
                  </div>

                  {/* Expandable Full Report & Review Panel */}
                  {isOpen && (
                    <div className="submission-expanded-content">
                      <div className="sub-body">
                        <p>
                          <strong>Creator:</strong> {sub.creatorName || 'Creator'}
                          {sub.creatorId ? ` (ID: ${sub.creatorId})` : ''}
                          {' · '}
                          <strong>Category:</strong> {sub.categoryName || 'General'}
                          {' · '}
                          <strong>Type:</strong> {sub.inputType || 'text'}
                        </p>

                        <p>
                          <strong>Submitted Content:</strong> {sub.contentToAudit}
                        </p>

                        {/* Audit Summary & Score */}
                        <div className="audit-mini-report">
                          <div className="mini-report-top">
                            <span
                              className={`compliance-tag ${
                                isCompliant ? 'compliant' : 'non-compliant'
                              }`}
                            >
                              {summary.compliance_status || 'Unknown'}
                            </span>
                            <span className="score-tag">
                              Score: {summary.compliance_score ?? 0}/100
                            </span>
                            <span className="violations-count-tag">
                              Violations: {summary.total_violations_identified ?? findings.length}
                            </span>
                          </div>
                          <p className="summary-desc">
                            <strong>Audit Summary:</strong>{' '}
                            {summary.summary || 'No summary provided.'}
                          </p>
                        </div>

                        {/* Flagged Claims / Violations / Findings */}
                        {findings.length > 0 && (
                          <div className="admin-section-block">
                            <h4 className="section-title-heading">
                              <FaExclamationTriangle className="text-warning" /> Flagged Findings ({findings.length})
                            </h4>
                            <div className="admin-violations-list">
                              {findings.map((v, vIndex) => (
                                <div key={vIndex} className="admin-violation-item">
                                  <p>
                                    <strong>Claim / Issue:</strong> "{v.claim || v.issue}"
                                  </p>
                                  {v.severity && (
                                    <p>
                                      <strong>Severity:</strong> {v.severity}
                                    </p>
                                  )}
                                  {v.explanation && (
                                    <p>
                                      <strong>Explanation:</strong> {v.explanation}
                                    </p>
                                  )}
                                  {v.correction && (
                                    <p className="correction-text">
                                      <strong>Suggested Correction:</strong> {v.correction}
                                    </p>
                                  )}
                                  {v.guideline_reference && (
                                    <span className="ref-badge">
                                      <FaBookOpen /> {v.guideline_reference}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Unverified or Out-of-Scope Claims */}
                        {unverifiedClaims.length > 0 && (
                          <div className="admin-section-block">
                            <h4 className="section-title-heading">
                              <FaExclamationTriangle className="text-warning" /> Unverified / Out-of-Scope Claims ({unverifiedClaims.length})
                            </h4>
                            <ul className="admin-recs-list">
                              {unverifiedClaims.map((claimItem, idx) => {
                                const isObj = claimItem && typeof claimItem === 'object';
                                const claimText = isObj
                                  ? claimItem.claim
                                  : String(claimItem || '');
                                const noteText = isObj ? claimItem.note : '';

                                return (
                                  <li key={idx}>
                                    <div>
                                      <strong>Claim:</strong> {claimText || 'Not specified'}
                                      {noteText && (
                                        <div className="claim-note-subtext">
                                          <strong>Note:</strong> {noteText}
                                        </div>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        {/* Recommendations */}
                        {recommendations.length > 0 && (
                          <div className="admin-section-block">
                            <h4 className="section-title-heading">
                              <FaLightbulb className="text-accent" /> Actionable Recommendations
                            </h4>
                            <ul className="admin-recs-list">
                              {recommendations.map((rec, rIndex) => (
                                <li key={rIndex}>{rec}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Referenced RAG Chunks Accordion (only shown when non-empty) */}
                        {chunks.length > 0 && (
                          <div className="admin-section-block">
                            <h4 className="section-title-heading">
                              <FaBookOpen /> Referenced RAG Chunks ({chunks.length})
                            </h4>
                            <div className="chunks-accordion-list">
                              {chunks.map((chunk, cIndex) => {
                                const chunkKey = `${sub._id}-${cIndex}`;
                                const isExpanded = expandedChunkKey === chunkKey;
                                const chunkBodyText =
                                  chunk.chunkText ||
                                  chunk.textChunk ||
                                  chunk.text ||
                                  'No chunk text content available.';

                                return (
                                  <div
                                    key={chunk._id || cIndex}
                                    className={`chunk-accordion-item ${
                                      isExpanded ? 'expanded' : ''
                                    }`}
                                  >
                                    <div
                                      className="chunk-accordion-header"
                                      onClick={() => toggleChunk(sub._id, cIndex)}
                                    >
                                      <div className="chunk-title-group">
                                        <FaFileAlt className="chunk-file-icon" />
                                        <span>
                                          {chunk.documentTitle || `Document Source ${cIndex + 1}`}
                                        </span>
                                        {typeof chunk.score === 'number' && (
                                          <span className="chunk-score-pill">
                                            {chunk.score <= 1
                                              ? `${(chunk.score * 100).toFixed(1)}% match`
                                              : `Score: ${chunk.score}`}
                                          </span>
                                        )}
                                      </div>
                                      <span className="chevron-icon">
                                        {isExpanded ? <FaChevronUp /> : <FaChevronDown />}
                                      </span>
                                    </div>

                                    {isExpanded && (
                                      <div className="chunk-accordion-body">
                                        <p>{chunkBodyText}</p>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Custom Admin Message Input + Approve / Reject / Update Actions */}
                      <div className="admin-message-box">
                        <label htmlFor={`admin-note-${sub._id}`} className="admin-note-label">
                          <FaPaperPlane /> Message / Feedback for Creator:
                        </label>
                        <textarea
                          id={`admin-note-${sub._id}`}
                          rows={2}
                          className="admin-note-textarea"
                          placeholder="Write a message or feedback for the creator (visible to creator)..."
                          value={notesById[sub._id] ?? ''}
                          onChange={(e) => handleNoteChange(sub._id, e.target.value)}
                        />

                        <div className="admin-actions">
                          <button
                            type="button"
                            className="approve-btn"
                            disabled={submittingId === sub._id}
                            onClick={() => handleUpdateStatus(sub._id, 'APPROVED')}
                          >
                            <FaCheckCircle /> Approve & Publish
                          </button>
                          <button
                            type="button"
                            className="reject-btn"
                            disabled={submittingId === sub._id}
                            onClick={() => handleUpdateStatus(sub._id, 'REJECTED')}
                          >
                            <FaTimesCircle /> Reject
                          </button>
                          {sub.status !== 'PENDING_REVIEW' && (
                            <button
                              type="button"
                              className="reopen-btn"
                              disabled={submittingId === sub._id}
                              onClick={() => handleUpdateStatus(sub._id, 'PENDING_REVIEW')}
                            >
                              <FaClock /> Move Back to Pending
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Saved Admin Notes & Review Metadata */}
                      {(sub.adminNotes || sub.reviewedAt || sub.reviewedBy) && (
                        <div className="admin-notes-footer">
                          {sub.adminNotes && (
                            <p className="sent-message-text">
                              <strong>Sent Message to Creator:</strong> {sub.adminNotes}
                            </p>
                          )}
                          {(sub.reviewedBy || sub.reviewedAt) && (
                            <p className="reviewed-meta-text">
                              <FaUserCheck /> Reviewed by {sub.reviewedBy || 'Admin'}
                              {sub.reviewedAt
                                ? ` on ${new Date(sub.reviewedAt).toLocaleString()}`
                                : ''}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}