const Category = require('../models/categorySchema');
const { createChunks } = require('../utils/chunker');
const { findGuidelinesForChunks } = require('./searchService');
const { auditWithGeminiLLM } = require('./geminiService');

function buildAdaptiveChunks(userText, { maxChunks = 45 } = {}) {
    const cleanText = userText.trim();
    const length = cleanText.length;

    let chunkSize = 550;
    let overlap = 90;

    if (length > 60000) {
        chunkSize = 1600;
        overlap = 200;
    } else if (length > 25000) {
        chunkSize = 1100;
        overlap = 140;
    } else if (length > 10000) {
        chunkSize = 800;
        overlap = 120;
    }

    let chunks = createChunks(cleanText, chunkSize, overlap);

    if (chunks.length > maxChunks) {
        const step = Math.ceil(chunks.length / maxChunks);
        const sampled = [];
        for (let i = 0; i < chunks.length && sampled.length < maxChunks; i += step) {
            sampled.push(chunks[i]);
        }
        const lastChunk = chunks[chunks.length - 1];
        if (lastChunk && sampled[sampled.length - 1] !== lastChunk) {
            sampled[sampled.length - 1] = lastChunk;
        }
        chunks = sampled;
    }

    return chunks;
}

async function auditContentWithRAG({ userText, categoryId, userId, userApiKey }) {
    if (!userText || !userText.trim()) {
        throw new Error('User content is empty for RAG audit.');
    }
    if (!categoryId || !userId) {
        throw new Error('categoryId and userId are required for auditing.');
    }

    // 1. Category check
    const category = await Category.findOne({ _id: categoryId, userId });
    if (!category) {
        throw new Error('Invalid category or unauthorized access to this category.');
    }

    // 2. Adaptive chunks
    const inputChunks = buildAdaptiveChunks(userText, { maxChunks: 45 });
    console.log(`✂️ Created ${inputChunks.length} adaptive chunks from user audit content.`);

    // 3. Broad guideline retrieval
    console.log('🔎 Retrieving relevant guidelines from MongoDB Atlas Vector Search...');
    const relevantChunks = await findGuidelinesForChunks(inputChunks, {
        userId,
        categoryId,
        userApiKey,
        perChunkLimit: inputChunks.length > 15 ? 4 : 5,
        maxTotalChunks: inputChunks.length > 15 ? 25 : 18,
        concurrency: 3
    });

    if (!relevantChunks || relevantChunks.length === 0) {
        throw new Error('No relevant compliance guidelines found in this category.');
    }

    const contextText = relevantChunks
        .map((chunk, idx) => {
            const scoreText = typeof chunk.score === 'number' ? chunk.score.toFixed(2) : 'N/A';
            return `[Guideline ${idx + 1} | Score: ${scoreText}]:\n${chunk.textChunk}`;
        })
        .join('\n\n');

    console.log(`✅ Selected ${relevantChunks.length} unique guideline chunks for context.`);

    // 4. Exhaustive prompt: find ALL violations + generate complete one-shot corrected blog/content
    const prompt = `
You are an expert AI Compliance Auditor for GuardBrand AI.
Audit the ENTIRE given user content against ALL official guidelines context provided below.

### Official Guidelines Context:
${contextText}

### User Content to Audit:
${userText}

### Critical Instructions:
1. Perform an EXHAUSTIVE line-by-line and paragraph-by-paragraph audit of the entire user content. Do NOT stop after finding 1 or 2 issues—list EVERY distinct violation, policy conflict, unsupported/exaggerated claim, or non-compliant phrase across the full text.
2. For each item in "violations":
   - "claim": Copy the exact phrase or sentence from the user content so it can be replaced directly.
   - "correction": Provide a natural, seamless replacement that fixes the violation while preserving the user's original voice, tone, formality, tense, and formatting—never sounding robotic or like AI boilerplate.
3. Also provide "corrected_content": The COMPLETE user content/blog with ALL identified violations corrected in one clean pass so the full draft is ready to use immediately, keeping the original structure, headings, and author tone intact.
4. Return your response STRICTLY as a valid JSON object matching the exact schema below. Do not include markdown fences or extra text outside the JSON.

### Required JSON Output Structure:
{
  "audit_summary": "Clear, concise summary of overall compliance assessment.",
  "compliance_status": "Compliant or Non-Compliant",
  "compliance_score": 0,
  "violations": [
    {
      "claim": "Exact claim or sentence from user content",
      "guideline_reference": "Relevant rule or guideline excerpt reference",
      "explanation": "Why it violates or conflicts with the guidelines",
      "correction": "Natural replacement matching the user's original tone and style"
    }
  ],
  "corrected_content": "Full user content/blog with all violations resolved naturally in one pass.",
  "recommendations": [
    "Actionable recommendation 1"
  ],
  "unverified_or_out_of_scope_claims": [
    {
      "claim": "Claim not covered in retrieved guidelines",
      "note": "Why manual or additional review is needed"
    }
  ]
}
`.trim();

    console.log('🤖 Sending RAG context and content to Gemini for exhaustive audit...');
    const auditReport = await auditWithGeminiLLM(prompt, userApiKey);

    return {
        categoryId,
        inputChunksCount: inputChunks.length,
        retrievedGuidelinesCount: relevantChunks.length,
        relevantChunks,
        auditReport
    };
}

module.exports = { auditContentWithRAG };