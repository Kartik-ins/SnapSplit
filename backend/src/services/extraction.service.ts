import Tesseract from 'tesseract.js';

interface ExtractionResult {
    total: string | null;
    merchant: string | null;
    date: string | null;
    lineItems: LineItem[] | null;
    confidence: number;
}

interface LineItem {
    description: string;
    amount: string;
}

export const extractionService = {
    async extractFromFile(filePath: string, _fileType: 'image' | 'pdf'): Promise<ExtractionResult> {
        try {
            // Run OCR
            const { data } = await Tesseract.recognize(filePath, 'eng', {
                logger: () => { }, // Suppress logging
            });

            const text = data.text;
            const confidence = data.confidence / 100;

            // Parse the extracted text
            const parsed = parseReceiptText(text);

            return {
                total: parsed.total,
                merchant: parsed.merchant,
                date: parsed.date,
                lineItems: parsed.lineItems,
                confidence: Math.min(confidence * parsed.parseConfidence, 0.99),
            };
        } catch (error) {
            console.error('OCR extraction failed:', error);
            return {
                total: null,
                merchant: null,
                date: null,
                lineItems: null,
                confidence: 0,
            };
        }
    },
};

function parseReceiptText(text: string): {
    total: string | null;
    merchant: string | null;
    date: string | null;
    lineItems: LineItem[];
    parseConfidence: number;
} {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    let total: string | null = null;
    let merchant: string | null = null;
    let date: string | null = null;
    const lineItems: LineItem[] = [];
    let parseConfidence = 0.5;

    // Extract merchant (usually first non-empty line)
    if (lines.length > 0) {
        merchant = lines[0].substring(0, 255);
        parseConfidence += 0.1;
    }

    // Extract total - look for common patterns
    const totalPatterns = [
        /total[:\s]+\$?(\d+[.,]\d{2})/i,
        /grand\s*total[:\s]+\$?(\d+[.,]\d{2})/i,
        /amount\s*due[:\s]+\$?(\d+[.,]\d{2})/i,
        /balance[:\s]+\$?(\d+[.,]\d{2})/i,
        /\$(\d+[.,]\d{2})\s*$/m,
    ];

    for (const pattern of totalPatterns) {
        const match = text.match(pattern);
        if (match) {
            total = match[1].replace(',', '.');
            parseConfidence += 0.2;
            break;
        }
    }

    // Extract date - look for common patterns
    const datePatterns = [
        /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/,
        /(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})/,
        /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4}/i,
    ];

    for (const pattern of datePatterns) {
        const match = text.match(pattern);
        if (match) {
            date = normalizeDate(match[1] || match[0]);
            parseConfidence += 0.1;
            break;
        }
    }

    // Extract line items - look for price patterns
    const lineItemPattern = /(.+?)\s+\$?(\d+[.,]\d{2})\s*$/gm;
    let lineMatch;
    while ((lineMatch = lineItemPattern.exec(text)) !== null) {
        const desc = lineMatch[1].trim();
        const amount = lineMatch[2].replace(',', '.');

        // Skip if it's the total line
        if (!/total|balance|due|subtotal|tax/i.test(desc)) {
            lineItems.push({ description: desc, amount });
        }
    }

    if (lineItems.length > 0) {
        parseConfidence += 0.1;
    }

    return {
        total,
        merchant,
        date,
        lineItems,
        parseConfidence: Math.min(parseConfidence, 1.0),
    };
}

function normalizeDate(dateStr: string): string {
    try {
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0];
        }
    } catch {
        // Fall through
    }

    // Try manual parsing for common formats
    const parts = dateStr.match(/(\d{1,4})[\/\-](\d{1,2})[\/\-](\d{1,4})/);
    if (parts) {
        let year: number, month: number, day: number;

        if (parts[1].length === 4) {
            // YYYY-MM-DD
            year = parseInt(parts[1]);
            month = parseInt(parts[2]);
            day = parseInt(parts[3]);
        } else if (parts[3].length === 4) {
            // MM/DD/YYYY or DD/MM/YYYY (assume MM/DD)
            month = parseInt(parts[1]);
            day = parseInt(parts[2]);
            year = parseInt(parts[3]);
        } else {
            // MM/DD/YY
            month = parseInt(parts[1]);
            day = parseInt(parts[2]);
            year = parseInt(parts[3]) + 2000;
        }

        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    return new Date().toISOString().split('T')[0];
}
