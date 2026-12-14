const express = require('express');
const router = express.Router();
const submissionController = require('../controllers/submissionController');
// Agar routes ko cookie auth se lock karna ho toh protect middleware laga sakte hain:
// const { protect } = require('../middlewares/authMiddleware');

// Creator submits report & checks own review status + admin message
router.post('/submit', submissionController.submitAudit);
router.get('/my', submissionController.getMySubmissions);

// Admin reviews queue, inspects single submission, and approves/rejects with message
router.get('/all', submissionController.getAllSubmissions);
router.get('/:id', submissionController.getSubmissionById);
router.patch('/:id/status', submissionController.updateStatus);

module.exports = router;