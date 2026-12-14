const mongoose = require('mongoose');

const findingSchema = new mongoose.Schema(
  {
    claim: { type: String, default: '' },
    issue: { type: String, default: '' },
    severity: { type: String, default: 'Medium' },
    explanation: { type: String, default: '' },
    correction: { type: String, default: '' },
    guideline_reference: { type: String, default: '' },
  },
  { _id: false }
);

const unverifiedClaimSchema = new mongoose.Schema(
  {
    claim: { type: String, default: '' },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const chunkSchema = new mongoose.Schema(
  {
    documentTitle: { type: String, default: '' },
    chunkText: { type: String, default: '' },
    score: { type: Number, default: 0 },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    creatorName: {
      type: String,
      required: true,
      trim: true,
    },
    categoryId: {
      type: String,
      default: null,
      index: true,
    },
    categoryName: {
      type: String,
      default: 'General',
      trim: true,
    },
    inputType: {
      type: String,
      enum: ['text', 'file'],
      required: true,
    },
    originalFileName: {
      type: String,
      default: null,
    },
    contentToAudit: {
      type: String,
      required: true,
    },

    // Gemini RAG Audit Report (real-world admin audit details)
    auditReport: {
      audit_summary: {
        compliance_status: {
          type: String,
          required: true,
          default: 'Unknown',
        },
        compliance_score: {
          type: Number,
          required: true,
          default: 0,
        },
        summary: {
          type: String,
          default: 'No summary available',
        },
        total_violations_identified: {
          type: Number,
          default: 0,
        },
      },
      violations: [findingSchema],
      audit_findings: [findingSchema],
      recommendations: [{ type: String }],
      unverified_or_out_of_scope_claims: [unverifiedClaimSchema],
    },

    // RAG Chunks Citations used during audit
    relevantChunks: [chunkSchema],

    // Human-in-the-Loop Decision & Admin Message to Creator
    status: {
      type: String,
      enum: ['PENDING_REVIEW', 'APPROVED', 'REJECTED'],
      default: 'PENDING_REVIEW',
      index: true,
    },
    adminNotes: {
      type: String,
      default: '',
      trim: true,
    },
    reviewedBy: {
      type: String,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Submission', submissionSchema);