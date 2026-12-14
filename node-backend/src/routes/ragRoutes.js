const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ dest: 'uploads/' }); // Temporary folder for multer

const { protect } = require('../middlewares/authMiddleware');
const { createCategory, getUserCategories, deleteCategory } = require('../controllers/categoryController');
const { uploadDocumentToCategory } = require('../controllers/ragUploadController');
// Category Routes
router.post('/categories', protect, createCategory);
router.get('/categories', protect, getUserCategories);

// RAG Document Upload Route (with PDF file support)
router.post('/upload-pdf', protect, upload.single('pdf'), uploadDocumentToCategory);

router.delete('/categories/:categoryId', protect, deleteCategory);


module.exports = router;