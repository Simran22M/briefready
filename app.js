(() => {
  const MAX_LENGTH = 5000;
  const THEME_STORAGE_KEY = 'briefready-theme';

  const SAMPLES = {
    redesign: 'We need a more modern website for our accounting firm. Our current site feels outdated and hard to use on phones.',
    launch: 'We are launching a new smart water bottle next month and need a landing page with pre-orders, product photos, and an FAQ.',
    brand: 'We want a fresh brand look across our homepage and social banners. We need it ready before our trade show, with a clean layout.'
  };

  const htmlEl = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  const moonIcon = document.getElementById('themeIconMoon');
  const sunIcon = document.getElementById('themeIconSun');

  const intakeView = document.getElementById('intakeView');
  const reviewView = document.getElementById('reviewView');
  const brandHomeLink = document.getElementById('brandHomeLink');

  const intakeForm = document.getElementById('intakeForm');
  const requestInput = document.getElementById('requestInput');
  const charCount = document.getElementById('charCount');
  const intakeError = document.getElementById('intakeError');
  const reviewBtn = document.getElementById('reviewBtn');
  const reviewBtnText = document.getElementById('reviewBtnText');
  const reviewSpinner = document.getElementById('reviewSpinner');

  const originalRequestText = document.getElementById('originalRequestText');
  const itemsContainer = document.getElementById('itemsContainer');
  const questionsContainer = document.getElementById('questionsContainer');
  const copyBriefBtn = document.getElementById('copyBriefBtn');
  const copyQuestionsBtn = document.getElementById('copyQuestionsBtn');
  const clearBtn = document.getElementById('clearBtn');

  let currentReviewData = null;

  // --- Theme Management ---
  function applyTheme(theme) {
    htmlEl.setAttribute('data-bs-theme', theme);
    if (theme === 'dark') {
      moonIcon.classList.add('d-none');
      sunIcon.classList.remove('d-none');
    } else {
      sunIcon.classList.add('d-none');
      moonIcon.classList.remove('d-none');
    }
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      applyTheme(saved);
      return;
    }
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem(THEME_STORAGE_KEY)) {
      applyTheme(e.matches ? 'dark' : 'light');
    }
  });

  themeToggle.addEventListener('click', () => {
    const next = htmlEl.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_STORAGE_KEY, next);
    applyTheme(next);
  });

  // --- Helpers ---
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showError(msg) {
    intakeError.textContent = msg;
    intakeError.classList.remove('d-none');
  }

  function clearError() {
    intakeError.textContent = '';
    intakeError.classList.add('d-none');
  }

  function setLoading(isLoading) {
    reviewBtn.disabled = isLoading;
    requestInput.disabled = isLoading;
    reviewBtnText.textContent = isLoading ? 'Reviewing...' : 'Review';
    reviewSpinner.classList.toggle('d-none', !isLoading);
  }

  function updateCharCount() {
    const len = requestInput.value.length;
    charCount.textContent = `${len} / ${MAX_LENGTH}`;
  }

  function highlightQuotes(text, items) {
    const unclearQuotes = items
      .filter((item) => item.status === 'Unclear' && item.quote && item.quote.trim())
      .map((item) => item.quote.trim());

    let html = escapeHtml(text);
    unclearQuotes.forEach((quote) => {
      const escapedQuote = escapeHtml(quote);
      const pattern = escapedQuote.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(${pattern})`, 'gi');
      html = html.replace(regex, '<mark class="br-highlight">$1</mark>');
    });
    return html;
  }

  function renderReview(requestText, data) {
    const items = Array.isArray(data.items) ? data.items : [];
    const questions = Array.isArray(data.questions)
      ? [...data.questions].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))
      : [];

    currentReviewData = { requestText, items, questions };

    originalRequestText.innerHTML = highlightQuotes(requestText, items);

    itemsContainer.innerHTML = '';
    if (items.length === 0) {
      itemsContainer.innerHTML = '<div class="br-card p-3 br-muted">No items returned.</div>';
    } else {
      items.forEach((item) => {
        const status = ['Confirmed', 'Unclear', 'Missing'].includes(item.status)
          ? item.status
          : 'Unclear';
        const statusKey = status.toLowerCase();
        const typeLabel = item.type ? escapeHtml(item.type) : 'item';
        const quoteHtml = item.quote && item.quote.trim()
          ? `<span class="fw-semibold ms-2">“${escapeHtml(item.quote.trim())}”</span>`
          : '';

        const card = document.createElement('div');
        card.className = 'br-card p-3';
        card.innerHTML = `
          <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
            <div class="fw-semibold">${escapeHtml(item.text || '')}</div>
            <span class="br-badge br-badge-${statusKey}">${status}</span>
          </div>
          <div class="br-item-box br-item-box-${statusKey} d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span class="text-capitalize">${typeLabel}</span>
            ${quoteHtml}
          </div>
        `;
        itemsContainer.appendChild(card);
      });
    }

    questionsContainer.innerHTML = '';
    if (questions.length === 0) {
      questionsContainer.innerHTML = '<div class="br-card p-3 br-muted">No follow-up questions needed.</div>';
    } else {
      questions.forEach((q, idx) => {
        const card = document.createElement('div');
        card.className = 'br-card p-3 d-flex align-items-start gap-3';
        card.innerHTML = `
          <span class="br-question-num">${idx + 1}</span>
          <div>
            <div class="fw-semibold mb-1">${escapeHtml(q.question || '')}</div>
            ${q.risk ? `<div class="small br-muted">Risk if unanswered: ${escapeHtml(q.risk)}</div>` : ''}
          </div>
        `;
        questionsContainer.appendChild(card);
      });
    }

    intakeView.classList.add('d-none');
    reviewView.classList.remove('d-none');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showIntake() {
    reviewView.classList.add('d-none');
    intakeView.classList.remove('d-none');
    clearError();
  }

  async function copyWithFeedback(btn, text) {
    const original = btn.textContent;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copied!';
      setTimeout(() => {
        btn.textContent = original;
      }, 1600);
    } catch {
      btn.textContent = 'Copy failed';
      setTimeout(() => {
        btn.textContent = original;
      }, 1600);
    }
  }

  // --- Event Listeners ---
  requestInput.addEventListener('input', () => {
    updateCharCount();
    if (intakeError.textContent) clearError();
  });

  document.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-sample');
      if (SAMPLES[key]) {
        requestInput.value = SAMPLES[key];
        updateCharCount();
        clearError();
        requestInput.focus();
      }
    });
  });

  intakeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const text = requestInput.value.trim();
    if (!text) {
      showError('Please enter a client request before reviewing.');
      requestInput.focus();
      return;
    }
    if (text.length > MAX_LENGTH) {
      showError(`Request must be ${MAX_LENGTH} characters or fewer.`);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request: text })
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        showError(payload.error || `Request failed (${response.status}).`);
        return;
      }

      renderReview(text, payload);
    } catch {
      showError('Unable to reach the review service. Please try again.');
    } finally {
      setLoading(false);
    }
  });

  copyBriefBtn.addEventListener('click', () => {
    if (!currentReviewData) return;
    const lines = [
      'BriefReady Summary',
      '',
      `Original request: ${currentReviewData.requestText}`,
      ''
    ];
    currentReviewData.items.forEach((item) => {
      const quotePart = item.quote ? ` ("${item.quote}")` : '';
      lines.push(`- [${item.status}] ${item.text}${quotePart}`);
    });
    copyWithFeedback(copyBriefBtn, lines.join('\n'));
  });

  copyQuestionsBtn.addEventListener('click', () => {
    if (!currentReviewData) return;
    const lines = currentReviewData.questions.map(
      (q, i) => `${i + 1}. ${q.question}${q.risk ? ` (Risk: ${q.risk})` : ''}`
    );
    copyWithFeedback(copyQuestionsBtn, lines.join('\n'));
  });

  clearBtn.addEventListener('click', () => {
    currentReviewData = null;
    requestInput.value = '';
    updateCharCount();
    showIntake();
    requestInput.focus();
  });

  brandHomeLink.addEventListener('click', (e) => {
    e.preventDefault();
    showIntake();
  });

  // Initialize
  initTheme();
  updateCharCount();
})();
