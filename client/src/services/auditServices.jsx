import { apiRequest } from './api';

/**
 * Runs RAG compliance audit for either text content or a PDF/TXT file.
 * @param {object} payload - { categoryId, content, file, customApiKey }
 */
export const runAuditAPI = async ({ categoryId, content = '', file = null, customApiKey = '' }) => {
  const headers = {
    ...(customApiKey ? { 'x-api-key': customApiKey } : {}),
  };

  if (file) {
    const formData = new FormData();
    formData.append('categoryId', categoryId);
    formData.append('file', file);
    formData.append('inputType', 'file');

    return await apiRequest('/api/audit', {
      method: 'POST',
      headers,
      body: formData,
    });
  }

  return await apiRequest('/api/audit', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      categoryId,
      content,
      inputType: 'text',
    }),
  });
};