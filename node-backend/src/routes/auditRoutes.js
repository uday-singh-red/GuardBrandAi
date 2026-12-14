const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middlewares/authMiddleware');
const { handleAuditRequest } = require('../controllers/auditController');

const router = express.Router();

// Temp uploads folder ensure karo
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10 MB limit
});

// Optional multer wrapper: file aaye to parse kare, sirf JSON/text aaye to smoothly aage badhe
function optionalFileUpload(req, res, next) {
    if (req.is('multipart/form-data')) {
        return upload.single('file')(req, res, (err) => {
            if (err) {
                return res.status(400).json({
                    success: false,
                    message: err.message || 'File upload failed.'
                });
            }
            next();
        });
    }
    next();
}

// POST /api/audit
router.post('/', protect, optionalFileUpload, handleAuditRequest);

module.exports = router;