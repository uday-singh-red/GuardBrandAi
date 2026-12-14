const mongoose = require('mongoose');
const VectorChunk = require('../models/vectorChunk');
const { generateEmbedding } = require('./geminiService');

function toObjectIdIfValid(id) {
    if (!id) return id;
    return mongoose.Types.ObjectId.isValid(id)
        ? new mongoose.Types.ObjectId(id)
        : id;
}

/**
 * Single text/chunk ka embedding banakar VectorChunk se relevant guidelines lata hai.
 */
async function findRelevantGuidelines(
    queryText,
    { userId, categoryId, userApiKey, limit = 5 } = {}
) {
    if (!queryText || !queryText.trim()) {
        throw new Error('Query text is required for guideline search.');
    }
    if (!userId || !categoryId) {
        throw new Error('userId and categoryId are required for vector search.');
    }

    const trimmedQuery = queryText.trim().slice(0, 4000);
    const queryEmbedding = await generateEmbedding(trimmedQuery, userApiKey);
    const userObjId = toObjectIdIfValid(userId);
    const categoryObjId = toObjectIdIfValid(categoryId);

    const results = await VectorChunk.aggregate([
        {
            $vectorSearch: {
                index: 'vector_index',
                path: 'embedding',
                queryVector: queryEmbedding,
                numCandidates: Math.max(limit * 25, 150),
                limit,
                filter: {
                    $and: [
                        { userId: userObjId },
                        { categoryId: categoryObjId }
                    ]
                }
            }
        },
        {
            $project: {
                _id: 1,
                textChunk: 1,
                documentTitle: 1,
                score: { $meta: 'vectorSearchScore' }
            }
        }
    ]);

    return results;
}

/**
 * Multiple audit input chunks ke liye guidelines search karke unique top chunks return karta hai.
 * Zyada rules/suggestions cover karne ke liye higher coverage ke saath.
 */
async function findGuidelinesForChunks(
    inputChunks,
    {
        userId,
        categoryId,
        userApiKey,
        perChunkLimit = 5,
        maxTotalChunks = 25,
        concurrency = 3
    } = {}
) {
    if (!Array.isArray(inputChunks) || inputChunks.length === 0) {
        return [];
    }

    const validChunks = inputChunks.filter(
        (chunkText) => typeof chunkText === 'string' && chunkText.trim().length > 0
    );

    if (validChunks.length === 0) {
        return [];
    }

    console.log(`[RAG Search] Searching guidelines for ${validChunks.length} input chunk(s)...`);
    const chunkMap = new Map();
    let currentIndex = 0;

    const workerCount = Math.max(1, Math.min(concurrency, validChunks.length));

    async function runWorker() {
        while (currentIndex < validChunks.length) {
            const idx = currentIndex++;
            const chunkText = validChunks[idx];

            try {
                const matches = await findRelevantGuidelines(chunkText, {
                    userId,
                    categoryId,
                    userApiKey,
                    limit: perChunkLimit
                });

                for (const match of matches) {
                    const key = match._id ? String(match._id) : match.textChunk;
                    const existing = chunkMap.get(key);

                    if (!existing || (match.score ?? 0) > (existing.score ?? 0)) {
                        chunkMap.set(key, match);
                    }
                }
            } catch (err) {
                console.warn(`[RAG Search] Chunk #${idx + 1} search failed, continuing:`, err.message);
            }
        }
    }

    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

    const finalChunks = Array.from(chunkMap.values())
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
        .slice(0, maxTotalChunks);

    console.log(`[RAG Search] Retrieved ${finalChunks.length} unique guideline chunk(s).`);
    return finalChunks;
}

module.exports = {
    findRelevantGuidelines,
    findGuidelinesForChunks
};