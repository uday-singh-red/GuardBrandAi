const { processAndIngestToVectorDB } = require('../services/ingestService');

exports.uploadDocumentToCategory = async (req, res) => {
    try {
        const userId = req.user.userId; // Auth middleware se mila
        const { categoryId } = req.body;
        const customApiKey = req.headers['x-api-key'] || '';

        if (!categoryId) {
            return res.status(400).json({ success: false, error: 'categoryId is required to upload documents.' , message:'categoryId is required to upload documents' });
        }

        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No PDF file uploaded.' });
        }

        const filePath = req.file.path;

        console.log(`🚀 Starting document vectorization for User: ${userId} in Category: ${categoryId}`);

        const result = await processAndIngestToVectorDB(filePath, categoryId, userId, customApiKey);

        return res.status(200).json({
            success: true,
            message: 'Document successfully processed, embedded, and mapped to category!',
            data: result
        });

    } catch (error) {
        console.error('Upload Document Error:', error);
        return res.status(500).json({ 
            success: false, 
            error: error.message || 'Internal Server Error during ingestion.' 
        });
    }
};