import { REVENUE_TYPES } from '../engine/constants.js';

export const GEMINI_INTERACTIONS_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1/interactions';

export const AI_MODELS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Recommended — Fast & Multimodal)',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (Deepest Reasoning for Complex Workbooks)',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (Fastest / Lowest Cost)',
  },
];

export const MAX_AI_FILE_BYTES = 15 * 1024 * 1024; // 15 MB inline limit

const REVENUE_TYPE_IDS = Object.keys(REVENUE_TYPES);

const YEAR_ARRAY_SCHEMA = {
  type: 'array',
  description: 'Exactly 5 annual dollar amounts in order: [Year 1 (T-4), Year 2 (T-3), Year 3 (T-2), Year 4 (T-1), Year 5 (T)]. Use 0 for missing years.',
  items: { type: 'number' },
};

export const EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    orgName: {
      type: 'string',
      description: 'Legal name of the nonprofit organization if visible in the worksheet, otherwise empty string.',
    },
    taxYear: {
      type: 'integer',
      description: 'Filing tax year (Year 5 / T) inferred from headers or dates.',
    },
    priorHistoricalContributions: {
      type: 'number',
      description: 'Cumulative contributions received before Year 1 (T-4) from donors not listed individually, if explicitly stated; otherwise 0.',
    },
    rows: {
      type: 'array',
      description: 'Aggregated contributor and payor rows across the 5-year rolling window.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Donor, grantor, or payor name.' },
          type: {
            type: 'string',
            enum: REVENUE_TYPE_IDS,
            description: 'IRS Form 990 Schedule A revenue classification key.',
          },
          isInsider: {
            type: 'boolean',
            description: 'True only if identified as an officer, director, trustee, founder, or key governance insider.',
          },
          priorSubstantialContributor: {
            type: 'boolean',
            description: 'True only if explicitly marked as a prior-year Substantial Contributor.',
          },
          isEarmarked: {
            type: 'boolean',
            description: 'True only if a gov_grant or pc_170_grant is explicitly noted as earmarked/pass-through from a specific outside donor.',
          },
          isSpouse: {
            type: 'boolean',
            description: 'True only if this donor and another donor in the same attributionGroup are explicitly identified as spouses (for IRC § 507(d)(2)(B)(ii) spousal pooling).',
          },
          attributionGroup: {
            type: 'string',
            description: 'Shared group label if spouses, lineal family members, or >35% controlled entities are evident; otherwise empty string.',
          },
          years: YEAR_ARRAY_SCHEMA,
          lifetimeGiving: {
            type: 'number',
            description: 'Cumulative lifetime giving since inception; must be at least the sum of the 5 years for contributions, or 0 for gross receipts.',
          },
          confidence: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
            description: 'Confidence in classification and amounts.',
          },
          rationale: {
            type: 'string',
            description: 'Short explanation of how this row was mapped or aggregated.',
          },
        },
        required: [
          'name',
          'type',
          'isInsider',
          'priorSubstantialContributor',
          'isEarmarked',
          'isSpouse',
          'attributionGroup',
          'years',
          'lifetimeGiving',
          'confidence',
          'rationale',
        ],
      },
    },
    adjustments: {
      type: 'object',
      description: 'Non-ledger Schedule A support & income lines across [Year 1..Year 5].',
      properties: {
        taxRevenues: YEAR_ARRAY_SCHEMA,
        freeGovServices: YEAR_ARRAY_SCHEMA,
        investmentIncome: YEAR_ARRAY_SCHEMA,
        ubtiPartII: YEAR_ARRAY_SCHEMA,
        ubtiPartIII: YEAR_ARRAY_SCHEMA,
        otherIncome: YEAR_ARRAY_SCHEMA,
        capitalGains: YEAR_ARRAY_SCHEMA,
      },
      required: [
        'taxRevenues',
        'freeGovServices',
        'investmentIncome',
        'ubtiPartII',
        'ubtiPartIII',
        'otherIncome',
        'capitalGains',
      ],
    },
    warnings: {
      type: 'array',
      description: 'Assumptions, ambiguous items, unverified Box 7 public charity grantors, or out-of-window years.',
      items: { type: 'string' },
    },
  },
  required: [
    'orgName',
    'taxYear',
    'priorHistoricalContributions',
    'rows',
    'adjustments',
    'warnings',
  ],
};

function buildSystemInstruction(taxYear) {
  const y = Number(taxYear) || 2026;
  const yearsList = [y - 4, y - 3, y - 2, y - 1, y].join(', ');
  return [
    'You are an IRS Form 990 Schedule A tax data extraction assistant.',
    `Target 5-year rolling window (Year 1..Year 5): [${yearsList}] (Year 5 = ${y}).`,
    'Rules:',
    '1. NEVER invent or fabricate financial amounts. Only extract numbers present in the input.',
    '2. Aggregate raw transaction rows by the same donor/payor and tax year into the 5-year array [T-4, T-3, T-2, T-1, T]. Ignore transactions outside that 5-year window unless summarizing priorHistoricalContributions, and note ignored years in warnings.',
    '3. Classify each row into one of these exact type keys:',
    '   - donation: individual, corporate, or trust gifts/contributions',
    '   - small_dollar_public: aggregated small gifts (<2% and <$5k per donor)',
    '   - gov_grant: federal/state/local government grants for public benefit (IRC § 170(c)(1))',
    '   - pc_170_grant: grants from § 170(b)(1)(A)(vi) donative public charities (Part I Box 7: community foundations, United Way, discretionary DAF sponsors like Fidelity/Schwab Charitable)',
    '   - pc_509a2_or_a3_grant: grants from § 509(a)(2)/(3) public charities (Part I Box 10/12). IMPORTANT: If a public charity grantor is not clearly a community foundation/United Way/DAF or confirmed Box 7, conservatively pick pc_509a2_or_a3_grant and add a warning asking the user to verify Box 7.',
    '   - private_foundation_grant: grants from Form 990-PF private foundations',
    '   - small_dollar_program_fee: aggregated general public admissions/tickets/tuition where no single buyer exceeded max($5k, 1%)',
    '   - program_fee: single-payor service/program fees or large contracts',
    '   - gov_service_contract: government fee-for-service contracts for agency benefit (§ 1.509(a)-3(g))',
    '   - non_ubti_receipts: § 513 volunteer/donated-goods receipts (Part III Ln 3)',
    '   - unusual_grant: explicitly identified unusual grants/bequests',
    '4. If multiple donors share a clear family surname + household link or a related LLC/trust name (e.g. "Smith Family"), assign a shared attributionGroup label and mention it in warnings.',
    '5. Place interest/dividends/rents/royalties in adjustments.investmentIncome; unrelated business net income in ubtiPartII (and post-June 30, 1975 net UBTI in ubtiPartIII); capital gains in capitalGains.',
  ].join('\n');
}

export function buildGeminiRequest({ model, taxYear, userNotes, pastedText, filePayload }) {
  const chosenModel = AI_MODELS.some((m) => m.id === model) ? model : 'gemini-4-hydrogen';
  const y = Number(taxYear) || 2026;

  const promptLines = [
    `Extract all contributor, grantor, payor, and non-ledger support data for Tax Year ${y} (5-year window ${y - 4}–${y}).`,
  ];
  if (userNotes && String(userNotes).trim()) {
    promptLines.push(`User context / notes: ${String(userNotes).trim()}`);
  }

  const input = [{ type: 'text', text: promptLines.join('\n\n') }];

  if (pastedText && String(pastedText).trim()) {
    input.push({
      type: 'text',
      text: `Pasted worksheet / table data:\n${String(pastedText).trim()}`,
    });
  }

  if (filePayload) {
    if (filePayload.kind === 'text') {
      input.push({
        type: 'text',
        text: `Uploaded file (${filePayload.name}):\n${filePayload.text}`,
      });
    } else if (filePayload.kind === 'document' || filePayload.kind === 'image') {
      input.push({
        type: filePayload.kind,
        data: filePayload.base64,
        mime_type: filePayload.mimeType,
      });
    }
  }

  return {
    model: chosenModel,
    store: false,
    system_instruction: buildSystemInstruction(y),
    input,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: EXTRACTION_SCHEMA,
    },
  };
}

export function extractTextFromInteractionResponse(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Empty response from Gemini API.');
  }
  if (data.error) {
    throw new Error(data.error.message || JSON.stringify(data.error));
  }
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    const first = data.errors[0];
    throw new Error(first.message || JSON.stringify(first));
  }
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step && step.type === 'model_output' && Array.isArray(step.content)) {
      const text = step.content
        .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('');
      if (text.trim()) return text;
    }
  }
  throw new Error('Gemini API response did not include model text output.');
}

function cleanNum(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function cleanYearArr(arr) {
  const out = [0, 0, 0, 0, 0];
  if (!Array.isArray(arr)) return out;
  for (let i = 0; i < 5; i++) out[i] = cleanNum(arr[i]);
  return out;
}

export function normalizeAiExtraction(raw, fallbackTaxYear = 2026) {
  const warnings = Array.isArray(raw?.warnings)
    ? raw.warnings.map((w) => String(w || '').trim()).filter(Boolean)
    : [];

  const rowsInput = Array.isArray(raw?.rows) ? raw.rows : [];
  const rows = rowsInput.map((r, idx) => {
    const rawType = String(r?.type || '').trim();
    const validType = REVENUE_TYPES[rawType] ? rawType : 'donation';
    if (!REVENUE_TYPES[rawType]) {
      warnings.push(`Row "${r?.name || idx + 1}": unrecognized type "${rawType}" defaulted to Individual / Corporate Donation.`);
    }
    const years = cleanYearArr(r?.years);
    const fiveYearTotal = years.reduce((a, b) => a + b, 0);
    const kind = REVENUE_TYPES[validType].kind;
    const lifetimeGiving =
      kind === 'gross_receipt'
        ? cleanNum(r?.lifetimeGiving)
        : Math.max(cleanNum(r?.lifetimeGiving), fiveYearTotal);

    const conf = ['high', 'medium', 'low'].includes(r?.confidence) ? r.confidence : 'medium';

    return {
      id: `ai_${Date.now()}_${idx}`,
      selected: true,
      name: String(r?.name || '').trim() || `Extracted Source ${idx + 1}`,
      type: validType,
      isInsider: Boolean(r?.isInsider),
      priorSubstantialContributor: Boolean(r?.priorSubstantialContributor),
      terminated507d2C: false,
      isEarmarked: Boolean(r?.isEarmarked),
      isSpouse: Boolean(r?.isSpouse),
      attributionGroup: String(r?.attributionGroup || '').trim(),
      years,
      fiveYearTotal,
      lifetimeGiving,
      confidence: conf,
      rationale: String(r?.rationale || '').trim(),
    };
  });

  const adj = raw?.adjustments || {};
  const adjustments = {
    taxRevenues: cleanYearArr(adj.taxRevenues),
    freeGovServices: cleanYearArr(adj.freeGovServices),
    investmentIncome: cleanYearArr(adj.investmentIncome),
    ubtiPartII: cleanYearArr(adj.ubtiPartII),
    ubtiPartIII: cleanYearArr(adj.ubtiPartIII),
    otherIncome: cleanYearArr(adj.otherIncome),
    capitalGains: cleanYearArr(adj.capitalGains),
  };

  const parsedYear = Number(raw?.taxYear);
  const taxYear =
    Number.isInteger(parsedYear) && parsedYear >= 1970 && parsedYear <= 2100
      ? parsedYear
      : Number(fallbackTaxYear) || 2026;

  return {
    orgName: String(raw?.orgName || '').trim(),
    taxYear,
    priorHistoricalContributions: cleanNum(raw?.priorHistoricalContributions),
    rows,
    adjustments,
    warnings,
  };
}

export function mergeExtractedAdjustments(existingAdj, extractedAdj, overwriteWithZeros = false) {
  const keys = [
    'taxRevenues',
    'freeGovServices',
    'investmentIncome',
    'ubtiPartII',
    'ubtiPartIII',
    'otherIncome',
    'capitalGains',
  ];
  const out = {};
  for (const k of keys) {
    const ext = cleanYearArr(extractedAdj?.[k]);
    const hasNonZero = ext.some((v) => v > 0);
    if (overwriteWithZeros || hasNonZero) {
      out[k] = ext;
    } else {
      out[k] = cleanYearArr(existingAdj?.[k]);
    }
  }
  return out;
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function excelColToIndex(ref) {
  const m = /^([A-Za-z]+)/.exec(String(ref || ''));
  if (!m) return -1;
  const letters = m[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
}

export function parseDocxXmlToText(xml) {
  return decodeXmlEntities(
    String(xml || '')
      .replace(/<w:tab[^>]*\/>/g, '\t')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<\/w:tc>/g, '\t')
      .replace(/<\/w:tr>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseXlsxSharedStrings(xml) {
  const strings = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRegex.exec(String(xml || ''))) !== null) {
    const body = m[1];
    const parts = [];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm;
    while ((tm = tRegex.exec(body)) !== null) {
      parts.push(decodeXmlEntities(tm[1]));
    }
    strings.push(parts.join(''));
  }
  return strings;
}

export function parseXlsxSheetXmlToTsv(sheetXml, sharedStrings = []) {
  const lines = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRegex.exec(String(sheetXml || ''))) !== null) {
    const cells = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cm;
    let nextIdx = 0;
    while ((cm = cellRegex.exec(rm[1])) !== null) {
      const attrs = cm[1];
      const inner = cm[2];
      const rMatch = /\br="([^"]+)"/.exec(attrs);
      const tMatch = /\bt="([^"]+)"/.exec(attrs);
      const colIdx = rMatch ? excelColToIndex(rMatch[1]) : nextIdx;
      const targetIdx = colIdx >= 0 ? colIdx : nextIdx;
      nextIdx = targetIdx + 1;

      const type = tMatch ? tMatch[1] : '';
      let val = '';
      if (type === 's') {
        const vMatch = /<v[^>]*>([\s\S]*?)<\/v>/.exec(inner);
        const sIdx = vMatch ? Number(vMatch[1]) : -1;
        val = sIdx >= 0 && sIdx < sharedStrings.length ? sharedStrings[sIdx] : '';
      } else if (type === 'inlineStr') {
        const tParts = [];
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm;
        while ((tm = tRe.exec(inner)) !== null) tParts.push(decodeXmlEntities(tm[1]));
        val = tParts.join('');
      } else {
        const vMatch = /<v[^>]*>([\s\S]*?)<\/v>/.exec(inner);
        val = vMatch ? decodeXmlEntities(vMatch[1]) : '';
      }
      while (cells.length <= targetIdx) cells.push('');
      cells[targetIdx] = String(val).replace(/[\t\r\n]+/g, ' ').trim();
    }
    if (cells.some((c) => c !== '')) {
      lines.push(cells.join('\t'));
    }
  }
  return lines.join('\n');
}

async function inflateRawBytes(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream unavailable');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(ab);
}

async function readZipEntries(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  // Find End of Central Directory (signature 0x06054b50) scanning backwards
  const minEocd = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Not a valid ZIP archive');

  const cdCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const entries = new Map();

  let ptr = cdOffset;
  for (let i = 0; i < cdCount && ptr + 46 <= bytes.length; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    entries.set(name, { method, compSize, localOffset });
  }

  async function getText(name) {
    const e = entries.get(name);
    if (!e) return '';
    if (view.getUint32(e.localOffset, true) !== 0x04034b50) return '';
    const lNameLen = view.getUint16(e.localOffset + 26, true);
    const lExtraLen = view.getUint16(e.localOffset + 28, true);
    const dataStart = e.localOffset + 30 + lNameLen + lExtraLen;
    const slice = bytes.subarray(dataStart, dataStart + e.compSize);
    if (e.method === 0) return decoder.decode(slice);
    if (e.method === 8) return decoder.decode(await inflateRawBytes(slice));
    throw new Error(`Unsupported ZIP compression method ${e.method}`);
  }

  return { names: Array.from(entries.keys()), getText };
}

async function extractOfficeFileText(file, ext) {
  const ab = await file.arrayBuffer();
  const zip = await readZipEntries(ab);
  if (ext === '.docx') {
    const docXml = await zip.getText('word/document.xml');
    const text = parseDocxXmlToText(docXml);
    if (!text) throw new Error('No text found in Word document');
    return text;
  }
  if (ext === '.xlsx') {
    const sharedXml = await zip.getText('xl/sharedStrings.xml');
    const sharedStrings = sharedXml ? parseXlsxSharedStrings(sharedXml) : [];
    const sheetPaths = zip.names
      .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (sheetPaths.length === 0) throw new Error('No worksheets found in Excel file');
    const blocks = [];
    for (let i = 0; i < sheetPaths.length; i++) {
      const sXml = await zip.getText(sheetPaths[i]);
      const tsv = parseXlsxSheetXmlToTsv(sXml, sharedStrings);
      if (tsv) blocks.push(`--- Sheet ${i + 1} (${sheetPaths[i]}) ---\n${tsv}`);
    }
    const combined = blocks.join('\n\n').trim();
    if (!combined) throw new Error('No cell data found in Excel workbook');
    return combined;
  }
  return '';
}

function inferDocumentMimeType(file) {
  if (file.type) return file.type;
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
}

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

export async function readUploadedFileForAi(file) {
  if (!file) return null;
  if (file.size > MAX_AI_FILE_BYTES) {
    throw new Error('File exceeds the 15 MB inline limit. Export a smaller sheet or CSV.');
  }
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    return { kind: 'text', name: file.name, size: file.size, text };
  }
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp')) {
    const base64 = await readAsBase64(file);
    return {
      kind: 'image',
      name: file.name,
      size: file.size,
      mimeType: inferDocumentMimeType(file),
      base64,
    };
  }
  if (lower.endsWith('.xlsx') || lower.endsWith('.docx')) {
    const ext = lower.endsWith('.xlsx') ? '.xlsx' : '.docx';
    try {
      const text = await extractOfficeFileText(file, ext);
      return { kind: 'text', name: file.name, size: file.size, text, extractedLocally: true };
    } catch (_) {
      // Fallback to inline document upload if browser lacks DecompressionStream or file is non-standard
      const base64 = await readAsBase64(file);
      return {
        kind: 'document',
        name: file.name,
        size: file.size,
        mimeType: inferDocumentMimeType(file),
        base64,
      };
    }
  }
  if (lower.endsWith('.pdf')) {
    const base64 = await readAsBase64(file);
    return {
      kind: 'document',
      name: file.name,
      size: file.size,
      mimeType: inferDocumentMimeType(file),
      base64,
    };
  }
  throw new Error('Unsupported file format. Upload CSV, TSV, TXT, XLSX, PDF, DOCX, PNG, JPG, or WEBP.');
}

export async function analyzeWorksheetWithGemini({
  apiKey,
  model,
  taxYear,
  userNotes,
  pastedText,
  filePayload,
  signal,
  timeoutMs = 90000,
}) {
  const trimmedKey = String(apiKey || '').trim();
  if (!trimmedKey) {
    throw new Error('Please paste your Google AI Studio API key first.');
  }
  if (!filePayload && !String(pastedText || '').trim()) {
    throw new Error('Please upload a worksheet file or paste spreadsheet/table text to analyze.');
  }

  const requestBody = buildGeminiRequest({
    model,
    taxYear,
    userNotes,
    pastedText,
    filePayload,
  });

  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      throw new Error('Analysis cancelled.');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let resp;
  try {
    resp = await fetch(GEMINI_INTERACTIONS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error(
        timedOut
          ? 'Gemini API request timed out after 90 seconds. Try a smaller file or Gemini 3.5 Flash-Lite.'
          : 'Analysis cancelled.'
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }

  const payload = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = payload?.error?.message || `Gemini API returned HTTP ${resp.status}.`;
    if (resp.status === 401 || resp.status === 403) {
      throw new Error(`Authentication/referrer error (${resp.status}): ${msg}`);
    }
    if (resp.status === 429) {
      throw new Error(`Rate limit reached (429): ${msg}`);
    }
    if (resp.status === 400 && filePayload?.kind === 'document' && /\.(xlsx|docx)$/i.test(filePayload.name || '')) {
      throw new Error(`Gemini could not parse this Office binary directly (${msg}). Try exporting as CSV or PDF and re-uploading.`);
    }
    throw new Error(msg);
  }

  const rawJsonText = extractTextFromInteractionResponse(payload);
  let parsed;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch (err) {
    throw new Error(`Gemini returned invalid JSON: ${err.message}`);
  }

  return normalizeAiExtraction(parsed, taxYear);
}
