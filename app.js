(() => {
  const MAX_LENGTH = 5000;
  const THEME_STORAGE_KEY = 'briefready-theme';

  const SAMPLES = {
    redesign: 'We need a more modern website for our accounting firm. Our current site feels outdated and hard to use on phones.',
    launch: 'We are launching a new smart water bottle next month and need a landing page with pre-orders, product photos, and an FAQ.',
    brand: 'We want a fresh brand look across our homepage and social banners. We need it ready before our trade show, with a clean layout.'
  };

  const FAKE_RESPONSES = {
    redesign: {
      items: [
        {
          id: 'i1',
          type: 'deliverable',
          text: 'Website for accounting firm',
          status: 'Confirmed',
          quote: 'website for our accounting firm'
        },
        {
          id: 'i2',
          type: 'feature',
          text: 'Mobile-friendly experience',
          status: 'Confirmed',
          quote: 'hard to use on phones'
        },
        {
          id: 'i3',
          type: 'vague',
          text: 'What "more modern" means visually',
          status: 'Unclear',
          quote: 'more modern'
        },
        {
          id: 'i4',
          type: 'constraint',
          text: 'Budget and target launch date',
          status: 'Missing',
          quote: ''
        }
      ],
      questions: [
        {
          question: 'Can you share examples of modern accounting or B2B websites you like?',
          risk: 'Design direction may miss expectations and require rework.',
          priority: 1
        },
        {
          question: 'Which pages and client tools (e.g., portal login, booking) need to be included?',
          risk: 'Unplanned pages or integrations can expand scope and cost.',
          priority: 2
        },
        {
          question: 'What is your target launch date and budget range?',
          risk: 'Timeline and scope may not align with available resources.',
          priority: 3
        }
      ]
    },
    launch: {
      items: [
        {
          id: 'i1',
          type: 'deliverable',
          text: 'Product launch landing page',
          status: 'Confirmed',
          quote: 'landing page'
        },
        {
          id: 'i2',
          type: 'feature',
          text: 'Pre-orders, product photos, and FAQ',
          status: 'Confirmed',
          quote: 'pre-orders, product photos, and an FAQ'
        },
        {
          id: 'i3',
          type: 'date',
          text: 'Exact launch date ("next month")',
          status: 'Unclear',
          quote: 'next month'
        },
        {
          id: 'i4',
          type: 'responsibility',
          text: 'Who provides product photography and FAQ copy',
          status: 'Missing',
          quote: ''
        }
      ],
      questions: [
        {
          question: 'What is the exact launch date next month?',
          risk: 'The team may miss the product launch window.',
          priority: 1
        },
        {
          question: 'Which payment or e-commerce platform will handle pre-orders?',
          risk: 'Checkout integration cannot be scoped without a platform.',
          priority: 2
        },
        {
          question: 'Will you provide the product photos and FAQ answers?',
          risk: 'Missing assets can delay page build and QA.',
          priority: 3
        }
      ]
    },
    brand: {
      items: [
        {
          id: 'i1',
          type: 'deliverable',
          text: 'Homepage and social banners',
          status: 'Confirmed',
          quote: 'homepage and social banners'
        },
        {
          id: 'i2',
          type: 'vague',
          text: 'Definition of "fresh brand look" and "clean layout"',
          status: 'Unclear',
          quote: 'fresh brand look'
        },
        {
          id: 'i3',
          type: 'date',
          text: 'Trade show deadline',
          status: 'Unclear',
          quote: 'before our trade show'
        },
        {
          id: 'i4',
          type: 'constraint',
          text: 'Brand guidelines and banner dimensions',
          status: 'Missing',
          quote: ''
        }
      ],
      questions: [
        {
          question: 'When is the trade show, and when do assets need to be finalized?',
          risk: 'Hard event deadlines require clear buffer time.',
          priority: 1
        },
        {
          question: 'Which social platforms and banner sizes are needed?',
          risk: 'Deliverables may need resizing or re-layout later.',
          priority: 2
        },
        {
          question: 'Do you have existing brand colors, fonts, or logos to keep?',
          risk: 'Visual updates may conflict with existing brand assets.',
          priority: 3
        }
      ]
    }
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
  function showError(msg) {
    intakeError.textContent = msg;
    intakeError.classList.remove('d-none');
  }

  function clearError() {
    intakeError.textContent = '';
    intakeError.classList.add('d-none');
  }

  function updateCharCount() {
    charCount.textContent = `${requestInput.value.length} / ${MAX_LENGTH}`;
  }

  function getFakeResponseForText(text) {
    const normalized = text.trim().toLowerCase();
    for (const [key, sampleText] of Object.entries(SAMPLES)) {
      if (sampleText.trim().toLowerCase() === normalized) {
        return FAKE_RESPONSES[key];
      }
    }
    return FAKE_RESPONSES.redesign;
  }

  function renderOriginalRequest(text, activeQuote) {
    originalRequestText.replaceChildren();
    const quote = activeQuote ? activeQuote.trim() : '';

    if (!quote) {
      originalRequestText.appendChild(document.createTextNode(text));
      return;
    }

    const lowerText = text.toLowerCase();
    const lowerQuote = quote.toLowerCase();
    const matchIndex = lowerText.indexOf(lowerQuote);

    if (matchIndex === -1) {
      originalRequestText.appendChild(document.createTextNode(text));
      return;
    }

    const before = text.slice(0, matchIndex);
    const matched = text.slice(matchIndex, matchIndex + quote.length);
    const after = text.slice(matchIndex + quote.length);

    if (before) originalRequestText.appendChild(document.createTextNode(before));
    const mark = document.createElement('mark');
    mark.className = 'br-highlight';
    mark.textContent = matched;
    originalRequestText.appendChild(mark);
    if (after) originalRequestText.appendChild(document.createTextNode(after));
  }

  function renderReview(requestText, data) {
    const items = Array.isArray(data.items) ? data.items : [];
    const questions = Array.isArray(data.questions)
      ? [...data.questions].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))
      : [];

    currentReviewData = { requestText, items, questions };

    const firstUnclear = items.find((item) => item.status === 'Unclear' && item.quote && item.quote.trim());
    renderOriginalRequest(requestText, firstUnclear ? firstUnclear.quote : '');

    itemsContainer.replaceChildren();
    if (items.length === 0) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'br-card p-3 br-muted';
      emptyCard.textContent = 'No items returned.';
      itemsContainer.appendChild(emptyCard);
    } else {
      items.forEach((item) => {
        const status = ['Confirmed', 'Unclear', 'Missing'].includes(item.status)
          ? item.status
          : 'Unclear';
        const statusKey = status.toLowerCase();

        const card = document.createElement('div');
        card.className = 'br-card br-item-card p-3';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');

        const header = document.createElement('div');
        header.className = 'd-flex justify-content-between align-items-center gap-2 mb-2';

        const title = document.createElement('div');
        title.className = 'fw-semibold';
        title.textContent = item.text || '';

        const badge = document.createElement('span');
        badge.className = `br-badge br-badge-${statusKey}`;
        badge.textContent = status;

        header.append(title, badge);

        const box = document.createElement('div');
        box.className = `br-item-box br-item-box-${statusKey} d-flex flex-wrap justify-content-between align-items-center gap-2`;

        const typeEl = document.createElement('span');
        typeEl.className = 'text-capitalize';
        typeEl.textContent = item.type || 'item';
        box.appendChild(typeEl);

        if (item.quote && item.quote.trim()) {
          const quoteEl = document.createElement('span');
          quoteEl.className = 'fw-semibold ms-2';
          quoteEl.textContent = `“${item.quote.trim()}”`;
          box.appendChild(quoteEl);
        }

        card.append(header, box);

        const selectItem = () => {
          itemsContainer.querySelectorAll('.br-item-card').forEach((el) => {
            el.classList.remove('is-selected');
          });
          card.classList.add('is-selected');
          renderOriginalRequest(requestText, item.quote || '');
        };

        card.addEventListener('click', selectItem);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectItem();
          }
        });

        itemsContainer.appendChild(card);
      });
    }

    questionsContainer.replaceChildren();
    if (questions.length === 0) {
      const emptyQ = document.createElement('div');
      emptyQ.className = 'br-card p-3 br-muted';
      emptyQ.textContent = 'No follow-up questions needed.';
      questionsContainer.appendChild(emptyQ);
    } else {
      questions.forEach((q, idx) => {
        const card = document.createElement('div');
        card.className = 'br-card p-3 d-flex align-items-start gap-3';

        const num = document.createElement('span');
        num.className = 'br-question-num';
        num.textContent = String(idx + 1);

        const body = document.createElement('div');
        const qText = document.createElement('div');
        qText.className = 'fw-semibold mb-1';
        qText.textContent = q.question || '';
        body.appendChild(qText);

        if (q.risk) {
          const riskEl = document.createElement('div');
          riskEl.className = 'small br-muted';
          riskEl.textContent = `Risk if unanswered: ${q.risk}`;
          body.appendChild(riskEl);
        }

        card.append(num, body);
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

  intakeForm.addEventListener('submit', (e) => {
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

    const fakeData = getFakeResponseForText(text);
    renderReview(text, fakeData);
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
