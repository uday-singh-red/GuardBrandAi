import { apiRequest } from './api';

// Creator: Submit audit report to Admin queue
export const submitAuditReportAPI = async (payload) => {
  return await apiRequest('/api/submissions/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

// Creator: Fetch own submissions (status, compliance score, findings, adminNotes)
export const getMySubmissionsAPI = async ({ creatorName, status } = {}) => {
  const params = new URLSearchParams();
  if (creatorName) params.set('creatorName', creatorName);
  if (status && status !== 'ALL') params.set('status', status);

  const query = params.toString() ? `?${params.toString()}` : '';
  return await apiRequest(`/api/submissions/my${query}`, {
    method: 'GET',
  });
};

// Admin: Fetch all submissions + status counts
export const getAllSubmissionsAPI = async (status = 'ALL') => {
  const query =
    status && status !== 'ALL'
      ? `?status=${encodeURIComponent(status)}`
      : '';

  return await apiRequest(`/api/submissions/all${query}`, {
    method: 'GET',
  });
};

// Admin / Detail: Fetch single submission by ID
export const getSubmissionByIdAPI = async (submissionId) => {
  if (!submissionId) {
    throw new Error('submissionId is required.');
  }

  return await apiRequest(
    `/api/submissions/${encodeURIComponent(submissionId)}`,
    {
      method: 'GET',
    }
  );
};

// Admin: Update status (APPROVED / REJECTED / PENDING_REVIEW) + send custom adminNotes
export const updateSubmissionStatusAPI = async (
  submissionId,
  { status, adminNotes = '' }
) => {
  if (!submissionId) {
    throw new Error('submissionId is required to update status.');
  }

  return await apiRequest(
    `/api/submissions/${encodeURIComponent(submissionId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, adminNotes }),
    }
  );
};