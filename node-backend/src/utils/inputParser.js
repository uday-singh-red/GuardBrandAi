const fs = require('fs');
const PDFParser = require('pdf2json');

/**
 * Safe PDF text extraction helper for user input audits
 */
function parsePDFFile(filePath) {
    return new Promise((resolve, reject) => {
        const pdfParser = new PDFParser(null, 1);

        pdfParser.on("pdfParser_dataError", (errData) => {
            const rawMsg = errData?.parserError || "PDF parsing failed in inputParser";
            if (String(rawMsg).toLowerCase().includes("password")) {
                reject(new Error("Password-protected PDFs are not supported."));
            } else {
                reject(new Error(`Invalid or corrupted PDF: ${rawMsg}`));
            }
        });

        pdfParser.on("pdfParser_dataReady", (pdfData) => {
            try {
                let extractedText = "";
                if (pdfData && pdfData.Pages) {
                    pdfData.Pages.forEach((page) => {
                        if (page.Texts) {
                            page.Texts.forEach((textObj) => {
                                if (textObj.R && textObj.R[0] && textObj.R[0].T) {
                                    const rawText = textObj.R[0].T;
                                    try {
                                        extractedText += decodeURIComponent(rawText) + " ";
                                    } catch (e) {
                                        extractedText += rawText + " ";
                                    }
                                }
                            });
                        }
                    });
                }
                resolve(extractedText.replace(/\s+/g, ' ').trim());
            } catch (err) {
                reject(err);
            }
        });

        pdfParser.loadPDF(filePath);
    });
}

/**
 * User input ko parse karta hai chahe wo direct text ho, .txt file ho, ya .pdf file ho.
 */
async function parseUserInput(req) {
    let rawText = '';

    // 1. Multipart file upload (.pdf or .txt)
    if (req.file) {
        const filePath = req.file.path;
        const mimeType = req.file.mimetype;

        try {
            if (mimeType === 'application/pdf') {
                console.log('📄 Parsing uploaded PDF file with pdf2json...');
                rawText = await parsePDFFile(filePath);
            } else if (mimeType === 'text/plain') {
                console.log('📝 Reading uploaded Text (.txt) file...');
                rawText = fs.readFileSync(filePath, 'utf8').replace(/\s+/g, ' ').trim();
            } else {
                throw new Error('Unsupported file format. Please upload a PDF or TXT file.');
            }
        } finally {
            if (filePath && fs.existsSync(filePath)) {
                try {
                    fs.unlinkSync(filePath);
                } catch (cleanupErr) {
                    console.error('Temp file cleanup failed:', cleanupErr.message);
                }
            }
        }
    }
    // 2. Direct text in JSON / form body
    else if (req.body) {
        const candidate = req.body.content ?? req.body.blogText ?? req.body.text;
        if (typeof candidate === 'string' && candidate.trim().length > 0) {
            console.log('💬 Processing direct text input...');
            rawText = candidate.replace(/\s+/g, ' ').trim();
        }
    }

    if (!rawText || rawText.length < 20) {
        throw new Error('Insufficient readable content to audit (provide at least 20 characters via text, TXT, or text-based PDF).');
    }

    return rawText;
}

module.exports = { parseUserInput };