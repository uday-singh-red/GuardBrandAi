import { apiRequest } from './api';

// Fetch Categories
export const getCategoriesAPI = async () => {
  return await apiRequest('/api/rag/categories', {
    method: 'GET',
  });
};

// Create Category
export const createCategoryAPI = async (categoryData) => {
  return await apiRequest('/api/rag/categories', {
    method: 'POST',
    body: JSON.stringify(categoryData),
  });
};

// Delete Category (and its associated chunks in DB)
export const deleteCategoryAPI = async (categoryId) => {
  if (!categoryId) {
    throw new Error('categoryId is required to delete a category.');
  }

  return await apiRequest(`/api/rag/categories/${encodeURIComponent(categoryId)}`, {
    method: 'DELETE',
  });
};

// Upload Guideline Document (PDF)
export const uploadGuidelineAPI = async (formData, customApiKey = '') => {
  return await apiRequest('/api/rag/upload-pdf', {
    method: 'POST',
    headers: {
      ...(customApiKey ? { 'x-api-key': customApiKey } : {}),
    },
    body: formData,
  });
};