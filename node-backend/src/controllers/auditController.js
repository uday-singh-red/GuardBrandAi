const { parseUserInput } = require('../utils/inputParser');
const { auditContentWithRAG } = require('../services/auditService');

async function handleAuditRequest(req, res) {
    try {
        console.log('📥 Incoming RAG audit request received...');

        const userApiKey = req.headers['x-api-key'] || process.env.GEMINI_API_KEY;
        if (!userApiKey) {
            return res.status(400).json({
                success: false,
                message: 'Gemini API key is missing. Please provide x-api-key header or configure GEMINI_API_KEY.'
            });
        }

        const userId = req.user?.userId ;
        const categoryId = req.body?.categoryId || req.query?.categoryId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized: user context is missing.'
            });
        }

        if (!categoryId) {
            return res.status(400).json({
                success: false,
                message: 'categoryId is required to audit against brand guidelines.'
            });
        }

        // 1. PDF / TXT / text input parse karo
        const userText = await parseUserInput(req);

        // 2. Chunking + Vector Search + Gemini RAG Audit
        const result = await auditContentWithRAG({
            userText,
            categoryId,
            userId,
            userApiKey
        });

        return res.status(200).json({
            success: true,
            message: 'RAG audit completed successfully!',
            data: result
        });
    } catch (error) {
        console.error('Audit Controller Error:', error.message);

        const statusCode =
            error.message.includes('Invalid category') || error.message.includes('unauthorized')
                ? 403
                : error.message.includes('required') ||
                  error.message.includes('Unsupported') ||
                  error.message.includes('Insufficient') ||
                  error.message.includes('PDF')
                ? 400
                : 500;

        return res.status(statusCode).json({
            success: false,
            message: error.message
        });
    }
}

module.exports = { handleAuditRequest };