import React, { useState, useEffect, useCallback } from 'react';
import {
  FaCloudUploadAlt,
  FaFileAlt,
  FaEdit,
  FaExclamationTriangle,
  FaCheckCircle,
  FaQuestionCircle,
  FaBookOpen,
  FaLightbulb,
  FaPaperPlane,
  FaShieldAlt,
  FaTimes,
  FaClipboardCheck,
  FaClock,
  FaChevronDown,
  FaChevronUp,
  FaHistory,
  FaKey,
  FaTrash,
  FaTimesCircle,
  FaFolderOpen,
  FaMagic,
  FaUndo,
  FaSyncAlt,
  FaDownload,
  FaLock,
} from 'react-icons/fa';
import { getCategoriesAPI } from '../services/guidlineServices';
import { runAuditAPI } from '../services/auditServices';
import { apiRequest } from '../services/api';
import './CreaterView.css';

const STUDIO_STORAGE_KEY = 'guardbrand_creator_studio_state_v1';

function readPersistedStudioState() {
  try {
    const raw = sessionStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writePersistedStudioState(payload) {
  try {
    sessionStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or serialization issues
  }
}

function clearPersistedStudioState() {
  try {
    sessionStorage.removeItem(STUDIO_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function replaceClaimInText(sourceText, claim, correction) {
  if (!sourceText || !claim || typeof correction !== 'string') {
    return { ok: false, updatedText: sourceText };
  }

  if (sourceText.includes(claim)) {
    return {
      ok: true,
      updatedText: sourceText.replace(claim, correction),
    };
  }

  const normalizedClaim = claim.trim().replace(/\s+/g, ' ');
  if (!normalizedClaim) {
    return { ok: false, updatedText: sourceText };
  }

  const parts = normalizedClaim.split(' ').map((part) =>
    part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );
  const regex = new RegExp(parts.join('\\s+'));

  if (regex.test(sourceText)) {
    return {
      ok: true,
      updatedText: sourceText.replace(regex, correction),
    };
  }

  return { ok: false, updatedText: sourceText };
}

export default function CreatorView() {
  const persisted = readPersistedStudioState();

  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [categoryError, setCategoryError] = useState('');
  const [categoryId, setCategoryId] = useState(() => {
    return (
      persisted?.categoryId ||
      localStorage.getItem('guardbrand_selected_category_id') ||
      ''
    );
  });

  const [inputType, setInputType] = useState(() => persisted?.inputType || 'text');
  const [text, setText] = useState(() => persisted?.text || '');
  const [selectedFile, setSelectedFile] = useState(null);
  const [persistedFileMeta, setPersistedFileMeta] = useState(
    () => persisted?.fileMeta || null
  );

  // Live editable draft used for instant frontend fixes, re-audit, and admin submission
  const [editableContent, setEditableContent] = useState(
    () => persisted?.editableContent || ''
  );
  const [appliedFixes, setAppliedFixes] = useState(
    () => persisted?.appliedFixes || {}
  );
  const [undoSnapshots, setUndoSnapshots] = useState(
    () => persisted?.undoSnapshots || {}
  );

  const [auditResult, setAuditResult] = useState(
    () => persisted?.auditResult || null
  );
  // Locked while audit/upload request is in-flight; also preserved across refresh until unlocked or new file chosen
  const [isAuditingInProgress, setIsAuditingInProgress] = useState(
    () => Boolean(persisted?.isAuditingInProgress)
  );
  const [submitting, setSubmitting] = useState(false);
  const [statusNotice, setStatusNotice] = useState(
    () => persisted?.statusNotice || null
  );

  // Custom API Key State (localStorage supported)
  const [customApiKey, setCustomApiKey] = useState(() => {
    return localStorage.getItem('hackathon_custom_api_key') || '';
  });

  // Submissions history state
  const [mySubmissions, setMySubmissions] = useState([]);
  const [expandedSubId, setExpandedSubId] = useState(null);

  const showNotice = (type, message) => {
    setStatusNotice({ type, message });
  };

  // Persist studio state across tab switches and page refreshes
  useEffect(() => {
    const fileMeta = selectedFile
      ? {
          name: selectedFile.name,
          size: selectedFile.size,
          type: selectedFile.type,
        }
      : persistedFileMeta;

    writePersistedStudioState({
      categoryId,
      inputType,
      text,
      fileMeta,
      editableContent,
      appliedFixes,
      undoSnapshots,
      auditResult,
      isAuditingInProgress,
      statusNotice,
    });
  }, [
    categoryId,
    inputType,
    text,
    selectedFile,
    persistedFileMeta,
    editableContent,
    appliedFixes,
    undoSnapshots,
    auditResult,
    isAuditingInProgress,
    statusNotice,
  ]);

  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    setCategoryError('');
    try {
      const data = await getCategoriesAPI();
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.categories)
          ? data.categories
          : Array.isArray(data?.data)
            ? data.data
            : [];

      setCategories(list);

      if (list.length > 0) {
        setCategoryId((prevId) => {
          const exists = list.some(
            (c) => String(c._id || c.id) === String(prevId)
          );
          if (!prevId || !exists) {
            const defaultId = String(list[0]._id || list[0].id);
            localStorage.setItem('guardbrand_selected_category_id', defaultId);
            return defaultId;
          }
          return prevId;
        });
      }
    } catch (err) {
      console.error('Error fetching categories:', err);
      setCategoryError(err.message || 'Failed to load guideline categories.');
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  const fetchMySubmissions = useCallback(async () => {
    try {
      const data = await apiRequest('/api/submissions/all', { method: 'GET' });
      const submissionsList = Array.isArray(data?.submissions)
        ? data.submissions
        : Array.isArray(data?.data)
          ? data.data
          : [];

      if (data.success !== false) {
        const userSubs = submissionsList.filter(
          (sub) => sub.creatorName === 'Creator Uday'
        );
        setMySubmissions(userSubs);
      }
    } catch (err) {
      console.error('Error fetching creator submissions:', err);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
    fetchMySubmissions();
  }, [fetchCategories, fetchMySubmissions]);

  const handleCategoryChange = (e) => {
    if (isAuditingInProgress) return;
    const val = e.target.value;
    setCategoryId(val);
    setAuditResult(null);
    setAppliedFixes({});
    setUndoSnapshots({});
    if (val) {
      localStorage.setItem('guardbrand_selected_category_id', val);
    } else {
      localStorage.removeItem('guardbrand_selected_category_id');
    }
  };

  const handleInputTypeChange = (type) => {
    if (isAuditingInProgress) return;
    setInputType(type);
    setAuditResult(null);
    setAppliedFixes({});
    setUndoSnapshots({});
  };

  const handleFileSelection = (e) => {
    if (isAuditingInProgress) return;
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setPersistedFileMeta(
      file ? { name: file.name, size: file.size, type: file.type } : null
    );
  };

  const handleSaveApiKey = (e) => {
    const newKey = e.target.value.trim();
    setCustomApiKey(newKey);
    if (newKey) {
      localStorage.setItem('hackathon_custom_api_key', newKey);
    } else {
      localStorage.removeItem('hackathon_custom_api_key');
    }
  };

  const handleClearApiKey = () => {
    setCustomApiKey('');
    localStorage.removeItem('hackathon_custom_api_key');
    showNotice('info', 'Custom API key removed. Using default server key.');
  };

  // Run initial audit or re-audit updated live draft while locking concurrent uploads
  const executeAuditRequest = async (overrideContent = null) => {
    if (isAuditingInProgress) {
      showNotice(
        'info',
        'An audit/upload is already in progress. Please wait for the response.'
      );
      return;
    }

    setStatusNotice(null);

    if (!categoryId) {
      showNotice('error', 'Please select a guideline category before running the audit.');
      return;
    }

    const hasOverride = typeof overrideContent === 'string';
    const contentPayload = hasOverride
      ? overrideContent.trim()
      : inputType === 'text'
        ? text.trim()
        : '';

    if (!hasOverride && inputType === 'text' && !contentPayload) {
      showNotice('error', 'Please enter text content to audit.');
      return;
    }

    if (hasOverride && !contentPayload) {
      showNotice('error', 'Live draft is empty—cannot re-audit.');
      return;
    }

    if (!hasOverride && inputType === 'file' && !selectedFile) {
      showNotice(
        'error',
        persistedFileMeta
          ? `Page refreshed during upload. Please re-select "${persistedFileMeta.name}" to start a new audit.`
          : 'Please choose a file to audit.'
      );
      return;
    }

    setIsAuditingInProgress(true);
    setAppliedFixes({});
    setUndoSnapshots({});

    try {
      const data = await runAuditAPI({
        categoryId,
        content: contentPayload,
        file: !hasOverride && inputType === 'file' ? selectedFile : null,
        customApiKey,
      });

      setAuditResult(data);

      const extractedFromApi =
        data?.data?.extractedText ||
        data?.extractedText ||
        data?.data?.contentToAudit ||
        data?.contentToAudit ||
        '';

      if (hasOverride) {
        setEditableContent(overrideContent);
        if (inputType === 'text') {
          setText(overrideContent);
        }
        showNotice('success', 'Re-audit completed on your updated live draft.');
      } else if (inputType === 'text') {
        setEditableContent(text);
      } else if (extractedFromApi) {
        setEditableContent(extractedFromApi);
      } else if (selectedFile?.type === 'text/plain' && selectedFile.text) {
        const rawFileText = await selectedFile.text();
        setEditableContent(rawFileText);
      } else {
        setEditableContent(selectedFile?.name || 'Uploaded File');
      }
    } catch (error) {
      console.error('Audit Error:', error);
      showNotice('error', error.message || 'Audit failed to connect to server.');
    } finally {
      setIsAuditingInProgress(false);
    }
  };

  const handleRunAudit = async (e) => {
    if (e) e.preventDefault();
    setAuditResult(null);
    await executeAuditRequest(null);
  };

  const handleReAuditDraft = async () => {
    await executeAuditRequest(editableContent);
  };

  const handleDownloadCorrectedFile = () => {
    const activeFileName = selectedFile?.name || persistedFileMeta?.name;
    const baseName = activeFileName
      ? activeFileName.replace(/\.[^/.]+$/, '')
      : 'audited-content';
    const blob = new Blob([editableContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${baseName}-corrected.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice('success', `Downloaded ${baseName}-corrected.txt with your live changes.`);
  };

  const report =
    auditResult?.data?.auditReport ||
    auditResult?.auditReport ||
    auditResult?.data ||
    auditResult ||
    {};

  const violations = Array.isArray(report?.violations)
    ? report.violations
    : Array.isArray(report?.audit_findings)
      ? report.audit_findings
      : [];

  const recommendations = Array.isArray(report?.recommendations)
    ? report.recommendations
    : [];

  const unverified = Array.isArray(report?.unverified_or_out_of_scope_claims)
    ? report.unverified_or_out_of_scope_claims
    : [];

  const chunks = Array.isArray(auditResult?.data?.relevantChunks)
    ? auditResult.data.relevantChunks
    : Array.isArray(auditResult?.relevantChunks)
      ? auditResult.relevantChunks
      : [];

  const status =
    report?.compliance_status ||
    (typeof report?.audit_summary === 'object'
      ? report.audit_summary?.compliance_status
      : null) ||
    'Non-Compliant';

  const score =
    report?.compliance_score ??
    report?.overall_compliance_score ??
    (typeof report?.audit_summary === 'object'
      ? report.audit_summary?.compliance_score
      : null) ??
    'N/A';

  const summaryText =
    typeof report?.audit_summary === 'string'
      ? report.audit_summary
      : report?.audit_summary?.summary ||
        report?.summary ||
        'No audit summary available.';

  const normalizedStatus = String(status).toLowerCase();

  const isCompliant =
    normalizedStatus.includes('compliant') &&
    !normalizedStatus.includes('non-compliant');

  const scoreNumber = Number(score);
  const hasNumericScore =
    score !== 'N/A' &&
    score !== null &&
    score !== '' &&
    Number.isFinite(scoreNumber);

  const selectedCategoryObj = categories.find(
    (c) => String(c._id || c.id) === String(categoryId)
  );

  const handleApplySuggestion = (index, claim, correction) => {
    if (!correction || correction === 'No correction provided.') {
      showNotice('error', 'No suggested correction available for this item.');
      return;
    }

    const result = replaceClaimInText(editableContent, claim, correction);
    if (!result.ok) {
      showNotice(
        'error',
        'Flagged claim was not found in the live draft—edit it manually in the editor below.'
      );
      return;
    }

    setUndoSnapshots((prev) => ({
      ...prev,
      [index]: editableContent,
    }));
    setEditableContent(result.updatedText);
    if (inputType === 'text') {
      setText(result.updatedText);
    }
    setAppliedFixes((prev) => ({
      ...prev,
      [index]: true,
    }));
    showNotice('success', `Applied suggestion for Violation ${index + 1} in live draft.`);
  };

  const handleUndoSuggestion = (index) => {
    const previousText = undoSnapshots[index];
    if (typeof previousText !== 'string') return;

    setEditableContent(previousText);
    if (inputType === 'text') {
      setText(previousText);
    }
    setAppliedFixes((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    setUndoSnapshots((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    showNotice('info', `Reverted suggestion for Violation ${index + 1}.`);
  };

  const handleApplyAllSuggestions = () => {
    let workingText = editableContent;
    let appliedCount = 0;
    const nextApplied = { ...appliedFixes };
    const nextSnapshots = { ...undoSnapshots };

    violations.forEach((item, idx) => {
      if (nextApplied[idx]) return;
      const claimText = item.claim || item.issue || '';
      const correctionText =
        item.correction || item.suggested_correction || item.fix || '';
      if (!claimText || !correctionText) return;

      const res = replaceClaimInText(workingText, claimText, correctionText);
      if (res.ok) {
        nextSnapshots[idx] = workingText;
        workingText = res.updatedText;
        nextApplied[idx] = true;
        appliedCount += 1;
      }
    });

    if (appliedCount === 0) {
      showNotice('info', 'No matching unapplied claims found to replace automatically.');
      return;
    }

    setUndoSnapshots(nextSnapshots);
    setEditableContent(workingText);
    if (inputType === 'text') {
      setText(workingText);
    }
    setAppliedFixes(nextApplied);
    showNotice('success', `Applied ${appliedCount} suggestion(s) in live draft.`);
  };

  const handleSubmitToAdmin = async () => {
    if (!auditResult || isAuditingInProgress) return;

    setSubmitting(true);
    setStatusNotice(null);

    const extractedFileName =
      auditResult?.data?.originalFileName ||
      auditResult?.originalFileName ||
      auditResult?.data?.fileName ||
      auditResult?.fileName ||
      null;

    const activeFileName =
      selectedFile?.name || persistedFileMeta?.name || extractedFileName || null;

    const finalContent =
      inputType === 'file'
        ? activeFileName || 'Uploaded File'
        : editableContent.trim() || text.trim();

    const payload = {
      creatorName: 'Creator Uday',
      categoryId: categoryId || null,
      categoryName:
        selectedCategoryObj?.categoryName ||
        selectedCategoryObj?.name ||
        selectedCategoryObj?.title ||
        null,
      inputType,
      originalFileName: inputType === 'file' ? activeFileName : null,
      contentToAudit: finalContent,
      auditReport: {
        audit_summary: {
          summary: summaryText,
          compliance_status: status,
          compliance_score: hasNumericScore ? scoreNumber : 0,
          total_violations_identified: violations.length,
        },
        violations,
        audit_findings: violations,
        recommendations,
        unverified_or_out_of_scope_claims: unverified,
      },
      relevantChunks: chunks,
    };

    try {
      await apiRequest('/api/submissions/submit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      clearPersistedStudioState();
      setText('');
      setSelectedFile(null);
      setPersistedFileMeta(null);
      setEditableContent('');
      setAuditResult(null);
      setAppliedFixes({});
      setUndoSnapshots({});
      showNotice(
        'success',
        inputType === 'file'
          ? `File "${activeFileName || 'Uploaded File'}" submitted to Admin.`
          : 'Content submitted to Admin with full report details.'
      );

      fetchMySubmissions();
    } catch (error) {
      console.error('Submission Error:', error);
      showNotice('error', error.message || 'Failed to submit to Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleHistoryExpand = (id) => {
    setExpandedSubId((prev) => (prev === id ? null : id));
  };

  const displayFileName = selectedFile?.name || persistedFileMeta?.name || '';
  const displayFileSizeKb = selectedFile
    ? (selectedFile.size / 1024).toFixed(1)
    : persistedFileMeta?.size
      ? (persistedFileMeta.size / 1024).toFixed(1)
      : null;

  const isButtonDisabled =
    isAuditingInProgress ||
    !categoryId ||
    (inputType === 'text' ? !text.trim() : !selectedFile);

  const appliedCount = Object.values(appliedFixes).filter(Boolean).length;

  return (
    <main className="view-section creator-view">
      <section className="creator-hero">
        <div className="hero-icon">
          <FaShieldAlt />
        </div>

        <div className="hero-copy">
          <span className="eyebrow">GUARDBRAND AI · BRAND GOVERNANCE</span>
          <h1>Creator Content Studio</h1>
          <p className="subtitle">
            Select a guideline category, draft your content or upload a file,
            and run RAG-powered brand compliance auditing.
          </p>
        </div>
      </section>

      {isAuditingInProgress && (
        <div className="studio-lock-banner" role="alert">
          <div className="lock-banner-main">
            <FaLock />
            <span>
              Upload / RAG Audit in progress
              {displayFileName ? ` for "${displayFileName}"` : ''} — other file
              uploads and new audits are locked until a response arrives.
            </span>
          </div>
          <button
            type="button"
            className="unlock-stale-btn"
            onClick={() => setIsAuditingInProgress(false)}
            title="Use only if a request was interrupted before completing"
          >
            Release Lock
          </button>
        </div>
      )}

      {statusNotice && (
        <div
          className={`studio-notice-banner ${statusNotice.type}`}
          role="status"
        >
          <span>{statusNotice.message}</span>
          <button
            type="button"
            className="notice-dismiss-btn"
            onClick={() => setStatusNotice(null)}
            aria-label="Dismiss notification"
          >
            <FaTimes />
          </button>
        </div>
      )}

      <section className="hackathon-api-banner responsive-api-banner">
        <div className="api-banner-row">
          <div className="api-banner-copy">
            <h4>
              <FaKey className="api-key-icon" /> Demo API Key Configuration
            </h4>
            <p>
              Optional custom Gemini API key for live evaluation. Leave blank to
              use the default server key.
            </p>
          </div>

          <div className="api-input-group">
            <input
              type="password"
              placeholder="Paste API key (e.g. AIzaSy...)"
              value={customApiKey}
              onChange={handleSaveApiKey}
              disabled={isAuditingInProgress}
              className="api-key-input"
            />
            {customApiKey && (
              <button
                type="button"
                onClick={handleClearApiKey}
                disabled={isAuditingInProgress}
                title="Remove Custom Key"
                className="api-clear-btn"
              >
                <FaTrash /> <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <div
          className={`api-status-text ${customApiKey ? 'active' : 'default'}`}
        >
          Status:{' '}
          {customApiKey
            ? 'Custom API key active.'
            : 'Using default system environment key.'}
        </div>
      </section>

      <section className="input-panel">
        <div className="panel-heading responsive-panel-heading">
          <div>
            <span className="section-kicker">STEP 01</span>
            <h2>Select Category & Submit Content</h2>
          </div>

          <span className="secure-label">
            <FaShieldAlt />
            RAG Content Audit
          </span>
        </div>

        <div className="category-selector-box">
          <div className="category-label-row">
            <label htmlFor="audit-category-select">
              <FaFolderOpen /> Guideline Category
            </label>
            <button
              type="button"
              onClick={fetchCategories}
              disabled={loadingCategories || isAuditingInProgress}
              className="mini-refresh-btn"
            >
              {loadingCategories ? 'Loading...' : 'Reload Categories'}
            </button>
          </div>

          {categoryError ? (
            <div className="category-error-box">
              <span>{categoryError}</span>
              <button
                type="button"
                onClick={fetchCategories}
                disabled={isAuditingInProgress}
                className="mini-refresh-btn"
              >
                Retry
              </button>
            </div>
          ) : (
            <select
              id="audit-category-select"
              value={categoryId}
              onChange={handleCategoryChange}
              disabled={
                isAuditingInProgress ||
                loadingCategories ||
                categories.length === 0
              }
              className="category-select-input"
            >
              {categories.length === 0 ? (
                <option value="">
                  {loadingCategories
                    ? 'Loading categories...'
                    : 'No categories available — create one first'}
                </option>
              ) : (
                <>
                  <option value="">-- Choose a Guideline Category --</option>
                  {categories.map((cat) => {
                    const id = String(cat._id || cat.id);
                    const title =
                      cat.categoryName ||
                      cat.name ||
                      cat.title ||
                      `Category ${id}`;
                    return (
                      <option key={id} value={id}>
                        {title}
                      </option>
                    );
                  })}
                </>
              )}
            </select>
          )}

          {selectedCategoryObj && (
            <p className="category-desc-hint">
              Selected Category:{' '}
              <strong>
                {selectedCategoryObj.categoryName ||
                  selectedCategoryObj.name ||
                  selectedCategoryObj.title}
              </strong>
              {selectedCategoryObj.description
                ? ` — ${selectedCategoryObj.description}`
                : ''}
            </p>
          )}
        </div>

        <div className="input-type-tabs">
          <button
            type="button"
            className={`tab-btn ${inputType === 'text' ? 'active-tab' : ''}`}
            disabled={isAuditingInProgress}
            onClick={() => handleInputTypeChange('text')}
          >
            <FaEdit />
            <span>Text Input</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${inputType === 'file' ? 'active-tab' : ''}`}
            disabled={isAuditingInProgress}
            onClick={() => handleInputTypeChange('file')}
          >
            <FaFileAlt />
            <span>File Upload</span>
          </button>
        </div>

        <div className="editor-box">
          {inputType === 'text' ? (
            <div className="text-editor">
              <label htmlFor="creator-content">Your content</label>

              <textarea
                id="creator-content"
                rows={8}
                placeholder="Type or paste your blog, announcement, campaign copy, or other content here..."
                value={text}
                onChange={(event) => setText(event.target.value)}
                disabled={isAuditingInProgress}
              />

              <div className="editor-footer responsive-editor-footer">
                <span>{text.length.toLocaleString()} characters</span>
                <span>Review content before auditing</span>
              </div>
            </div>
          ) : (
            <div className="file-upload-box">
              <div className="upload-icon">
                <FaCloudUploadAlt />
              </div>

              <h3>Upload a document to audit</h3>

              <p>
                Select a PDF or TXT file to check it against guidelines in the
                selected category.
              </p>

              <label
                className={`file-picker-label ${
                  isAuditingInProgress ? 'disabled-picker' : ''
                }`}
                htmlFor="creator-file"
                aria-disabled={isAuditingInProgress}
              >
                <FaFileAlt />
                {isAuditingInProgress ? 'Upload Locked...' : 'Choose File'}
              </label>

              <input
                id="creator-file"
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                disabled={isAuditingInProgress}
                onChange={handleFileSelection}
              />

              <span className="file-format-note">
                Supported formats: PDF, TXT
              </span>

              {displayFileName && (
                <div className="selected-file">
                  <FaFileAlt />

                  <div className="selected-file-details">
                    <strong>{displayFileName}</strong>
                    <span>
                      {displayFileSizeKb ? `${displayFileSizeKb} KB · ` : ''}
                      {selectedFile
                        ? 'Ready to audit'
                        : 'Saved from session — re-pick file if re-uploading'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="remove-file-btn"
                    onClick={() => {
                      if (isAuditingInProgress) return;
                      setSelectedFile(null);
                      setPersistedFileMeta(null);
                      const fileInput = document.getElementById('creator-file');
                      if (fileInput) fileInput.value = '';
                    }}
                    disabled={isAuditingInProgress}
                  >
                    <FaTimes />
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="primary-btn"
            onClick={handleRunAudit}
            disabled={isButtonDisabled}
          >
            <FaClipboardCheck />
            {isAuditingInProgress
              ? 'Uploading & Auditing with RAG...'
              : 'Run Brand Audit'}
          </button>

          {isAuditingInProgress && (
            <div className="loading-message responsive-loading" role="status">
              <div className="loading-row">
                <span className="loading-spinner" />
                <strong>
                  Uploading & auditing content — please wait until response...
                </strong>
              </div>
              <span className="loading-subtext">
                State stays saved across tab switches and refreshes; another file
                cannot be uploaded until this finishes.
              </span>
            </div>
          )}
        </div>
      </section>

      {auditResult && (
        <section className="audit-result-card">
          <div className="report-header responsive-report-header">
            <div className="report-heading-copy">
              <span className="section-kicker">AUDIT RESULTS & LIVE FIXES</span>
              <h2>Brand Governance Report</h2>
              <p>
                Apply fixes directly in your live draft, then click Re-Audit to
                check the updated compliance score before submitting.
              </p>
            </div>

            <div className="score-badge-container">
              <span
                className={`status-badge ${
                  isCompliant ? 'compliant' : 'non-compliant'
                }`}
              >
                {isCompliant ? <FaCheckCircle /> : <FaExclamationTriangle />}
                {status}
              </span>

              <div className="score-box">
                <span className="score-label">Compliance Score</span>
                <span className="score-value">
                  {score}
                  {hasNumericScore ? '/100' : ''}
                </span>
              </div>
            </div>
          </div>

          <section className="summary-card">
            <div className="summary-heading">
              <span className="summary-icon">
                <FaClipboardCheck />
              </span>

              <div>
                <h3>Audit Summary</h3>
                <p>Overall content assessment</p>
              </div>
            </div>

            <p className="summary-text">{summaryText}</p>
          </section>

          <section className="report-section">
            <div className="report-section-heading responsive-section-heading">
              <div className="report-section-title">
                <span className="heading-icon warning-icon">
                  <FaExclamationTriangle />
                </span>

                <div>
                  <h3>Flagged Claims & Instant Fixes</h3>
                  <p>
                    {appliedCount} of {violations.length} suggestion(s) applied to
                    live draft
                  </p>
                </div>
              </div>

              <div className="section-heading-actions">
                {violations.length > 0 && (
                  <button
                    type="button"
                    className="apply-all-btn"
                    disabled={isAuditingInProgress}
                    onClick={handleApplyAllSuggestions}
                  >
                    <FaMagic />
                    Apply All Fixes
                  </button>
                )}
                <span className="count-badge">
                  {violations.length}{' '}
                  {violations.length === 1 ? 'Violation' : 'Violations'}
                </span>
              </div>
            </div>

            {violations.length === 0 ? (
              <div className="no-issues-box">
                <FaCheckCircle />
                <div>
                  <h4>No policy violations detected</h4>
                  <p>The audit did not return any flagged claims.</p>
                </div>
              </div>
            ) : (
              <div className="violations-list">
                {violations.map((item, index) => {
                  const claimText =
                    item.claim || item.issue || 'No flagged claim provided.';
                  const correctionText =
                    item.correction ||
                    item.suggested_correction ||
                    item.fix ||
                    'No correction provided.';
                  const isApplied = Boolean(appliedFixes[index]);
                  const canUndo = Boolean(undoSnapshots[index]);

                  return (
                    <article
                      key={`${item.guideline_reference || 'guideline'}-${index}`}
                      className={`violation-card ${isApplied ? 'is-fixed' : ''}`}
                    >
                      <div className="violation-header responsive-violation-header">
                        <span className="violation-index">
                          {String(index + 1).padStart(2, '0')}
                        </span>

                        <div className="violation-title">
                          <h4>Violation {index + 1}</h4>

                          <span className="ref-tag">
                            <FaBookOpen />
                            {item.guideline_reference ||
                              'Reference not specified'}
                          </span>
                        </div>

                        <span
                          className={`violation-badge ${
                            isApplied ? 'fixed-badge' : ''
                          }`}
                        >
                          {isApplied ? 'Applied' : 'Flagged'}
                        </span>
                      </div>

                      <div className="claim-box">
                        <div className="field-heading">
                          <span className="field-icon claim-icon">!</span>
                          <h5>Flagged Claim</h5>
                        </div>

                        <p>{claimText}</p>
                      </div>

                      <div className="explanation-box">
                        <div className="field-heading">
                          <span className="field-icon explanation-icon">i</span>
                          <h5>Explanation</h5>
                        </div>

                        <p>
                          {item.explanation || 'No explanation provided.'}
                        </p>
                      </div>

                      <div className="correction-box">
                        <div className="correction-box-top">
                          <div className="field-heading">
                            <span className="field-icon correction-icon">
                              <FaCheckCircle />
                            </span>
                            <h5>Suggested Correction</h5>
                          </div>

                          <div className="fix-action-group">
                            <button
                              type="button"
                              disabled={isAuditingInProgress}
                              className={`apply-fix-btn ${
                                isApplied ? 'applied' : ''
                              }`}
                              onClick={() =>
                                handleApplySuggestion(
                                  index,
                                  claimText,
                                  correctionText
                                )
                              }
                            >
                              <FaMagic />
                              {isApplied ? 'Applied to Draft' : 'Apply Fix'}
                            </button>

                            {canUndo && (
                              <button
                                type="button"
                                disabled={isAuditingInProgress}
                                className="undo-fix-btn"
                                onClick={() => handleUndoSuggestion(index)}
                              >
                                <FaUndo />
                                Undo
                              </button>
                            )}
                          </div>
                        </div>

                        <p>{correctionText}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="report-section live-draft-section">
            <div className="report-section-heading">
              <div className="report-section-title">
                <span className="heading-icon rag-icon">
                  <FaEdit />
                </span>

                <div>
                  <h3>Live Corrected Draft (In-Memory Working Copy)</h3>
                  <p>
                    Browser security prevents overwriting original files on disk;
                    this draft holds your edits for Re-Audit, Admin submission,
                    or TXT download.
                  </p>
                </div>
              </div>

              <div className="section-heading-actions">
                <button
                  type="button"
                  className="re-audit-btn"
                  onClick={handleReAuditDraft}
                  disabled={isAuditingInProgress || !editableContent.trim()}
                >
                  <FaSyncAlt />
                  {isAuditingInProgress ? 'Re-Auditing...' : 'Re-Audit Draft'}
                </button>

                <button
                  type="button"
                  className="download-draft-btn"
                  onClick={handleDownloadCorrectedFile}
                  disabled={isAuditingInProgress || !editableContent}
                >
                  <FaDownload />
                  Download .TXT
                </button>
              </div>
            </div>

            <textarea
              id="live-corrected-draft"
              rows={7}
              className="live-draft-textarea"
              value={editableContent}
              disabled={isAuditingInProgress}
              onChange={(e) => setEditableContent(e.target.value)}
              placeholder="Your audited text will appear here for instant editing..."
            />
          </section>

          {recommendations.length > 0 && (
            <section className="report-section">
              <div className="report-section-heading">
                <div className="report-section-title">
                  <span className="heading-icon recommendation-icon">
                    <FaLightbulb />
                  </span>

                  <div>
                    <h3>Actionable Recommendations</h3>
                    <p>Recommended steps to improve compliance</p>
                  </div>
                </div>
              </div>

              <ul className="recommendations-list">
                {recommendations.map((recommendation, index) => (
                  <li key={index}>
                    <span className="recommendation-number">
                      {index + 1}
                    </span>
                    <span>{recommendation}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {unverified.length > 0 && (
            <section className="report-section">
              <div className="report-section-heading">
                <div className="report-section-title">
                  <span className="heading-icon info-icon">
                    <FaQuestionCircle />
                  </span>

                  <div>
                    <h3>Unverified / Out-of-Scope Claims</h3>
                    <p>Claims that need additional verification</p>
                  </div>
                </div>

                <span className="count-badge">{unverified.length}</span>
              </div>

              <div className="unverified-list">
                {unverified.map((item, index) => {
                  const isObj = item && typeof item === 'object';
                  const uClaim = isObj ? item.claim : String(item || '');
                  const uNote = isObj ? item.note : '';

                  return (
                    <article className="unverified-card" key={index}>
                      <p>
                        <strong>Claim:</strong> {uClaim || 'Not specified'}
                      </p>

                      {uNote && (
                        <p className="note-text">
                          <strong>Note:</strong> {uNote}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {chunks.length > 0 && (
            <section className="report-section">
              <div className="report-section-heading">
                <div className="report-section-title">
                  <span className="heading-icon rag-icon">
                    <FaBookOpen />
                  </span>

                  <div>
                    <h3>Matched RAG Guideline Chunks</h3>
                    <p>Reference passages retrieved for this audit</p>
                  </div>
                </div>

                <span className="count-badge">{chunks.length} Sources</span>
              </div>

              <div className="chunks-grid">
                {chunks.map((chunk, index) => (
                  <article className="chunk-card" key={chunk._id || index}>
                    <div className="chunk-header">
                      <div className="chunk-document-icon">
                        <FaFileAlt />
                      </div>

                      <div className="chunk-document-details">
                        <h4>
                          {chunk.documentTitle ||
                            selectedCategoryObj?.categoryName ||
                            `Guideline Chunk ${index + 1}`}
                        </h4>
                        <span>Reference chunk {index + 1}</span>
                      </div>

                      {typeof chunk.score === 'number' && (
                        <span className="score-tag">
                          {(chunk.score * 100).toFixed(1)}% match
                        </span>
                      )}
                    </div>

                    <p className="chunk-text">
                      {chunk.textChunk ||
                        chunk.chunkText ||
                        'No reference text available.'}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          <div className="submit-action-row responsive-submit-row">
            <div className="submit-note">
              <FaShieldAlt />
              <span>
                Submits the updated live draft (not the unedited original) along
                with the full audit report for Admin review.
              </span>
            </div>

            <button
              type="button"
              className="submit-admin-btn"
              onClick={handleSubmitToAdmin}
              disabled={submitting || isAuditingInProgress}
            >
              <FaPaperPlane />
              {submitting
                ? 'Submitting to Admin...'
                : 'Submit for Admin Approval'}
            </button>
          </div>
        </section>
      )}

      <section className="creator-history-section">
        <div className="panel-heading history-heading-row responsive-history-header">
          <div>
            <span className="section-kicker">
              <FaHistory /> TRACKER
            </span>
            <h2>Your Recent Submissions & Status</h2>
            <p>
              Track the approval status of all your submitted audits and view
              feedback from admins.
            </p>
          </div>

          <button
            type="button"
            className="refresh-btn"
            disabled={isAuditingInProgress}
            onClick={fetchMySubmissions}
          >
            Refresh Status
          </button>
        </div>

        {mySubmissions.length === 0 ? (
          <div className="no-issues-box history-empty-box">
            <FaClock className="empty-clock-icon" />
            <div>
              <h4>No past submissions found</h4>
              <p>
                Run a brand audit above and click &ldquo;Submit for Admin
                Approval&rdquo; to see your tracking history here.
              </p>
            </div>
          </div>
        ) : (
          <div className="history-submissions-list">
            {mySubmissions.map((sub) => {
              const subReport = sub.auditReport || {};
              const subSummary = subReport.audit_summary || {};
              const subViolations =
                subReport.violations || subReport.audit_findings || [];
              const isExpanded = expandedSubId === sub._id;
              const statusLower = sub.status
                ? sub.status.toLowerCase()
                : 'pending_review';

              return (
                <div
                  key={sub._id}
                  className="submission-card history-card-item"
                >
                  <div className="sub-header responsive-sub-header">
                    <div className="sub-meta-group">
                      <span className="sub-date">
                        Submitted: {new Date(sub.createdAt).toLocaleString()}
                      </span>
                      {sub.originalFileName && (
                        <span className="file-pill-tag">
                          <FaFileAlt /> {sub.originalFileName}
                        </span>
                      )}
                    </div>

                    <span className={`status-badge ${statusLower}`}>
                      {sub.status === 'PENDING_REVIEW' && <FaClock />}
                      {sub.status === 'APPROVED' && <FaCheckCircle />}
                      {sub.status === 'REJECTED' && <FaTimesCircle />}
                      {sub.status || 'PENDING'}
                    </span>
                  </div>

                  <div className="sub-body">
                    <p className="content-snippet-text">
                      <strong>Content:</strong>{' '}
                      {sub.contentToAudit
                        ? sub.contentToAudit.length > 120
                          ? sub.contentToAudit.substring(0, 120) + '...'
                          : sub.contentToAudit
                        : 'Uploaded File'}
                    </p>

                    {subSummary.summary && (
                      <p className="summary-snippet-text">
                        <strong>AI Summary:</strong> {subSummary.summary}
                      </p>
                    )}

                    {sub.adminNotes && (
                      <div className={`admin-feedback-banner ${statusLower}`}>
                        <strong>Admin Feedback:</strong> {sub.adminNotes}
                      </div>
                    )}

                    {isExpanded && subViolations.length > 0 && (
                      <div className="history-violations-dropdown">
                        <strong>
                          Flagged Claims ({subViolations.length}):
                        </strong>
                        {subViolations.map((v, vIdx) => (
                          <div key={vIdx} className="history-violation-row">
                            <p>
                              <strong>Claim:</strong> &ldquo;{v.claim || v.issue}&rdquo;
                            </p>
                            <p className="correction-text-green">
                              <strong>Correction:</strong>{' '}
                              {v.correction || v.suggested_correction || v.fix || 'N/A'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="history-card-footer-row">
                      <span className="score-summary-text">
                        Score: {subSummary.compliance_score ?? 0}/100
                      </span>

                      {subViolations.length > 0 && (
                        <button
                          type="button"
                          className="toggle-violations-btn"
                          onClick={() => toggleHistoryExpand(sub._id)}
                        >
                          {isExpanded ? (
                            <>
                              Hide Claims <FaChevronUp />
                            </>
                          ) : (
                            <>
                              View Claims ({subViolations.length}) <FaChevronDown />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}