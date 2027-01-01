const MODEL_SUGGESTIONS = {
  Apple: [
    'iPhone 16 Pro Max',
    'iPhone 16 Pro',
    'iPhone 16',
    'iPhone 15 Pro Max',
    'iPhone 15 Pro',
    'iPhone 15',
    'iPhone 14 Pro',
    'iPhone 14',
    'iPhone 13',
    'iPhone 12',
    'iPhone 11',
    'iPhone SE (3rd generation)',
  ],
  Samsung: [
    'Galaxy S25 Ultra',
    'Galaxy S24 Ultra',
    'Galaxy S24+',
    'Galaxy S24',
    'Galaxy S23 FE',
    'Galaxy A55 5G',
    'Galaxy A54 5G',
    'Galaxy A35 5G',
    'Galaxy A15',
    'Galaxy Z Fold6',
    'Galaxy Z Flip6',
  ],
  Google: [
    'Pixel 9 Pro XL',
    'Pixel 9 Pro',
    'Pixel 9',
    'Pixel 8a',
    'Pixel 8 Pro',
    'Pixel 8',
    'Pixel 7a',
    'Pixel 7',
    'Pixel 6a',
  ],
  Xiaomi: [
    'Xiaomi 14 Ultra',
    'Xiaomi 14',
    'Redmi Note 14 Pro+',
    'Redmi Note 13 Pro 5G',
    'Redmi Note 13',
    'Redmi 13C',
    'POCO X6 Pro',
    'POCO F6',
    'POCO M6 Pro',
  ],
  OnePlus: [
    'OnePlus 13',
    'OnePlus 12',
    'OnePlus 12R',
    'OnePlus Nord 4',
    'OnePlus Nord CE 4',
    'OnePlus 11',
    'OnePlus Open',
  ],
  Oppo: [
    'Find X8 Pro',
    'Reno 12 Pro 5G',
    'Reno 12',
    'Reno 11 F 5G',
    'A79 5G',
    'A60',
  ],
  Vivo: [
    'X100 Pro',
    'V40 Pro',
    'V40',
    'V30e',
    'Y200',
    'Y100',
    'Y28',
  ],
  Realme: [
    'Realme GT 6',
    'Realme 13 Pro+ 5G',
    'Realme 12+ 5G',
    'Realme C67',
    'Realme Note 50',
  ],
  Infinix: [
    'Zero 40 5G',
    'Note 40 Pro+',
    'Note 40 Pro',
    'GT 20 Pro',
    'Hot 50 Pro+',
    'Hot 40i',
    'Smart 8',
  ],
  Tecno: [
    'Camon 30 Premier',
    'Camon 30 Pro',
    'Camon 30',
    'Spark 20 Pro+',
    'Spark 20',
    'Pova 6 Pro',
  ],
  Motorola: [
    'Edge 50 Ultra',
    'Edge 50 Pro',
    'Razr 50 Ultra',
    'Moto G85 5G',
    'Moto G Power (2024)',
  ],
  Nothing: ['Phone (2a) Plus', 'Phone (2a)', 'Phone (2)', 'Phone (1)', 'CMF Phone 1'],
  Honor: ['Magic6 Pro', 'Honor 200 Pro', 'Honor 200', 'Honor X9b'],
  Huawei: ['Pura 70 Ultra', 'Mate 60 Pro', 'Nova 12s', 'P60 Pro'],
  Nokia: ['HMD Skyline', 'Nokia G42 5G', 'Nokia C32', 'Nokia XR21'],
  Sony: ['Xperia 1 VI', 'Xperia 10 VI', 'Xperia 5 V'],
  Asus: ['ROG Phone 8 Pro', 'Zenfone 11 Ultra', 'Zenfone 10'],
};

const LOADING_STAGES = [
  'Identifying hardware profile and OS menu paths…',
  'Evaluating possible root causes for this model…',
  'Ordering troubleshooting steps from easiest to advanced…',
  'Checking safety hazards and factory-reset data-loss rules…',
];

const HISTORY_STORAGE_KEY = 'pocketfix_recent_checks_v1';
const MAX_HISTORY_ITEMS = 8;

const state = {
  aiConfigured: null,
  currentRequest: null,
  currentDiagnosis: null,
  completedSteps: new Set(),
  solvedStep: null,
  followUpHistory: [],
  loadingTimer: null,
  progressTimer: null,
  toastTimer: null,
};

const els = {
  engineStatus: document.getElementById('engine-status'),
  engineStatusText: document.getElementById('engine-status-text'),
  brandHomeLink: document.getElementById('brand-home-link'),
  historyToggleBtn: document.getElementById('history-toggle-btn'),
  historyBackdrop: document.getElementById('history-backdrop'),
  historyDrawer: document.getElementById('history-drawer'),
  historyCloseBtn: document.getElementById('history-close-btn'),
  historyList: document.getElementById('history-list'),
  historyClearBtn: document.getElementById('history-clear-btn'),

  introSection: document.getElementById('intro-section'),
  intakeSection: document.getElementById('intake-section'),
  form: document.getElementById('diagnostic-form'),
  brandSelect: document.getElementById('phone-brand'),
  customBrandGroup: document.getElementById('custom-brand-group'),
  customBrandInput: document.getElementById('custom-brand'),
  modelInput: document.getElementById('phone-model'),
  modelSuggestions: document.getElementById('model-suggestions'),
  problemTextarea: document.getElementById('problem-description'),
  charCounter: document.getElementById('char-counter'),
  osVersionInput: document.getElementById('os-version'),
  formError: document.getElementById('form-error'),
  findBtn: document.getElementById('find-solution-btn'),

  loadingSection: document.getElementById('loading-section'),
  loadingTitle: document.getElementById('loading-title'),
  loadingStage: document.getElementById('loading-stage'),
  loadingProgressBar: document.getElementById('loading-progress-bar'),

  errorSection: document.getElementById('error-section'),
  errorTitle: document.getElementById('error-title'),
  errorMessage: document.getElementById('error-message'),
  setupHintBox: document.getElementById('setup-hint-box'),
  errorRetryBtn: document.getElementById('error-retry-btn'),
  errorEditBtn: document.getElementById('error-edit-btn'),

  resultsSection: document.getElementById('results-section'),
  urgentAlertBanner: document.getElementById('urgent-alert-banner'),
  resultDevicePill: document.getElementById('result-device-pill'),
  resultUrgencyTag: document.getElementById('result-urgency-tag'),
  resultProblemSummary: document.getElementById('result-problem-summary'),
  resultAiMeta: document.getElementById('result-ai-meta'),
  copyGuideBtn: document.getElementById('copy-guide-btn'),
  printGuideBtn: document.getElementById('print-guide-btn'),
  newDiagnosisBtn: document.getElementById('new-diagnosis-btn'),
  progressCount: document.getElementById('progress-count'),
  progressFill: document.getElementById('progress-fill'),

  solvedBanner: document.getElementById('solved-banner'),
  solvedTitle: document.getElementById('solved-title'),
  solvedCopy: document.getElementById('solved-copy'),
  solvedNewBtn: document.getElementById('solved-new-btn'),

  causesList: document.getElementById('causes-list'),
  solutionsList: document.getElementById('solutions-list'),
  proHelpText: document.getElementById('pro-help-text'),
  preventionPanel: document.getElementById('prevention-panel'),
  preventionText: document.getElementById('prevention-text'),

  followupThread: document.getElementById('followup-thread'),
  followupForm: document.getElementById('followup-form'),
  followupInput: document.getElementById('followup-input'),
  followupSubmitBtn: document.getElementById('followup-submit-btn'),
  followupError: document.getElementById('followup-error'),

  toast: document.getElementById('toast'),
};

function createEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof text === 'string') node.textContent = text;
  return node;
}

function createWarningIcon(isDanger) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.85');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  if (isDanger) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M10 2.5l8 14H2l8-14zM10 8v4M10 14.5h.01');
    svg.appendChild(path);
  } else {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', '10');
    circle.setAttribute('cy', '10');
    circle.setAttribute('r', '7.8');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M10 6.4v4.3M10 13.7h.01');
    svg.appendChild(circle);
    svg.appendChild(path);
  }
  return svg;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2800);
}

async function checkServerHealth() {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) throw new Error('Health check failed');
    const data = await res.json();
    state.aiConfigured = Boolean(data.aiConfigured);
    if (data.aiConfigured) {
      els.engineStatus.dataset.state = 'ready';
      els.engineStatusText.textContent = `${data.provider} ready`;
      els.engineStatus.title = `Live AI backend: ${data.provider} (${data.model})`;
    } else {
      els.engineStatus.dataset.state = 'missing';
      els.engineStatusText.textContent = 'API key required';
      els.engineStatus.title = 'Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY on the server.';
    }
  } catch {
    state.aiConfigured = false;
    els.engineStatus.dataset.state = 'error';
    els.engineStatusText.textContent = 'Server offline';
  }
}

function updateModelSuggestions(brand) {
  els.modelSuggestions.replaceChildren();
  const list = MODEL_SUGGESTIONS[brand] || [];
  list.forEach((modelName) => {
    const opt = document.createElement('option');
    opt.value = modelName;
    els.modelSuggestions.appendChild(opt);
  });
  if (brand === 'Other') {
    els.customBrandGroup.hidden = false;
    els.customBrandInput.required = true;
    els.modelInput.placeholder = 'Enter exact model name';
  } else {
    els.customBrandGroup.hidden = true;
    els.customBrandInput.required = false;
    els.modelInput.placeholder = list[0] ? `e.g. ${list[0]}` : 'e.g. Galaxy S24 Ultra or iPhone 15 Pro';
  }
}

function updateCharCounter() {
  const len = els.problemTextarea.value.length;
  els.charCounter.textContent = `${len} / 2000`;
}

function showFormError(message) {
  if (!message) {
    els.formError.hidden = true;
    els.formError.textContent = '';
    return;
  }
  els.formError.textContent = message;
  els.formError.hidden = false;
}

function setLoadingUI(isLoading, deviceLabel = '') {
  if (isLoading) {
    els.findBtn.disabled = true;
    els.findBtn.querySelector('.btn-label').textContent = 'Analyzing…';
    els.errorSection.hidden = true;
    els.resultsSection.hidden = true;
    els.loadingSection.hidden = false;
    els.loadingTitle.textContent = deviceLabel
      ? `Diagnosing your ${deviceLabel}…`
      : 'Analyzing your device…';

    let stageIndex = 0;
    let progress = 16;
    els.loadingStage.textContent = LOADING_STAGES[0];
    els.loadingProgressBar.style.width = `${progress}%`;

    clearInterval(state.loadingTimer);
    clearInterval(state.progressTimer);

    state.loadingTimer = setInterval(() => {
      stageIndex = (stageIndex + 1) % LOADING_STAGES.length;
      els.loadingStage.textContent = LOADING_STAGES[stageIndex];
    }, 2400);

    state.progressTimer = setInterval(() => {
      if (progress < 88) {
        progress += Math.max(2, Math.round((90 - progress) * 0.16));
        els.loadingProgressBar.style.width = `${progress}%`;
      }
    }, 650);

    els.loadingSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else {
    clearInterval(state.loadingTimer);
    clearInterval(state.progressTimer);
    els.loadingProgressBar.style.width = '100%';
    els.loadingSection.hidden = true;
    els.findBtn.disabled = false;
    els.findBtn.querySelector('.btn-label').textContent = 'Find Solution';
  }
}

function getFormPayload() {
  const selectedBrand = els.brandSelect.value;
  const brand = selectedBrand === 'Other' ? els.customBrandInput.value.trim() : selectedBrand;
  const model = els.modelInput.value.trim();
  const problem = els.problemTextarea.value.trim();
  const osVersion = els.osVersionInput.value.trim();
  const checkedEvents = Array.from(
    els.form.querySelectorAll('input[name="recentEvent"]:checked')
  ).map((input) => input.value);

  return {
    brand,
    model,
    problem,
    context: {
      osVersion,
      recentEvents: checkedEvents.join(', '),
    },
  };
}

function validatePayload(payload) {
  if (!els.brandSelect.value) {
    return 'Please select your phone brand first.';
  }
  if (els.brandSelect.value === 'Other' && payload.brand.length < 2) {
    return 'Please enter your phone brand name.';
  }
  if (payload.model.length < 2) {
    return 'Please enter your exact phone model (for example, iPhone 15 Pro or Galaxy A55 5G).';
  }
  if (payload.problem.length < 8) {
    return 'Please describe the problem with a bit more detail so the AI can give accurate steps.';
  }
  return '';
}

function showErrorSheet({ code, error }) {
  const isConfigMissing = code === 'AI_NOT_CONFIGURED';
  els.errorTitle.textContent = isConfigMissing
    ? 'Live AI API key needed'
    : code === 'AI_RATE_LIMIT' || code === 'RATE_LIMITED'
      ? 'Too many requests right now'
      : 'Could not generate troubleshooting guide';
  els.errorMessage.textContent = error || 'Something went wrong while contacting the AI service.';
  els.setupHintBox.hidden = !isConfigMissing;
  els.errorSection.hidden = false;
  els.resultsSection.hidden = true;
  els.errorSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function updateProgressUI() {
  const total = state.currentDiagnosis?.solutions?.length || 0;
  const done = state.completedSteps.size;
  els.progressCount.textContent = `${done} of ${total} ${total === 1 ? 'step' : 'steps'} done`;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  els.progressFill.style.width = `${pct}%`;
}

function buildWarningBox(kind, heading, bodyText, extraNode = null) {
  const isDanger = kind === 'dataloss';
  const box = createEl('div', `warning-box ${isDanger ? 'warning-box--dataloss' : 'warning-box--safety'}`);
  box.setAttribute('role', 'alert');
  box.appendChild(createWarningIcon(isDanger));
  const content = createEl('div');
  content.appendChild(createEl('span', 'warning-heading', heading));
  content.appendChild(createEl('span', '', bodyText));
  if (extraNode) content.appendChild(extraNode);
  box.appendChild(content);
  return box;
}

function renderDiagnosis(diagnosis, requestPayload, { saveToHistory = true } = {}) {
  state.currentDiagnosis = diagnosis;
  state.currentRequest = requestPayload;
  state.completedSteps = new Set();
  state.solvedStep = null;
  state.followUpHistory = [];

  // Keep form accessible above or tucked cleanly? Hide intro/intake so results breathe cleanly.
  els.introSection.hidden = true;
  els.intakeSection.hidden = true;
  els.errorSection.hidden = true;
  els.solvedBanner.hidden = true;
  els.followupThread.replaceChildren();
  els.followupError.hidden = true;
  els.followupInput.value = '';

  // Urgent safety banner
  if (diagnosis.urgent_safety_alert) {
    els.urgentAlertBanner.replaceChildren();
    els.urgentAlertBanner.appendChild(createWarningIcon(true));
    const copy = createEl('div');
    copy.appendChild(createEl('h3', 'urgent-alert-title', 'Immediate safety warning'));
    copy.appendChild(createEl('p', 'urgent-alert-text', diagnosis.urgent_safety_alert));
    els.urgentAlertBanner.appendChild(copy);
    els.urgentAlertBanner.hidden = false;
  } else {
    els.urgentAlertBanner.hidden = true;
  }

  // Header metadata
  els.resultDevicePill.textContent = diagnosis.device_summary;
  const urgencyMap = {
    low: 'Low urgency',
    moderate: 'Moderate urgency',
    high: 'High urgency',
    critical: 'Critical — safety risk',
  };
  const level = diagnosis.urgency_level || 'moderate';
  els.resultUrgencyTag.dataset.level = level;
  els.resultUrgencyTag.textContent = urgencyMap[level] || 'Moderate urgency';
  els.resultProblemSummary.textContent = diagnosis.problem_summary;

  if (diagnosis.meta?.provider) {
    els.resultAiMeta.textContent = `Generated live by ${diagnosis.meta.provider} (${diagnosis.meta.model})`;
  } else {
    els.resultAiMeta.textContent = 'AI diagnostic guide';
  }

  // Possible causes
  els.causesList.replaceChildren();
  const causes = Array.isArray(diagnosis.possible_causes) ? diagnosis.possible_causes : [];
  if (causes.length === 0) {
    els.causesList.appendChild(
      createEl('p', 'cause-explanation', 'No specific causes were identified. Follow the ordered steps below to narrow down the issue.')
    );
  } else {
    causes.forEach((cause) => {
      const item = createEl('div', 'cause-item');
      const top = createEl('div', 'cause-top');
      top.appendChild(createEl('span', 'cause-title', cause.title));
      const badges = createEl('div', 'cause-badges');
      badges.appendChild(createEl('span', 'badge-neutral', cause.category));
      const likelihood = createEl('span', 'badge-likelihood', `${cause.likelihood} likelihood`);
      likelihood.dataset.likelihood = cause.likelihood;
      badges.appendChild(likelihood);
      top.appendChild(badges);
      item.appendChild(top);
      item.appendChild(createEl('p', 'cause-explanation', cause.explanation));
      els.causesList.appendChild(item);
    });
  }

  // Solutions (easiest -> most advanced)
  els.solutionsList.replaceChildren();
  const solutions = Array.isArray(diagnosis.solutions) ? diagnosis.solutions : [];
  solutions.forEach((step) => {
    const card = createEl('article', 'step-card');
    card.id = `solution-step-${step.step_number}`;

    const head = createEl('div', 'step-head');
    const badge = createEl('span', 'step-number-badge', String(step.step_number));
    head.appendChild(badge);

    const headMain = createEl('div', 'step-head-main');
    headMain.appendChild(createEl('h4', 'step-title', step.title));

    const meta = createEl('div', 'step-meta');
    const diffPill = createEl('span', 'meta-pill', step.difficulty);
    diffPill.dataset.difficulty = step.difficulty;
    meta.appendChild(diffPill);
    meta.appendChild(createEl('span', 'meta-time', step.estimated_time));

    if (step.risk_level === 'high_risk') {
      const risk = createEl('span', 'meta-risk', step.is_data_loss_risk ? 'Data loss risk' : 'High risk');
      risk.dataset.risk = 'high_risk';
      meta.appendChild(risk);
    } else if (step.risk_level === 'caution') {
      const risk = createEl('span', 'meta-risk', 'Caution');
      risk.dataset.risk = 'caution';
      meta.appendChild(risk);
    }

    headMain.appendChild(meta);
    head.appendChild(headMain);
    card.appendChild(head);

    const body = createEl('div', 'step-body');
    if (step.summary) {
      body.appendChild(createEl('p', 'step-summary', step.summary));
    }

    // Build instructions block (gated behind acknowledgment if factory reset / data loss)
    const instructionsWrap = createEl('div', 'step-instructions-wrap');
    const ol = createEl('ol', 'step-instructions');
    step.instructions.forEach((line) => {
      ol.appendChild(createEl('li', '', line));
    });

    if (step.is_data_loss_risk) {
      const gateId = `confirm-reset-${step.step_number}`;
      const gateLabel = createEl('label', 'reset-gate-check');
      gateLabel.setAttribute('for', gateId);
      const gateCheckbox = document.createElement('input');
      gateCheckbox.type = 'checkbox';
      gateCheckbox.id = gateId;
      gateLabel.appendChild(gateCheckbox);
      gateLabel.appendChild(
        createEl('span', '', 'I understand this step permanently erases data and I have backed up anything important.')
      );

      const dataWarning = buildWarningBox(
        'dataloss',
        'Factory reset / data-loss warning — read before continuing',
        step.data_loss_warning ||
          'This action permanently deletes your personal data including photos, contacts, messages, and apps. Back up your device first.',
        gateLabel
      );
      body.appendChild(dataWarning);

      if (step.safety_warning) {
        body.appendChild(buildWarningBox('safety', 'Safety warning', step.safety_warning));
      }

      const gatedNotice = createEl(
        'p',
        'gated-notice',
        'Instructions are paused until you check the data-loss acknowledgment box above.'
      );
      instructionsWrap.classList.add('is-gated');
      instructionsWrap.appendChild(gatedNotice);
      ol.hidden = true;
      instructionsWrap.appendChild(ol);

      gateCheckbox.addEventListener('change', () => {
        const unlocked = gateCheckbox.checked;
        ol.hidden = !unlocked;
        gatedNotice.hidden = unlocked;
        instructionsWrap.classList.toggle('is-gated', !unlocked);
      });
    } else {
      if (step.safety_warning) {
        body.appendChild(buildWarningBox('safety', 'Safety warning — read first', step.safety_warning));
      }
      instructionsWrap.appendChild(ol);
    }

    body.appendChild(instructionsWrap);

    if (step.expected_outcome) {
      const outcome = createEl('p', 'step-outcome');
      outcome.appendChild(createEl('strong', '', 'What to check: '));
      outcome.appendChild(document.createTextNode(step.expected_outcome));
      body.appendChild(outcome);
    }
    card.appendChild(body);

    // Interactive footer
    const footer = createEl('div', 'step-footer');
    const doneLabel = createEl('label', 'step-check-label');
    const doneCheckbox = document.createElement('input');
    doneCheckbox.type = 'checkbox';
    doneCheckbox.id = `step-done-${step.step_number}`;
    doneLabel.appendChild(doneCheckbox);
    doneLabel.appendChild(createEl('span', '', 'Mark step completed'));

    doneCheckbox.addEventListener('change', () => {
      if (doneCheckbox.checked) {
        state.completedSteps.add(step.step_number);
        card.classList.add('is-done');
        badge.textContent = '✓';
      } else {
        state.completedSteps.delete(step.step_number);
        card.classList.remove('is-done');
        badge.textContent = String(step.step_number);
      }
      updateProgressUI();
    });

    const solveBtn = createEl('button', 'step-solve-btn', 'This solved it');
    solveBtn.type = 'button';
    solveBtn.addEventListener('click', () => {
      const alreadySolved = state.solvedStep === step.step_number;
      document.querySelectorAll('.step-card').forEach((el) => {
        el.classList.remove('is-solved');
        const btn = el.querySelector('.step-solve-btn');
        if (btn) btn.textContent = 'This solved it';
      });

      if (alreadySolved) {
        state.solvedStep = null;
        els.solvedBanner.hidden = true;
      } else {
        state.solvedStep = step.step_number;
        card.classList.add('is-solved');
        solveBtn.textContent = 'Solved here ✓';
        if (!doneCheckbox.checked) {
          doneCheckbox.checked = true;
          doneCheckbox.dispatchEvent(new Event('change'));
        }
        els.solvedTitle.textContent = `Fixed at Step ${step.step_number}: ${step.title}`;
        els.solvedCopy.textContent = 'You can stop right here—no need to try the remaining advanced steps.';
        els.solvedBanner.hidden = false;
        els.solvedBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    footer.appendChild(doneLabel);
    footer.appendChild(solveBtn);
    card.appendChild(footer);
    els.solutionsList.appendChild(card);
  });

  // Pro help & prevention
  els.proHelpText.textContent = diagnosis.when_to_seek_pro_help;
  if (diagnosis.prevention_tip) {
    els.preventionText.textContent = diagnosis.prevention_tip;
    els.preventionPanel.hidden = false;
  } else {
    els.preventionPanel.hidden = true;
  }

  updateProgressUI();
  els.resultsSection.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (saveToHistory) {
    saveHistoryItem(requestPayload, diagnosis);
  }
}

function resetToIntake({ preserveFields = true } = {}) {
  els.resultsSection.hidden = true;
  els.errorSection.hidden = true;
  els.loadingSection.hidden = true;
  els.introSection.hidden = false;
  els.intakeSection.hidden = false;
  if (!preserveFields) {
    els.form.reset();
    updateModelSuggestions('');
    updateCharCounter();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function buildCopyText() {
  const d = state.currentDiagnosis;
  if (!d) return '';
  const lines = [
    `PocketFix Diagnostic Guide — ${d.device_summary}`,
    `Issue: ${d.problem_summary}`,
    `Urgency: ${d.urgency_level.toUpperCase()}`,
    '',
  ];
  if (d.urgent_safety_alert) {
    lines.push(`IMMEDIATE SAFETY ALERT: ${d.urgent_safety_alert}`, '');
  }
  lines.push('POSSIBLE CAUSES:');
  d.possible_causes.forEach((c) => {
    lines.push(`- ${c.title} (${c.category}, ${c.likelihood} likelihood): ${c.explanation}`);
  });
  lines.push('', 'TROUBLESHOOTING STEPS (EASIEST TO ADVANCED):');
  d.solutions.forEach((s) => {
    lines.push('', `Step ${s.step_number}: ${s.title} [${s.difficulty} · ${s.estimated_time}]`);
    if (s.summary) lines.push(s.summary);
    if (s.data_loss_warning) lines.push(`DATA LOSS WARNING: ${s.data_loss_warning}`);
    if (s.safety_warning) lines.push(`SAFETY WARNING: ${s.safety_warning}`);
    s.instructions.forEach((inst, idx) => lines.push(`  ${idx + 1}. ${inst}`));
    if (s.expected_outcome) lines.push(`Check: ${s.expected_outcome}`);
  });
  lines.push('', `WHEN TO SEEK PROFESSIONAL REPAIR:\n${d.when_to_seek_pro_help}`);
  if (d.prevention_tip) {
    lines.push('', `PREVENTION TIP:\n${d.prevention_tip}`);
  }
  return lines.join('\n');
}

async function runDiagnosis(payload) {
  setLoadingUI(true, `${payload.brand} ${payload.model}`);
  try {
    const res = await fetch('/api/troubleshoot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'initial', ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    setLoadingUI(false);

    if (!res.ok) {
      if (data.code === 'AI_NOT_CONFIGURED') {
        els.engineStatus.dataset.state = 'missing';
        els.engineStatusText.textContent = 'API key required';
      }
      showErrorSheet(data);
      return;
    }

    renderDiagnosis(data, payload, { saveToHistory: true });
  } catch {
    setLoadingUI(false);
    showErrorSheet({
      code: 'NETWORK_ERROR',
      error: 'Could not reach the PocketFix server. Check that the server is running and try again.',
    });
  }
}

function appendFollowUpEntry(question, response) {
  const entry = createEl('div', 'followup-entry');
  entry.appendChild(createEl('p', 'followup-q', `Q: ${question}`));

  if (response.data_loss_warning) {
    entry.appendChild(
      buildWarningBox('dataloss', 'Data-loss warning', response.data_loss_warning)
    );
  }
  if (response.safety_warning) {
    entry.appendChild(
      buildWarningBox('safety', 'Safety warning', response.safety_warning)
    );
  }

  entry.appendChild(createEl('p', 'followup-a', response.answer));

  if (Array.isArray(response.next_actions) && response.next_actions.length > 0) {
    const list = createEl('ol', 'followup-actions');
    response.next_actions.forEach((step) => list.appendChild(createEl('li', '', step)));
    entry.appendChild(list);
  }

  if (response.escalate_to_repair) {
    entry.appendChild(
      buildWarningBox(
        'safety',
        'Service center recommended',
        'Based on this follow-up, continuing DIY repairs may not resolve the issue safely. Consider having an authorized technician inspect the phone.'
      )
    );
  }

  els.followupThread.appendChild(entry);
  entry.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function handleFollowUpSubmit(event) {
  event.preventDefault();
  els.followupError.hidden = true;
  const question = els.followupInput.value.trim();
  if (question.length < 3) {
    els.followupError.textContent = 'Please enter a follow-up question (at least 3 characters).';
    els.followupError.hidden = false;
    return;
  }
  if (!state.currentRequest || !state.currentDiagnosis) return;

  els.followupSubmitBtn.disabled = true;
  els.followupSubmitBtn.textContent = 'Thinking…';
  els.followupInput.disabled = true;

  try {
    const res = await fetch('/api/troubleshoot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'followup',
        brand: state.currentRequest.brand,
        model: state.currentRequest.model,
        problem: state.currentRequest.problem,
        previousDiagnosis: state.currentDiagnosis,
        question,
        history: state.followUpHistory,
      }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      els.followupError.textContent = data.error || 'Unable to answer right now. Please try again.';
      els.followupError.hidden = false;
      return;
    }

    state.followUpHistory.push({ question, answer: data.answer });
    appendFollowUpEntry(question, data);
    els.followupInput.value = '';
  } catch {
    els.followupError.textContent = 'Network error while reaching the AI server. Please try again.';
    els.followupError.hidden = false;
  } finally {
    els.followupSubmitBtn.disabled = false;
    els.followupSubmitBtn.textContent = 'Ask AI';
    els.followupInput.disabled = false;
    els.followupInput.focus();
  }
}

// Local history helpers (only stores real past AI responses in this browser)
function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistoryItem(requestPayload, diagnosis) {
  try {
    const items = loadHistory();
    items.unshift({
      id: Date.now().toString(36),
      savedAt: new Date().toISOString(),
      request: requestPayload,
      diagnosis,
    });
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
    refreshHistoryUI();
  } catch {
    // Ignore storage quota errors
  }
}

function refreshHistoryUI() {
  const items = loadHistory();
  els.historyToggleBtn.hidden = items.length === 0;
  els.historyList.replaceChildren();
  items.forEach((item) => {
    const btn = createEl('button', 'history-item');
    btn.type = 'button';
    btn.appendChild(createEl('span', 'history-item-device', item.diagnosis.device_summary));
    btn.appendChild(createEl('span', 'history-item-summary', item.diagnosis.problem_summary));
    btn.addEventListener('click', () => {
      closeHistoryDrawer();
      renderDiagnosis(item.diagnosis, item.request, { saveToHistory: false });
    });
    els.historyList.appendChild(btn);
  });
}

function openHistoryDrawer() {
  refreshHistoryUI();
  els.historyBackdrop.hidden = false;
  els.historyDrawer.hidden = false;
  els.historyCloseBtn.focus();
}

function closeHistoryDrawer() {
  els.historyBackdrop.hidden = true;
  els.historyDrawer.hidden = true;
}

// Event bindings
els.brandSelect.addEventListener('change', () => {
  updateModelSuggestions(els.brandSelect.value);
  showFormError('');
});

els.problemTextarea.addEventListener('input', () => {
  updateCharCounter();
  if (!els.formError.hidden) showFormError('');
});

document.querySelectorAll('.starter-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    els.problemTextarea.value = chip.dataset.starter || '';
    updateCharCounter();
    els.problemTextarea.focus();
    showFormError('');
  });
});

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = getFormPayload();
  const validationError = validatePayload(payload);
  if (validationError) {
    showFormError(validationError);
    return;
  }
  showFormError('');
  state.currentRequest = payload;
  await runDiagnosis(payload);
});

els.errorRetryBtn.addEventListener('click', () => {
  if (state.currentRequest) {
    runDiagnosis(state.currentRequest);
  } else {
    resetToIntake({ preserveFields: true });
  }
});

els.errorEditBtn.addEventListener('click', () => resetToIntake({ preserveFields: true }));
els.newDiagnosisBtn.addEventListener('click', () => resetToIntake({ preserveFields: false }));
els.solvedNewBtn.addEventListener('click', () => resetToIntake({ preserveFields: false }));
els.brandHomeLink.addEventListener('click', (event) => {
  event.preventDefault();
  resetToIntake({ preserveFields: true });
});

els.copyGuideBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(buildCopyText());
    showToast('Troubleshooting guide copied to clipboard');
  } catch {
    showToast('Unable to copy automatically — use Print to save');
  }
});

els.printGuideBtn.addEventListener('click', () => window.print());
els.followupForm.addEventListener('submit', handleFollowUpSubmit);

els.historyToggleBtn.addEventListener('click', openHistoryDrawer);
els.historyCloseBtn.addEventListener('click', closeHistoryDrawer);
els.historyBackdrop.addEventListener('click', closeHistoryDrawer);
els.historyClearBtn.addEventListener('click', () => {
  localStorage.removeItem(HISTORY_STORAGE_KEY);
  refreshHistoryUI();
  closeHistoryDrawer();
  showToast('Local history cleared');
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !els.historyDrawer.hidden) {
    closeHistoryDrawer();
  }
});

// Initialize
updateCharCounter();
refreshHistoryUI();
checkServerHealth();
