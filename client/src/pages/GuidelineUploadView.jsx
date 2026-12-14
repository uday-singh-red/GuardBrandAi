import React, { useState, useEffect } from 'react';
import {
  FaCloudUploadAlt,
  FaFilePdf,
  FaBook,
  FaCheckCircle,
  FaFileAlt,
  FaKey,
  FaTrash,
  FaPlus,
  FaTimes,
} from 'react-icons/fa';

import {
  getCategoriesAPI,
  createCategoryAPI,
  deleteCategoryAPI,
  uploadGuidelineAPI,
} from '../services/guidlineServices';

import './GuidelineUploadView.css';

export default function GuidelineUploadView() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [documentTitle, setDocumentTitle] = useState('');
  const [uploading, setUploading] = useState(false);

  const [guidelines, setGuidelines] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [newCategory, setNewCategory] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);

  const [message, setMessage] = useState(null);

  // Custom API Key (shared with CreatorView)
  const [customApiKey, setCustomApiKey] = useState(() => {
    return localStorage.getItem('hackathon_custom_api_key') || '';
  });

  // Screen Message
  const showMessage = (type, text) => {
    setMessage({ type, text });
  };

  const closeMessage = () => {
    setMessage(null);
  };

  // Save Custom API Key
  const handleSaveApiKey = (e) => {
    const newKey = e.target.value;

    setCustomApiKey(newKey);

    if (newKey.trim()) {
      localStorage.setItem(
        'hackathon_custom_api_key',
        newKey.trim()
      );
    } else {
      localStorage.removeItem('hackathon_custom_api_key');
    }
  };

  // Clear Custom API Key
  const handleClearApiKey = () => {
    setCustomApiKey('');
    localStorage.removeItem('hackathon_custom_api_key');

    showMessage(
      'success',
      'Custom API key removed. Using the default server key.'
    );
  };

  // Fetch Categories
  const fetchCategories = async () => {
    try {
      const data = await getCategoriesAPI();

      if (!data || data.success !== true) {
        throw new Error(
          data?.message ||
          data?.error ||
          'Failed to fetch categories.'
        );
      }

      const fetchedCategories = Array.isArray(data.categories)
        ? data.categories
        : [];

      setCategories(fetchedCategories);

      // Keep the selected category in sync after refreshing
      if (selectedCategory) {
        const updatedSelectedCategory = fetchedCategories.find(
          (category) =>
            (category._id || category.id) ===
            (selectedCategory._id || selectedCategory.id)
        );

        setSelectedCategory(updatedSelectedCategory || null);
      }

      return fetchedCategories;
    } catch (error) {
      console.error('Failed to fetch categories:', error);

      showMessage(
        'error',
        error.message || 'Failed to fetch categories.'
      );

      return null;
    }
  };

  // Load Categories on Mount
  useEffect(() => {
    fetchCategories();
  }, []);

  // Create Category
  const handleCreateCategory = async (e) => {
    e.preventDefault();

    const trimmedCategoryName = newCategory.trim();

    if (!trimmedCategoryName) {
      showMessage('error', 'Please enter a category name.');
      return;
    }

    try {
      setCreatingCategory(true);
      closeMessage();

      const data = await createCategoryAPI({
        categoryName: trimmedCategoryName,
      });

      if (!data || data.success !== true) {
        throw new Error(
          data?.message ||
          data?.error ||
          'Failed to create category.'
        );
      }

      setNewCategory('');

      showMessage(
        'success',
        data.message || 'Category created successfully!'
      );

      await fetchCategories();
    } catch (error) {
      console.error('Category creation error:', error);

      showMessage(
        'error',
        error.message || 'Failed to create category.'
      );
    } finally {
      setCreatingCategory(false);
    }
  };

  // Delete Category and its saved VectorChunks
  const handleDeleteCategory = async (category) => {
    const categoryId = category?._id || category?.id;
    if (!categoryId || deletingCategoryId) return;

    const confirmed = window.confirm(
      `Delete "${category.categoryName}" and all of its saved knowledge chunks from the database?`
    );

    if (!confirmed) return;

    try {
      setDeletingCategoryId(categoryId);
      closeMessage();

      const data = await deleteCategoryAPI(categoryId);

      if (!data || data.success !== true) {
        throw new Error(
          data?.message ||
          data?.error ||
          'Failed to delete category.'
        );
      }

      const selectedId = selectedCategory?._id || selectedCategory?.id;
      if (selectedId === categoryId) {
        setSelectedCategory(null);
      }

      const deletedChunks =
        typeof data.deletedChunksCount === 'number'
          ? ` (${data.deletedChunksCount} chunks removed)`
          : '';

      showMessage(
        'success',
        (data.message || 'Category deleted successfully.') + deletedChunks
      );

      await fetchCategories();
    } catch (error) {
      console.error('Category deletion error:', error);

      showMessage(
        'error',
        error.message || 'Failed to delete category.'
      );
    } finally {
      setDeletingCategoryId(null);
    }
  };

  // Handle File Selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const fileName = file.name.toLowerCase();

    const isValidFile =
      fileName.endsWith('.pdf') ||
      fileName.endsWith('.txt');

    if (!isValidFile) {
      setSelectedFile(null);
      e.target.value = '';

      showMessage(
        'error',
        'Only PDF and TXT files are allowed.'
      );

      return;
    }

    setSelectedFile(file);
    closeMessage();
  };

  // Upload Guideline Document
  const handleUpload = async (e) => {
    e.preventDefault();

    if (!selectedCategory) {
      showMessage('error', 'Please select a category first.');
      return;
    }

    if (!selectedFile) {
      showMessage('error', 'Please select a PDF or TXT file to upload.');
      return;
    }

    try {
      setUploading(true);
      closeMessage();

      const formData = new FormData();

      formData.append('pdf', selectedFile);
      formData.append(
        'documentTitle',
        documentTitle.trim() || selectedFile.name
      );
      formData.append(
        'categoryId',
        selectedCategory._id || selectedCategory.id
      );
      formData.append(
        'categoryName',
        selectedCategory.categoryName
      );

      const data = await uploadGuidelineAPI(
        formData,
        customApiKey.trim()
      );

      if (!data || data.success !== true) {
        throw new Error(
          data?.message ||
          data?.error ||
          'Failed to upload guideline document.'
        );
      }

      showMessage(
        'success',
        data.message || 'Guideline document uploaded successfully!'
      );

      setSelectedFile(null);
      setDocumentTitle('');

      const fileInput = document.getElementById(
        'guideline-file-input'
      );

      if (fileInput) {
        fileInput.value = '';
      }

      // Document listing API is not available yet.
    } catch (error) {
      console.error('Upload Error:', error);

      showMessage(
        'error',
        error.message || 'Error uploading guideline file.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="view-section guideline-upload-view">

      {/* Screen Messages */}
      {message && (
        <div
          className={`guideline-alert guideline-alert-${message.type}`}
          role={message.type === 'error' ? 'alert' : 'status'}
        >
          <span className="guideline-alert-message">
            {message.text}
          </span>

          <button
            type="button"
            className="guideline-alert-close"
            onClick={closeMessage}
            aria-label="Dismiss message"
          >
            <FaTimes />
          </button>
        </div>
      )}

      {/* Hero Section */}
      <div className="upload-hero">
        <div className="hero-icon">
          <FaBook />
        </div>

        <div className="hero-copy">
          <span className="eyebrow">
            INKLOOM AI · KNOWLEDGE BASE
          </span>

          <h2>RAG Guidelines & Reference Studio</h2>

          <p>
            Upload brand guidelines, safety manuals, or rulebooks
            (PDF/TXT). The AI will chunk and embed them for RAG referencing.
          </p>
        </div>
      </div>

      {/* CUSTOM API KEY */}
      <section className="hackathon-api-banner">
        <div className="api-key-content">
          <div className="api-key-heading">
            <h4>
              <FaKey />
              Custom API Key Configuration
            </h4>

            <p>
              Enter your own Gemini API key below. Leaving this blank
              will use the server default key.
            </p>
          </div>

          <div className="api-key-controls">
            <input
              type="password"
              placeholder="Paste your Custom API Key here"
              value={customApiKey}
              onChange={handleSaveApiKey}
              autoComplete="off"
            />

            {customApiKey && (
              <button
                type="button"
                onClick={handleClearApiKey}
                title="Remove Custom Key"
                className="clear-api-key-btn"
              >
                <FaTrash /> Clear
              </button>
            )}
          </div>
        </div>

        <div className={`api-key-status ${customApiKey ? 'active' : ''}`}>
          Status:{' '}
          {customApiKey
            ? 'Custom API key active.'
            : 'Using default system environment key.'}
        </div>
      </section>

      {/* CATEGORY CREATION */}
      <section className="upload-form-box">
        <h3>
          <FaBook /> Create Knowledge Base Category
        </h3>

        <form onSubmit={handleCreateCategory}>
          <div className="form-group">
            <label htmlFor="new-category">Category Name</label>

            <div className="category-create-row">
              <input
                id="new-category"
                type="text"
                placeholder="e.g. Brand Guidelines"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                disabled={creatingCategory}
              />

              <button
                type="submit"
                className="primary-btn category-create-btn"
                disabled={creatingCategory || !newCategory.trim()}
              >
                <FaPlus />
                {creatingCategory ? 'Creating...' : 'Create Category'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* CATEGORY LIST */}
      <section className="upload-form-box">
        <h3>
          <FaBook /> Available Categories
        </h3>

        {categories.length === 0 ? (
          <p className="no-docs-text">
            No categories created yet.
          </p>
        ) : (
          <div className="categories-list">
            {categories.map((category, idx) => {
              const categoryId = category._id || category.id || idx;
              const isSelected =
                (selectedCategory?._id || selectedCategory?.id) ===
                (category._id || category.id);
              const isDeleting = deletingCategoryId === categoryId;

              return (
                <div
                  key={categoryId}
                  className={`category-chip-wrapper ${isSelected ? 'selected' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory(category);
                      closeMessage();
                    }}
                    className={`category-chip ${isSelected ? 'selected' : ''}`}
                    disabled={isDeleting}
                  >
                    {category.categoryName}
                  </button>

                  <button
                    type="button"
                    className="category-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCategory(category);
                    }}
                    disabled={isDeleting}
                    title={`Delete ${category.categoryName}`}
                    aria-label={`Delete ${category.categoryName}`}
                  >
                    <FaTrash />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {selectedCategory && (
          <p className="selected-category-info">
            Selected Category:{' '}
            <strong>{selectedCategory.categoryName}</strong>
          </p>
        )}
      </section>

      {/* UPLOAD DOCUMENT */}
      <section className="upload-form-box">
        <h3>
          <FaCloudUploadAlt /> Upload New Guideline Document
        </h3>

        <form onSubmit={handleUpload}>
          <div className="form-group">
            <label htmlFor="doc-title">
              Document Title / Reference Name
            </label>

            <input
              id="doc-title"
              type="text"
              placeholder="e.g. Delhi Road Safety Guidelines 2026"
              value={documentTitle}
              onChange={(e) => setDocumentTitle(e.target.value)}
              disabled={uploading}
            />
          </div>

          <div className="form-group">
            <label>Selected Category</label>

            <input
              type="text"
              value={
                selectedCategory?.categoryName ||
                'Please select a category above'
              }
              readOnly
            />
          </div>

          <div className="form-group">
            <label htmlFor="guideline-file-input">
              Select File (.pdf, .txt)
            </label>

            <div className="file-dropzone">
              <input
                id="guideline-file-input"
                type="file"
                accept=".pdf,.txt"
                onChange={handleFileChange}
                disabled={uploading}
              />

              {selectedFile ? (
                <div className="file-chosen-info">
                  <FaFilePdf className="file-pdf-icon" />

                  <span>
                    {selectedFile.name} (
                    {(selectedFile.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
              ) : (
                <div className="file-placeholder">
                  <FaCloudUploadAlt />
                  <span>
                    Drag & drop or click to choose guideline file
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="primary-btn upload-submit-btn"
            disabled={uploading || !selectedFile || !selectedCategory}
          >
            {uploading
              ? 'Processing & Vectorizing Chunks...'
              : 'Upload & Embed into RAG'}
          </button>
        </form>
      </section>

      {/* UPLOADED DOCUMENTS */}
      <section className="uploaded-docs-section">
        <h3>
          <FaBook /> Active Knowledge Base Guidelines
        </h3>

        {loadingList ? (
          <p className="no-docs-text">Loading guidelines library...</p>
        ) : guidelines.length === 0 ? (
          <p className="no-docs-text">
            Document listing API is not connected yet.
            Upload processing is handled through the upload endpoint.
          </p>
        ) : (
          <div className="docs-grid">
            {guidelines.map((doc, idx) => (
              <div key={doc._id || idx} className="doc-card">
                <div className="doc-card-top">
                  <FaFileAlt className="doc-icon" />

                  <div className="doc-info">
                    <h4>
                      {doc.documentTitle ||
                        doc.filename ||
                        `Guideline ${idx + 1}`}
                    </h4>

                    <span className="doc-date">
                      Uploaded:{' '}
                      {new Date(
                        doc.createdAt || Date.now()
                      ).toLocaleDateString()}
                    </span>

                    {doc.categoryName && (
                      <span className="doc-date">
                        Category: {doc.categoryName}
                      </span>
                    )}
                  </div>
                </div>

                <span className="chunks-badge">
                  <FaCheckCircle /> Embedded & Active
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}