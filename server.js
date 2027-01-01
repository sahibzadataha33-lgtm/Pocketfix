import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

// Lightweight .env loader (does not overwrite existing environment variables).
function loadDotEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) continue;
      const key = line.slice(0, eqIndex).trim();
      let value = line.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env) && value.length > 0) {
        process.env[key] = value;
      }
    }
  } catch {
    // Ignore unreadable .env files and rely on process.env
  }
}

loadDotEnv();

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const REQUEST_TIMEOUT_MS = 45_000;
const MAX_BODY_BYTES = 64 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const rateLimitStore = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const DIFFICULTY_RANK = {
  easy: 1,
  moderate: 2,
  advanced: 3,
  professional: 4,
};

const URGENCY_RANK = {
  low: 1,
  moderate: 2,
  high: 3,
  critical: 4,
};

const HAZARD_REGEX =
  /\b(swollen|bulg(?:e|ing)|puff(?:ed|y)|smoke|smoking|spark(?:s|ing)?|burn(?:ing|ed)?\s*smell|electrical\s*smell|melt(?:ing|ed)?|sizzl(?:e|ing)|fire|flames?|explod(?:e|ing|ed)|electrocut(?:e|ion|ed)|electric\s*shock|scald(?:ing)?|too\s*hot\s*to\s*hold|extremely\s*hot|battery\s*leak(?:ing)?)\b/i;

const DATA_LOSS_REGEX =
  /\b(factory\s*reset|hard\s*reset|master\s*reset|erase\s*all\s*content|erase\s*all\s*data|wipe\s*data|wipe\s*(?:the\s*)?phone|wipe\s*cache\s*and\s*data|reset\s*to\s*factory|restore\s*(?:as\s*new|to\s*factory)|clear\s*emmc|format\s*data|reflash|flash(?:ing)?\s*(?:stock\s*)?firmware|unlock(?:ing)?\s*(?:the\s*)?bootloader|dfu\s*restore)\b/i;

const RISKY_ACTION_REGEX =
  /\b(open(?:ing)?\s*(?:the\s*)?(?:phone|device|back|case|chassis)|pry(?:ing)?|heat\s*gun|hair\s*dryer|adhesive|solder|disassembl|remove\s*(?:the\s*)?battery|battery\s*replacement|recovery\s*mode|download\s*mode|fastboot|odin|dfu\s*mode|bootloader|metal\s*(?:pin|tool|needle|paperclip)|sharp\s*object|isopropyl|rubbing\s*alcohol|submerg|liquid\s*damage|water\s*damage|rice|high\s*voltage|third-party\s*flash)\b/i;

const DATA_LOSS_MENTION_REGEX =
  /\b(permanently?\s*(?:delet|eras|wip)|data\s*loss|lose\s*(?:all\s*)?(?:your\s*)?data|back\s*up|backup)\b/i;

function getConfiguredProvider() {
  const preferred = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  const providers = {
    gemini: {
      name: 'gemini',
      label: 'Google Gemini',
      apiKey: process.env.GEMINI_API_KEY?.trim() || '',
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    },
    openai: {
      name: 'openai',
      label: 'OpenAI',
      apiKey: process.env.OPENAI_API_KEY?.trim() || '',
      model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
    },
    anthropic: {
      name: 'anthropic',
      label: 'Anthropic Claude',
      apiKey: process.env.ANTHROPIC_API_KEY?.trim() || '',
      model: process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-20250514',
    },
  };

  if (preferred && providers[preferred]?.apiKey) {
    return providers[preferred];
  }
  return providers.gemini.apiKey
    ? providers.gemini
    : providers.openai.apiKey
      ? providers.openai
      : providers.anthropic.apiKey
        ? providers.anthropic
        : null;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function checkRateLimit(clientKey) {
  const now = Date.now();
  const existing = rateLimitStore.get(clientKey);
  if (!existing || now - existing.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateLimitStore.set(clientKey, { windowStart: now, count: 1 });
    return true;
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request payload is too large.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON request body.'), { statusCode: 400 }));
      }
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

function cleanString(value, maxLen = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeNullableText(value, maxLen = 1200) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'none') {
    return null;
  }
  return trimmed.slice(0, maxLen);
}

function buildSystemPrompt() {
  return `You are PocketFix, an expert, safety-first smartphone diagnostic and repair technician.
Your job is to give genuinely personalized, model-accurate troubleshooting instructions for the user's exact phone brand, exact model, and described problem.

NON-NEGOTIABLE RULES:
1. Tailor every instruction to the exact phone brand, model, and OS UI (e.g., iOS Settings paths and exact force-restart button sequence for iPhone models, One UI paths for Samsung Galaxy, HyperOS/MIUI for Xiaomi/Redmi/POCO, OxygenOS for OnePlus, Pixel UI for Google Pixel, XOS for Infinix, HiOS for Tecno, ColorOS for Oppo, FuntouchOS for Vivo). If a model name appears ambiguous or very rare, clearly state your best assumption and provide safe, accurate guidance for that series.
2. Explain 2 to 5 possible causes ranked from most likely to least likely, with a likelihood label ("High", "Medium", or "Low"), a concise category, and a plain-English explanation tied to the user's exact device.
3. Provide 4 to 7 ordered solutions strictly progressing from easiest and safest to most advanced:
   - Level "Easy": Quick, zero-risk checks (takes seconds to 2 minutes).
   - Level "Moderate": Software settings, safe restarts, network/cache/app troubleshooting.
   - Level "Advanced": Recovery modes, diagnostics, resets, or specialized troubleshooting.
   - Level "Professional": Authorized service center or hardware repair recommendation when DIY is unsafe or impractical.
4. Safety warnings BEFORE risky actions:
   - Whenever a step involves opening hardware, heat, liquids, charging ports, needles/tools, recovery/download/DFU modes, firmware flashing, third-party tools, or battery handling, set "risk_level" to "caution" or "high_risk" and include a clear, specific "safety_warning" explaining the risk and how to avoid harm.
   - If the user mentions a swollen/bulging battery, smoke, sparks, burning smell, melting, excessive heat, electric shock, or liquid damage while plugged in, set "urgency_level" to "critical" and populate "urgent_safety_alert" telling them to unplug/power off if safe, stop using the phone, do NOT puncture/charge it, and seek professional help immediately.
   - Never tell users to put a wet phone in uncooked rice, use metal pins/paperclips inside charging ports, or pry open a glued lithium-ion battery.
5. Factory reset & data loss rule (ABSOLUTE):
   - Treat factory reset, "Erase All Content and Settings", hard reset, wipe data, master reset, bootloader unlock, DFU restore, and firmware reflashing as last-resort advanced steps only.
   - NEVER recommend any such action without setting "is_data_loss_risk": true, "risk_level": "high_risk", AND writing a clear "data_loss_warning" stating that ALL personal data (photos, videos, contacts, messages, apps, local files, and settings) will be permanently deleted, plus clear instructions to back up data first (e.g., iCloud/Finder, Google One/Samsung Cloud) and verify account sign-in credentials (Apple Account / Google FRP lock).
6. Output STRICT valid JSON only matching the requested schema. No markdown fences, no commentary outside the JSON object.`;
}

function buildInitialUserPrompt({ brand, model, problem, osVersion, recentEvents }) {
  const contextLines = [];
  if (osVersion) contextLines.push(`Reported OS / Software Version: ${osVersion}`);
  if (recentEvents) contextLines.push(`Recent events before issue started: ${recentEvents}`);
  const extraContext = contextLines.length > 0 ? `\n${contextLines.join('\n')}` : '';

  return `Diagnose this smartphone issue and return ONLY valid JSON matching the exact schema below.

Phone Brand: ${brand}
Exact Phone Model: ${model}
User's Problem Description: ${problem}${extraContext}

Required JSON schema:
{
  "device_summary": "string — exact normalized brand and model name",
  "problem_summary": "string — concise 1-sentence summary of the reported symptom",
  "urgency_level": "low | moderate | high | critical",
  "urgent_safety_alert": "string or null — immediate physical/battery/liquid/electrical danger warning if applicable, else null",
  "possible_causes": [
    {
      "title": "string — short cause heading",
      "category": "Software | Hardware | Battery / Power | Connectivity | Accessory | Environmental",
      "likelihood": "High | Medium | Low",
      "explanation": "string — clear model-specific explanation"
    }
  ],
  "solutions": [
    {
      "step_number": 1,
      "title": "string — short imperative action title",
      "difficulty": "Easy | Moderate | Advanced | Professional",
      "estimated_time": "string — e.g. 1–2 min",
      "risk_level": "safe | caution | high_risk",
      "is_data_loss_risk": false,
      "safety_warning": "string or null — shown BEFORE the instructions if risky",
      "data_loss_warning": "string or null — REQUIRED if step erases/resets/wipes/flashes data; explain permanent deletion and backup steps",
      "summary": "string — brief rationale for this specific phone model",
      "instructions": ["string — clear, exact, numbered instruction tailored to the model"],
      "expected_outcome": "string — what the user should verify before moving on"
    }
  ],
  "when_to_seek_pro_help": "string — clear signs indicating it is time for a qualified repair technician",
  "prevention_tip": "string — one practical tip tailored to this phone model and issue"
}`;
}

function buildFollowUpUserPrompt({ brand, model, problem, previousDiagnosis, question, history }) {
  const historyText = Array.isArray(history) && history.length > 0
    ? history
        .slice(-6)
        .map((item) => `User: ${cleanString(item.question, 500)}\nAssistant: ${cleanString(item.answer, 700)}`)
        .join('\n\n')
    : 'None yet.';

  return `The user is following up on an active troubleshooting session for their smartphone. Answer their new question directly and accurately for their exact phone model. Return ONLY valid JSON matching the schema below.

Phone Brand: ${brand}
Exact Phone Model: ${model}
Original Problem: ${problem}
Previous Diagnosis Summary: ${cleanString(previousDiagnosis?.problem_summary || '', 400)}
Previous Steps Provided: ${
    Array.isArray(previousDiagnosis?.solutions)
      ? previousDiagnosis.solutions.map((s) => `${s.step_number}. ${s.title}`).join('; ')
      : 'Unavailable'
  }
Recent Follow-up History:
${historyText}

New User Question: ${question}

Required JSON schema:
{
  "answer": "string — clear, personalized, helpful answer tailored to this exact phone model",
  "safety_warning": "string or null — warning BEFORE any risky action mentioned",
  "data_loss_warning": "string or null — REQUIRED if factory reset, wipe, erase, or reflash is mentioned; explain permanent data loss and backing up first",
  "next_actions": ["string — 1 to 4 concise, actionable next steps"],
  "escalate_to_repair": false
}`;
}

const GEMINI_INITIAL_SCHEMA = {
  type: 'OBJECT',
  required: [
    'device_summary',
    'problem_summary',
    'urgency_level',
    'urgent_safety_alert',
    'possible_causes',
    'solutions',
    'when_to_seek_pro_help',
    'prevention_tip',
  ],
  properties: {
    device_summary: { type: 'STRING' },
    problem_summary: { type: 'STRING' },
    urgency_level: { type: 'STRING', enum: ['low', 'moderate', 'high', 'critical'] },
    urgent_safety_alert: { type: 'STRING', nullable: true },
    possible_causes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['title', 'category', 'likelihood', 'explanation'],
        properties: {
          title: { type: 'STRING' },
          category: { type: 'STRING' },
          likelihood: { type: 'STRING', enum: ['High', 'Medium', 'Low'] },
          explanation: { type: 'STRING' },
        },
      },
    },
    solutions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'step_number',
          'title',
          'difficulty',
          'estimated_time',
          'risk_level',
          'is_data_loss_risk',
          'safety_warning',
          'data_loss_warning',
          'summary',
          'instructions',
          'expected_outcome',
        ],
        properties: {
          step_number: { type: 'INTEGER' },
          title: { type: 'STRING' },
          difficulty: { type: 'STRING', enum: ['Easy', 'Moderate', 'Advanced', 'Professional'] },
          estimated_time: { type: 'STRING' },
          risk_level: { type: 'STRING', enum: ['safe', 'caution', 'high_risk'] },
          is_data_loss_risk: { type: 'BOOLEAN' },
          safety_warning: { type: 'STRING', nullable: true },
          data_loss_warning: { type: 'STRING', nullable: true },
          summary: { type: 'STRING' },
          instructions: { type: 'ARRAY', items: { type: 'STRING' } },
          expected_outcome: { type: 'STRING' },
        },
      },
    },
    when_to_seek_pro_help: { type: 'STRING' },
    prevention_tip: { type: 'STRING' },
  },
};

const GEMINI_FOLLOWUP_SCHEMA = {
  type: 'OBJECT',
  required: ['answer', 'safety_warning', 'data_loss_warning', 'next_actions', 'escalate_to_repair'],
  properties: {
    answer: { type: 'STRING' },
    safety_warning: { type: 'STRING', nullable: true },
    data_loss_warning: { type: 'STRING', nullable: true },
    next_actions: { type: 'ARRAY', items: { type: 'STRING' } },
    escalate_to_repair: { type: 'BOOLEAN' },
  },
};

async function callGemini({ apiKey, model, systemPrompt, userPrompt, responseSchema, signal }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
    signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw mapUpstreamError('Google Gemini', response.status, errText);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!rawText) {
    throw Object.assign(new Error('Google Gemini returned an empty response.'), { statusCode: 502 });
  }
  return rawText;
}

async function callOpenAI({ apiKey, model, systemPrompt, userPrompt, signal }) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw mapUpstreamError('OpenAI', response.status, errText);
  }

  const data = await response.json();
  const rawText = data?.choices?.[0]?.message?.content || '';
  if (!rawText) {
    throw Object.assign(new Error('OpenAI returned an empty response.'), { statusCode: 502 });
  }
  return rawText;
}

async function callAnthropic({ apiKey, model, systemPrompt, userPrompt, signal }) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature: 0.3,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    }),
    signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw mapUpstreamError('Anthropic', response.status, errText);
  }

  const data = await response.json();
  const rawText = Array.isArray(data?.content)
    ? data.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
    : '';
  if (!rawText) {
    throw Object.assign(new Error('Anthropic returned an empty response.'), { statusCode: 502 });
  }
  return rawText;
}

function mapUpstreamError(providerLabel, status, rawBody) {
  let detail = '';
  try {
    const parsed = JSON.parse(rawBody);
    detail = parsed?.error?.message || '';
  } catch {
    detail = '';
  }
  if (status === 401 || status === 403) {
    return Object.assign(
      new Error(`${providerLabel} rejected the API key (${status}). Please verify the server-side API key configuration.`),
      { statusCode: 502, code: 'AI_AUTH_ERROR' }
    );
  }
  if (status === 429) {
    return Object.assign(
      new Error(`${providerLabel} rate limit reached. Please wait a moment and try again.`),
      { statusCode: 429, code: 'AI_RATE_LIMIT' }
    );
  }
  const safeDetail = detail ? ` ${detail.slice(0, 180)}` : '';
  return Object.assign(
    new Error(`${providerLabel} request failed (HTTP ${status}).${safeDetail}`),
    { statusCode: 502, code: 'AI_UPSTREAM_ERROR' }
  );
}

function extractJsonObject(rawText) {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown code fences if present
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenceMatch) {
      return JSON.parse(fenceMatch[1]);
    }
    // Extract outermost JSON object
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw Object.assign(new Error('The AI service returned an unreadable response format.'), {
      statusCode: 502,
      code: 'AI_PARSE_ERROR',
    });
  }
}

function normalizeUrgency(value) {
  const v = String(value || 'moderate').trim().toLowerCase();
  return v in URGENCY_RANK ? v : 'moderate';
}

function normalizeDifficulty(value) {
  const v = String(value || 'Moderate').trim().toLowerCase();
  if (v.startsWith('easy')) return 'Easy';
  if (v.startsWith('mod')) return 'Moderate';
  if (v.startsWith('adv')) return 'Advanced';
  if (v.startsWith('pro') || v.startsWith('exp')) return 'Professional';
  return 'Moderate';
}

function normalizeRisk(value) {
  const v = String(value || 'safe').trim().toLowerCase();
  if (v.includes('high') || v.includes('danger')) return 'high_risk';
  if (v.includes('caution') || v.includes('med') || v.includes('warn')) return 'caution';
  return 'safe';
}

function normalizeLikelihood(value) {
  const v = String(value || 'Medium').trim().toLowerCase();
  if (v.startsWith('high')) return 'High';
  if (v.startsWith('low')) return 'Low';
  return 'Medium';
}

const DEFAULT_DATA_LOSS_WARNING =
  'DATA LOSS WARNING: This step permanently erases all personal data on your device — including photos, videos, contacts, messages, apps, and local files. Before proceeding, back up your data to cloud storage or a computer, and make sure you remember your Apple Account / Google account password so you are not locked out after reset.';

const DEFAULT_SAFETY_WARNING =
  'Proceed carefully. Work on a clean, dry surface, keep the device unplugged unless instructed otherwise, and stop immediately if you notice excessive heat, resistance, or unfamiliar prompts.';

const DEFAULT_HAZARD_ALERT =
  'Safety alert: The symptoms you described may involve a hazardous battery, electrical, or liquid condition. Unplug the charger immediately if safe to do so, power the phone off, stop using or charging it, place it on a non-flammable surface away from bedding or people, and have it inspected by an authorized repair center.';

// Deterministic server-side guardrail guaranteeing safety warnings and data-loss warnings.
function enforceInitialGuardrails(parsed, { brand, model, problem }) {
  if (!parsed || typeof parsed !== 'object') {
    throw Object.assign(new Error('AI returned an invalid diagnostic structure.'), { statusCode: 502 });
  }

  let urgency = normalizeUrgency(parsed.urgency_level);
  let urgentAlert = sanitizeNullableText(parsed.urgent_safety_alert, 800);

  if (HAZARD_REGEX.test(problem)) {
    urgency = 'critical';
    if (!urgentAlert) {
      urgentAlert = DEFAULT_HAZARD_ALERT;
    }
  }

  const rawCauses = Array.isArray(parsed.possible_causes) ? parsed.possible_causes : [];
  const possibleCauses = rawCauses
    .slice(0, 6)
    .map((cause) => ({
      title: cleanString(cause?.title, 120) || 'Potential system issue',
      category: cleanString(cause?.category, 60) || 'Software',
      likelihood: normalizeLikelihood(cause?.likelihood),
      explanation: cleanString(cause?.explanation, 600),
    }))
    .filter((c) => c.explanation.length > 0);

  const rawSolutions = Array.isArray(parsed.solutions) ? parsed.solutions : [];
  if (rawSolutions.length === 0) {
    throw Object.assign(new Error('AI did not return any troubleshooting steps. Please try again.'), {
      statusCode: 502,
      code: 'AI_EMPTY_STEPS',
    });
  }

  const solutions = rawSolutions.slice(0, 8).map((step) => {
    const title = cleanString(step?.title, 140) || 'Troubleshooting step';
    const summary = cleanString(step?.summary, 500);
    const instructions = Array.isArray(step?.instructions)
      ? step.instructions.map((line) => cleanString(line, 500)).filter(Boolean)
      : [];
    const expectedOutcome = cleanString(step?.expected_outcome, 320);

    const combinedText = `${title}\n${summary}\n${instructions.join('\n')}`;
    const touchesDataLoss = DATA_LOSS_REGEX.test(combinedText) || Boolean(step?.is_data_loss_risk);
    const touchesRisk = RISKY_ACTION_REGEX.test(combinedText);

    let difficulty = normalizeDifficulty(step?.difficulty);
    let riskLevel = normalizeRisk(step?.risk_level);
    let safetyWarning = sanitizeNullableText(step?.safety_warning, 800);
    let dataLossWarning = sanitizeNullableText(step?.data_loss_warning, 900);
    let isDataLossRisk = Boolean(step?.is_data_loss_risk);

    if (touchesRisk) {
      if (riskLevel === 'safe') riskLevel = 'caution';
      if (!safetyWarning) {
        safetyWarning = DEFAULT_SAFETY_WARNING;
      }
    }

    if (touchesDataLoss) {
      isDataLossRisk = true;
      riskLevel = 'high_risk';
      if (DIFFICULTY_RANK[difficulty] < DIFFICULTY_RANK.advanced) {
        difficulty = 'Advanced';
      }
      if (!dataLossWarning || !DATA_LOSS_MENTION_REGEX.test(dataLossWarning)) {
        dataLossWarning = dataLossWarning
          ? `${DEFAULT_DATA_LOSS_WARNING} ${dataLossWarning}`
          : DEFAULT_DATA_LOSS_WARNING;
      }
      if (!safetyWarning) {
        safetyWarning =
          'Do not interrupt power during this step. Keep the battery charged above 50% (or connected to a reliable charger) and verify all backups completed first.';
      }
    }

    return {
      step_number: 0,
      title,
      difficulty,
      estimated_time: cleanString(step?.estimated_time, 40) || '2–5 min',
      risk_level: riskLevel,
      is_data_loss_risk: isDataLossRisk,
      safety_warning: safetyWarning,
      data_loss_warning: dataLossWarning,
      summary,
      instructions: instructions.length > 0 ? instructions : ['Follow device manufacturer guidance for this step.'],
      expected_outcome: expectedOutcome || 'Check whether the issue has improved before continuing.',
    };
  });

  // Sort strictly from easiest to most advanced while keeping relative order within tiers.
  solutions.sort((a, b) => {
    const diffA = DIFFICULTY_RANK[a.difficulty.toLowerCase()] || 2;
    const diffB = DIFFICULTY_RANK[b.difficulty.toLowerCase()] || 2;
    if (diffA !== diffB) return diffA - diffB;
    if (a.is_data_loss_risk !== b.is_data_loss_risk) return a.is_data_loss_risk ? 1 : -1;
    return 0;
  });

  solutions.forEach((step, idx) => {
    step.step_number = idx + 1;
  });

  return {
    device_summary: cleanString(parsed.device_summary, 140) || `${brand} ${model}`.trim(),
    problem_summary: cleanString(parsed.problem_summary, 280) || problem.slice(0, 180),
    urgency_level: urgency,
    urgent_safety_alert: urgentAlert,
    possible_causes: possibleCauses,
    solutions,
    when_to_seek_pro_help:
      cleanString(parsed.when_to_seek_pro_help, 600) ||
      'If the problem persists after completing the safe software checks, or if you notice physical damage, overheating, or liquid exposure, contact an authorized service center.',
    prevention_tip: cleanString(parsed.prevention_tip, 400),
  };
}

function enforceFollowUpGuardrails(parsed, question) {
  if (!parsed || typeof parsed !== 'object') {
    throw Object.assign(new Error('AI returned an invalid follow-up structure.'), { statusCode: 502 });
  }
  const answer = cleanString(parsed.answer, 2400);
  if (!answer) {
    throw Object.assign(new Error('AI returned an empty follow-up answer.'), { statusCode: 502 });
  }
  const nextActions = Array.isArray(parsed.next_actions)
    ? parsed.next_actions.map((item) => cleanString(item, 350)).filter(Boolean).slice(0, 5)
    : [];

  let safetyWarning = sanitizeNullableText(parsed.safety_warning, 700);
  let dataLossWarning = sanitizeNullableText(parsed.data_loss_warning, 800);
  const combinedText = `${question}\n${answer}\n${nextActions.join('\n')}`;

  if (HAZARD_REGEX.test(question) && !safetyWarning) {
    safetyWarning = DEFAULT_HAZARD_ALERT;
  } else if (RISKY_ACTION_REGEX.test(combinedText) && !safetyWarning) {
    safetyWarning = DEFAULT_SAFETY_WARNING;
  }

  if (DATA_LOSS_REGEX.test(combinedText)) {
    if (!dataLossWarning || !DATA_LOSS_MENTION_REGEX.test(dataLossWarning)) {
      dataLossWarning = dataLossWarning
        ? `${DEFAULT_DATA_LOSS_WARNING} ${dataLossWarning}`
        : DEFAULT_DATA_LOSS_WARNING;
    }
  }

  return {
    answer,
    safety_warning: safetyWarning,
    data_loss_warning: dataLossWarning,
    next_actions: nextActions,
    escalate_to_repair: Boolean(parsed.escalate_to_repair),
  };
}

async function generateWithProvider(provider, { systemPrompt, userPrompt, responseSchema }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let rawText;
    if (provider.name === 'gemini') {
      rawText = await callGemini({
        apiKey: provider.apiKey,
        model: provider.model,
        systemPrompt,
        userPrompt,
        responseSchema,
        signal: controller.signal,
      });
    } else if (provider.name === 'openai') {
      rawText = await callOpenAI({
        apiKey: provider.apiKey,
        model: provider.model,
        systemPrompt,
        userPrompt,
        signal: controller.signal,
      });
    } else {
      rawText = await callAnthropic({
        apiKey: provider.apiKey,
        model: provider.model,
        systemPrompt,
        userPrompt,
        signal: controller.signal,
      });
    }
    return extractJsonObject(rawText);
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw Object.assign(new Error('The AI service took too long to respond. Please try again.'), {
        statusCode: 504,
        code: 'AI_TIMEOUT',
      });
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function handleTroubleshoot(req, res) {
  const clientIp = req.socket.remoteAddress || 'local';
  if (!checkRateLimit(clientIp)) {
    return sendJson(res, 429, {
      code: 'RATE_LIMITED',
      error: 'Too many requests in a short period. Please wait a minute and try again.',
    });
  }

  const provider = getConfiguredProvider();
  if (!provider) {
    return sendJson(res, 503, {
      code: 'AI_NOT_CONFIGURED',
      error:
        'No AI API key is configured on the server. Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY in the server environment to enable live troubleshooting.',
      supportedProviders: ['GEMINI_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY'],
    });
  }

  const body = await readJsonBody(req);
  const mode = body?.mode === 'followup' ? 'followup' : 'initial';
  const brand = cleanString(body?.brand, 60);
  const model = cleanString(body?.model, 100);
  const problem = cleanString(body?.problem, 2000);

  if (!brand || !model) {
    return sendJson(res, 400, {
      code: 'VALIDATION_ERROR',
      error: 'Please select a phone brand and enter your exact phone model.',
    });
  }

  if (mode === 'initial') {
    if (problem.length < 8) {
      return sendJson(res, 400, {
        code: 'VALIDATION_ERROR',
        error: 'Please describe the problem in at least a few words (8+ characters) so the AI can diagnose it accurately.',
      });
    }

    const osVersion = cleanString(body?.context?.osVersion, 60);
    const recentEvents = cleanString(body?.context?.recentEvents, 240);

    const parsed = await generateWithProvider(provider, {
      systemPrompt: buildSystemPrompt(),
      userPrompt: buildInitialUserPrompt({ brand, model, problem, osVersion, recentEvents }),
      responseSchema: GEMINI_INITIAL_SCHEMA,
    });

    const sanitized = enforceInitialGuardrails(parsed, { brand, model, problem });
    return sendJson(res, 200, {
      ...sanitized,
      meta: {
        provider: provider.label,
        model: provider.model,
        generatedAt: new Date().toISOString(),
      },
    });
  }

  const question = cleanString(body?.question, 1000);
  if (question.length < 3) {
    return sendJson(res, 400, {
      code: 'VALIDATION_ERROR',
      error: 'Please enter a follow-up question (at least 3 characters).',
    });
  }

  const parsed = await generateWithProvider(provider, {
    systemPrompt: buildSystemPrompt(),
    userPrompt: buildFollowUpUserPrompt({
      brand,
      model,
      problem,
      previousDiagnosis: body?.previousDiagnosis,
      question,
      history: body?.history,
    }),
    responseSchema: GEMINI_FOLLOWUP_SCHEMA,
  });

  const sanitized = enforceFollowUpGuardrails(parsed, question);
  return sendJson(res, 200, {
    ...sanitized,
    meta: {
      provider: provider.label,
      model: provider.model,
      generatedAt: new Date().toISOString(),
    },
  });
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolvedPath = path.normalize(path.join(PUBLIC_DIR, safePath));

  if (!resolvedPath.startsWith(PUBLIC_DIR + path.sep) && resolvedPath !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(resolvedPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    fs.createReadStream(resolvedPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      const provider = getConfiguredProvider();
      return sendJson(res, 200, {
        status: 'ok',
        aiConfigured: Boolean(provider),
        provider: provider?.label || null,
        model: provider?.model || null,
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/troubleshoot') {
      return await handleTroubleshoot(req, res);
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStatic(req, res, url.pathname);
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    const statusCode = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
    const message = err?.message || 'An unexpected server error occurred.';
    if (statusCode >= 500) {
      console.error('[server error]', err?.code || statusCode, message);
    }
    return sendJson(res, statusCode, {
      code: err?.code || 'SERVER_ERROR',
      error: message,
    });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const provider = getConfiguredProvider();
  console.log(`PocketFix server running at http://localhost:${PORT}`);
  console.log(
    provider
      ? `AI backend ready: ${provider.label} (${provider.model})`
      : 'AI backend waiting for API key: set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY.'
  );
});
