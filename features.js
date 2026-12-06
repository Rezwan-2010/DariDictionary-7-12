// ==========================================
// ULTIMATE FEATURES SCRIPT - AFGHAN TURK EDITION (DARI)
// ==========================================

let currentTab = 'dictionary';
let currentGrade = 'all';
let currentLetter = 'all';
let bookmarkedWords = JSON.parse(localStorage.getItem('bookmarks')) || [];

// Pagination state for fast rendering
const WORDS_PER_PAGE = 48;
let currentFilteredList = [];
let currentDisplayedCount = 0;
let currentSearchTerm = '';

let customWords = JSON.parse(localStorage.getItem('customVocab')) || [];
if (typeof vocabularyData !== 'undefined' && Array.isArray(customWords)) {
  const existingSet = new Set(vocabularyData.map(w => w.word));
  customWords.forEach(cw => {
    if (!existingSet.has(cw.word)) vocabularyData.unshift(cw);
  });
}

let flashcardList = [];
let currentFlashIndex = 0;
let flashcardMode = 'standard';
let selectedFlashGrade = 'all';

let quizConfig = { grade: 'all', difficulty: 'medium', questionCount: 10 };
let quizQuestions = [];
let currentQuizIdx = 0;
let quizScore = 0;
let userAnswersLog = [];

let writeConfig = { grade: 'all' };
let writeQuestions = [];
let currentWriteIdx = 0;
let writeScore = 0;

let speedConfig = { grade: 'all' };
let speedGameScore = 0;
let speedGameWord = null;
let speedGameTimer = null;
let speedGameSeconds = 20;

// ==========================================
// HELPER: DECORATED SECTION TITLE & STATS BAR
// ==========================================
function buildSectionHeader(iconFile, fallbackEmoji, title, subtitle = '') {
  return `
    <div class="section-title-header">
      <div class="section-title-badge">
        <img src="${iconFile}" alt="" class="section-title-icon" onerror="this.outerHTML='<span style=\\'font-size:1.6rem;\\'>${fallbackEmoji}</span>'">
        <h2 class="section-title-text">${title}</h2>
      </div>
      ${subtitle ? `<p class="section-subtitle">${subtitle}</p>` : ''}
    </div>
  `;
}

function buildGradePillsHtml(groupId, activeGrade = 'all', onSelectCallbackName) {
  const grades = [
    { val: 'all', label: 'همه صنوف' },
    { val: '7', label: 'صنف ۷' },
    { val: '8', label: 'صنف ۸' },
    { val: '9', label: 'صنف ۹' },
    { val: '10', label: 'صنف ۱۰' },
    { val: '11', label: 'صنف ۱۱' },
    { val: '12', label: 'صنف ۱۲' }
  ];
  return `
    <div id="${groupId}" style="margin-bottom: 22px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
      ${grades.map(g => `
        <button type="button" class="filter-btn ${String(activeGrade) === String(g.val) ? 'active' : ''}" onclick="${onSelectCallbackName}('${g.val}', this)">${g.label}</button>
      `).join('')}
    </div>
  `;
}

function setStatsBar(iconFile, fallbackEmoji, text) {
  const statsContainer = document.getElementById('stats');
  if (!statsContainer) return;
  statsContainer.innerHTML = `
    <img src="${iconFile}" alt="" class="stats-icon" onerror="this.outerHTML='<span>${fallbackEmoji}</span>'">
    <span>${text}</span>
  `;
}

// ==========================================
// MASCOT STATES & DRAGGABLE / MINI-AI LOGIC
// ==========================================
const mascotForms = [
  { emoji: '🦉', name: 'جغد دانا (برهان)', tip: 'توانا بود هر چه دانا بود! لغت‌های امروز را مرور کردی؟ 🦉' },
  { emoji: '🐆', name: 'پلنگ برفی (شبرغان)', tip: 'در کوه‌های بلند پامیر، تمرکز و پشتکار کلید پیروزی است! 🏔️' },
  { emoji: '🦅', name: 'عقاب طلایی (پامیر)', tip: 'با فلش‌کارت‌ها و آزمون‌ها اوج بگیر! 🦅' },
  { emoji: '🦁', name: 'شیر خورشید (ادبیات)', tip: 'لغت‌نامه دری غنی از حکمت و شعر است! 📜' }
];
let currentMascotIndex = 0;

function morphMascotShape() {
  playSound('click');
  currentMascotIndex = (currentMascotIndex + 1) % mascotForms.length;
  const form = mascotForms[currentMascotIndex];
  
  const emojiEl = document.getElementById('mascotEmoji');
  const speechEl = document.getElementById('mascotSpeech');
  if (emojiEl) emojiEl.textContent = form.emoji;
  if (speechEl) speechEl.innerHTML = `${form.tip} <img src="Star.png" alt="" style="width:16px; vertical-align:middle;">✨ (شکل: ${form.name})`;
  showToast(`شکل مشاور تغییر کرد: ${form.name}`);
}

function toggleMascotChat(e) {
  if (e) e.stopPropagation();
  playSound('click');
  const modal = document.getElementById('mascotChatModal');
  if (!modal) return;
  const isVisible = modal.style.display === 'flex';
  modal.style.display = isVisible ? 'none' : 'flex';
  if (!isVisible) {
    const input = document.getElementById('mascotInputQuery');
    if (input) input.focus();
  }
}

function handleMascotQueryKey(e) {
  if (e.key === 'Enter') sendMascotQuery();
}

function sendMascotQuery() {
  const input = document.getElementById('mascotInputQuery');
  const body = document.getElementById('mascotChatBody');
  if (!input || !body) return;
  const q = input.value.trim();
  if (!q) return;

  playSound('click');
  body.innerHTML += `<div class="ai-msg user">${escapeHtml(q)}</div>`;
  input.value = '';
  body.scrollTop = body.scrollHeight;

  let reply = 'من اینجا هستم تا در یادگیری واژگان دری به شما کمک کنم! می‌توانی درباره فلش‌کارت‌ها، آزمون‌ها، بازی مقایسوی یا نحوه جستجو بپرسی.';
  const lower = q.toLowerCase();

  if (lower.includes('فلش') || lower.includes('کارت')) {
    reply = '🃏 بخش فلش‌کارت به شما کمک می‌کند واژگان را با حالت استاندارد یا معکوس یاد بگیرید. برای رفتن به آن روی تب فلش‌کارت در بالای صفحه کلیک کنید!';
  } else if (lower.includes('آزمون') || lower.includes('سوال') || lower.includes('امتحان')) {
    reply = '📝 شما می‌توانید در بخش «چهار جوابه» یا «امتحان نوشتاری» سطح خود را بسنجید و کارنامه دریافت کنید!';
  } else if (lower.includes('بازی') || lower.includes('سرعت')) {
    reply = '🎮 بازی مقایسوی و مسابقه سرعت به شما کمک می‌کنند لغات را به صورت سرگرم‌کننده و با تایمر تمرین کنید!';
  } else if (lower.includes('هوش مصنوعی') || lower.includes('مشاور')) {
    reply = '🤖 تب هوش مصنوعی به صورت اختصاصی برای پاسخ به سوالات زبان و ادبیات دری (گرامر، شعرا و متون) آماده شده است.';
  } else if (lower.includes('دلخواه') || lower.includes('ذخیره')) {
    reply = '❤️ با کلیک روی آیکون قلب کنار هر لغت، آن را به لغات دلخواه خود اضافه کنید تا همیشه در دسترس باشد.';
  } else if (lower.includes('صنف')) {
    reply = '📚 این لغت‌نامه شامل واژگان استاندارد صنف‌های ۷ الی ۱۲ مکاتب معارف افغان ترک است که می‌توانید از فیلترهای بالا صنف دلخواه را انتخاب کنید.';
  }

  setTimeout(() => {
    body.innerHTML += `<div class="ai-msg bot">${escapeHtml(reply)}</div>`;
    body.scrollTop = body.scrollHeight;
    playSound('correct');
  }, 400);
}

// Adjust top padding dynamically so fixed header never overlaps content
function syncNavbarPadding() {
  const nav = document.getElementById('topNavbar');
  if (nav) {
    document.body.style.paddingTop = (nav.offsetHeight + 8) + 'px';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initApp();
  checkDailyStreak();
  updateBookmarkBadge();
  initDraggableMascot();
  syncNavbarPadding();
  window.addEventListener('resize', syncNavbarPadding);
});

function initDraggableMascot() {
  const container = document.getElementById('mascotContainer');
  if (!container) return;

  let isDragging = false;
  let startX, startY, initialX, initialY;

  container.addEventListener('mousedown', dragStart);
  document.addEventListener('mousemove', drag);
  document.addEventListener('mouseup', dragEnd);

  container.addEventListener('touchstart', dragStart, { passive: true });
  document.addEventListener('touchmove', drag, { passive: false });
  document.addEventListener('touchend', dragEnd);

  function dragStart(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || e.target.closest('#mascotChatModal')) return;
    isDragging = true;
    const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;

    startX = clientX;
    startY = clientY;
    const rect = container.getBoundingClientRect();
    initialX = window.innerWidth - rect.right;
    initialY = window.innerHeight - rect.bottom;
    container.style.transition = 'none';
  }

  function drag(e) {
    if (!isDragging) return;
    const clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;

    const dx = startX - clientX;
    const dy = startY - clientY;

    container.style.right = `${initialX + dx}px`;
    container.style.bottom = `${initialY + dy}px`;
    if (e.type === 'touchmove') e.preventDefault();
  }

  function dragEnd() {
    isDragging = false;
    container.style.transition = 'all 0.2s ease';
  }
}

window.addEventListener('scroll', () => {
  const scrollBtn = document.getElementById('scrollTopBtn');
  if (scrollBtn) {
    scrollBtn.style.display = window.scrollY > 400 ? 'block' : 'none';
  }
});

function showToast(message) {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.remove('show'), 2500);
}

function updateBookmarkBadge() {
  const badge = document.getElementById('bookmarkBadge');
  if (badge) badge.textContent = bookmarkedWords.length;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function playSound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'click') {
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      gain.gain.setValueAtTime(0.03, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.start(); osc.stop(ctx.currentTime + 0.04);
    } else if (type === 'correct') {
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.start(); osc.stop(ctx.currentTime + 0.3);
    } else if (type === 'wrong') {
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.setValueAtTime(150, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.start(); osc.stop(ctx.currentTime + 0.3);
    } else if (type === 'finished') {
      osc.frequency.setValueAtTime(330, ctx.currentTime);
      osc.frequency.setValueAtTime(220, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start(); osc.stop(ctx.currentTime + 0.6);
    }
  } catch (e) {}
}

function triggerConfetti() {
  for (let i = 0; i < 70; i++) {
    const conf = document.createElement('div');
    conf.className = 'confetti-piece';
    conf.style.left = Math.random() * 100 + 'vw';
    conf.style.backgroundColor = ['#16a34a', '#0066cc', '#f59e0b', '#dc2626', '#8b5cf6'][Math.floor(Math.random() * 5)];
    conf.style.animationDuration = (Math.random() * 2 + 1) + 's';
    document.body.appendChild(conf);
    setTimeout(() => conf.remove(), 3000);
  }
}

function checkDailyStreak() {
  const today = new Date().toDateString();
  let streakData = JSON.parse(localStorage.getItem('vocabStreak')) || { lastDate: '', count: 0 };
  if (streakData.lastDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    if (streakData.lastDate === yesterday) {
      streakData.count++;
    } else {
      streakData.count = 1;
    }
    streakData.lastDate = today;
    localStorage.setItem('vocabStreak', JSON.stringify(streakData));
  }
  return streakData.count;
}

function toggleMainHeader(hide) {
  const banner = document.getElementById('mainHeaderBanner');
  const controlsPanel = document.getElementById('controlsPanel');
  const loadMore = document.getElementById('loadMoreContainer');

  if (hide) {
    if (banner) banner.style.display = 'none';
    if (controlsPanel) controlsPanel.style.display = 'none';
    if (loadMore) loadMore.style.display = 'none';
  } else {
    if (banner) banner.style.display = '';
    if (controlsPanel) controlsPanel.style.display = '';
  }
}

function initApp() {
  const searchBox = document.getElementById('searchInput');
  const clearBtn = document.getElementById('clearSearchBtn');

  setupTabs();
  setupDarkMode();
  setupWordOfTheDay();
  setupCustomizers();

  if (typeof vocabularyData !== 'undefined') {
    renderDictionary(vocabularyData);
  }

  if (searchBox) {
    searchBox.addEventListener('input', () => {
      if (clearBtn) clearBtn.style.display = searchBox.value ? 'block' : 'none';
      filterAndSearch();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchBox.value = '';
      clearBtn.style.display = 'none';
      filterAndSearch();
      searchBox.focus();
    });
  }

  document.querySelectorAll('#filterContainer .filter-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      playSound('click');
      document.querySelectorAll('#filterContainer .filter-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      currentGrade = this.getAttribute('data-grade');
      filterAndSearch();
    });
  });

  document.querySelectorAll('.alpha-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      playSound('click');
      document.querySelectorAll('.alpha-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      currentLetter = this.getAttribute('data-letter');
      filterAndSearch();
    });
  });
}

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      playSound('click');
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTab = btn.getAttribute('data-tab');

      const controlsPanel = document.getElementById('controlsPanel');
      const loadMore = document.getElementById('loadMoreContainer');
      if (loadMore) loadMore.style.display = 'none';

      document.removeEventListener('keydown', handleFlashcardKeyboard);
      stopMatchTimer();
      stopSpeedGameTimer();
      toggleMainHeader(false);

      if (currentTab === 'dictionary') {
        if (controlsPanel) controlsPanel.style.display = 'block';
        filterAndSearch();
      } else if (currentTab === 'bookmarks') {
        if (controlsPanel) controlsPanel.style.display = 'none';
        renderBookmarks();
      } else if (currentTab === 'quiz') {
        toggleMainHeader(true);
        startMultipleChoiceQuiz();
      } else if (currentTab === 'writeExam') {
        toggleMainHeader(true);
        renderWritingExamSetup();
      } else if (currentTab === 'flashcards') {
        toggleMainHeader(true);
        startFlashcards();
      } else if (currentTab === 'progress') {
        toggleMainHeader(true);
        renderProgressDashboard();
      } else if (currentTab === 'random') {
        toggleMainHeader(true);
        renderRandomWord();
      } else if (currentTab === 'match') {
        toggleMainHeader(true);
        startMatchingGame();
      } else if (currentTab === 'speedgame') {
        toggleMainHeader(true);
        renderSpeedGameSetup();
      } else if (currentTab === 'ai') {
        toggleMainHeader(true);
        renderAiTutor();
      } else if (currentTab === 'custom') {
        toggleMainHeader(true);
        renderCustomWordForm();
      }
    });
  });
}

function focusSearch() {
  playSound('click');
  const dictTabBtn = document.querySelector('[data-tab="dictionary"]');
  if (dictTabBtn && !dictTabBtn.classList.contains('active')) {
    dictTabBtn.click();
  }
  setTimeout(() => {
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInput.focus();
    }
  }, 100);
}

function setupDarkMode() {
  const darkModeBtn = document.getElementById('darkModeToggle');
  const savedTheme = localStorage.getItem('darkMode');
  const isDark = savedTheme === null ? true : savedTheme === 'true';

  if (isDark) {
    document.body.classList.add('dark-mode');
    darkModeBtn.textContent = '☀️';
  } else {
    document.body.classList.remove('dark-mode');
    darkModeBtn.textContent = '🌙';
  }

  darkModeBtn.addEventListener('click', () => {
    playSound('click');
    document.body.classList.toggle('dark-mode');
    const darkModeActive = document.body.classList.contains('dark-mode');
    localStorage.setItem('darkMode', darkModeActive);
    darkModeBtn.textContent = darkModeActive ? '☀️' : '🌙';
  });
}

function setupCustomizers() {
  const fontSelect = document.getElementById('fontSwitcherSelect');
  const sizeSelect = document.getElementById('fontSizeSelect');
  if (!fontSelect || !sizeSelect) return;

  const savedFont = localStorage.getItem('preferredFont') || 'font-vazir';
  document.body.classList.remove('font-vazir', 'font-shabnam', 'font-sahel', 'font-bzar', 'font-mitra', 'font-nastaliq');
  document.body.classList.add(savedFont);
  fontSelect.value = savedFont;

  fontSelect.addEventListener('change', (e) => {
    playSound('click');
    document.body.classList.remove('font-vazir', 'font-shabnam', 'font-sahel', 'font-bzar', 'font-mitra', 'font-nastaliq');
    document.body.classList.add(e.target.value);
    localStorage.setItem('preferredFont', e.target.value);
    syncNavbarPadding();
  });

  const savedSize = localStorage.getItem('preferredSize') || '16';
  document.documentElement.style.setProperty('--base-font-size', savedSize + 'px');
  sizeSelect.value = savedSize;

  sizeSelect.addEventListener('change', (e) => {
    playSound('click');
    const newSize = e.target.value;
    document.documentElement.style.setProperty('--base-font-size', newSize + 'px');
    localStorage.setItem('preferredSize', newSize);
    syncNavbarPadding();
  });
}

function setupWordOfTheDay() {
  const wotdContainer = document.getElementById('wordOfTheDay');
  const heroTotal = document.getElementById('heroTotalWords');
  if (typeof vocabularyData === 'undefined' || vocabularyData.length === 0) return;

  if (heroTotal) heroTotal.textContent = `+${vocabularyData.length}`;

  const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
  const wotd = vocabularyData[dayOfYear % vocabularyData.length];
  const streakCount = checkDailyStreak();

  wotdContainer.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
      <span style="font-size: 0.85rem; color: #38bdf8;">🌟 واژه برگزیده امروز</span>
      <span style="display: inline-flex; align-items: center; gap: 5px; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); padding: 3px 10px; border-radius: 999px; font-size: 0.8rem;">
        <img src="Streak.png" alt="" class="wotd-icon" onerror="this.outerHTML='<span>🔥</span>'"> زنجیره: ${streakCount} روز
      </span>
    </div>
    <div style="font-size: 1.5rem; font-weight: 800; color: var(--heading-color); margin-top: 4px;">
      ${escapeHtml(wotd.word)} <span style="font-size: 0.8rem; font-weight: 600; color: #38bdf8;">(صنف ${wotd.grade})</span>
    </div>
    <div style="color: var(--text-muted); font-size: 0.95rem;">
      معنی: <strong style="color: var(--text-color);">${escapeHtml(wotd.meaning)}</strong>
    </div>
  `;
}

function toggleBookmark(wordText) {
  playSound('click');
  const wordItem = vocabularyData.find(w => w.word === wordText) || bookmarkedWords.find(w => w.word === wordText);
  if (!wordItem) return;

  const index = bookmarkedWords.findIndex(item => item.word === wordText);
  if (index > -1) {
    bookmarkedWords.splice(index, 1);
    showToast(`«${wordText}» از لغات دلخواه حذف شد`);
  } else {
    bookmarkedWords.push(wordItem);
    showToast(`«${wordText}» به لغات دلخواه اضافه شد ❤️`);
  }
  localStorage.setItem('bookmarks', JSON.stringify(bookmarkedWords));
  updateBookmarkBadge();

  if (currentTab === 'dictionary') filterAndSearch();
  else if (currentTab === 'bookmarks') renderBookmarks();
}

function copyWordToClipboard(wordText, meaningText) {
  playSound('click');
  const textToCopy = `${wordText}: ${meaningText}`;
  navigator.clipboard?.writeText(textToCopy).then(() => {
    showToast(`کپی شد: «${wordText}» 📋`);
  }).catch(() => {
    showToast('امکان کپی وجود ندارد');
  });
}

function renderBookmarks() {
  const listContainer = document.getElementById('wordList');
  listContainer.innerHTML = '';
  setStatsBar('Heart.png', '❤️', `تعداد واژه‌های لغات دلخواه: ${bookmarkedWords.length}`);

  if (bookmarkedWords.length === 0) {
    listContainer.innerHTML = '<div class="no-results">هیچ واژه‌ای در لغات دلخواه ذخیره نشده است. روی قلب کنار واژه‌ها کلیک کنید!</div>';
    return;
  }

  bookmarkedWords.forEach(item => {
    appendCard(item, listContainer, true, '');
  });
}

function highlightText(text, searchTerm) {
  const safeText = escapeHtml(text);
  if (!searchTerm) return safeText;
  const regex = new RegExp(`(${escapeRegex(escapeHtml(searchTerm))})`, 'gi');
  return safeText.replace(regex, '<mark>$1</mark>');
}

function renderDictionary(words, searchTerm = '') {
  const listContainer = document.getElementById('wordList');
  const loadMoreContainer = document.getElementById('loadMoreContainer');

  listContainer.innerHTML = '';
  currentFilteredList = words;
  currentDisplayedCount = 0;
  currentSearchTerm = searchTerm;

  setStatsBar('Book.png', '📚', `تعداد واژه‌های یافته‌شده: ${words.length}`);

  if (words.length === 0) {
    listContainer.innerHTML = '<div class="no-results">هیچ لغتی یافت نشد.</div>';
    if (loadMoreContainer) loadMoreContainer.style.display = 'none';
    return;
  }

  loadMoreWords();
}

function loadMoreWords() {
  const listContainer = document.getElementById('wordList');
  const loadMoreContainer = document.getElementById('loadMoreContainer');
  const nextBatch = currentFilteredList.slice(currentDisplayedCount, currentDisplayedCount + WORDS_PER_PAGE);

  nextBatch.forEach(item => {
    const isBookmarked = bookmarkedWords.some(b => b.word === item.word);
    appendCard(item, listContainer, isBookmarked, currentSearchTerm);
  });

  currentDisplayedCount += nextBatch.length;

  if (loadMoreContainer) {
    loadMoreContainer.style.display = currentDisplayedCount < currentFilteredList.length ? 'block' : 'none';
  }
}

function appendCard(item, container, isBookmarked, searchTerm) {
  const card = document.createElement('div');
  card.className = 'word-card';

  const heartIcon = isBookmarked ? '❤️' : '🤍';
  const pos = item.pos || 'اسم/صفت';
  const example = item.example || `مثال ادبی: ${item.word} در متن درس به کار رفته است.`;

  const highlightedWord = highlightText(item.word, searchTerm);
  const highlightedMeaning = highlightText(item.meaning, searchTerm);

  card.innerHTML = `
    <div class="word-info">
      <div class="word-meta">
        <span class="pos-badge">${escapeHtml(pos)}</span>
        <span class="grade-badge">صنف ${escapeHtml(item.grade)}</span>
      </div>
      <h3>${highlightedWord}</h3>
      <p>${highlightedMeaning}</p>
      <span class="example-sentence">${escapeHtml(example)}</span>
    </div>
    <div class="card-actions">
      <button class="action-icon bookmark-btn ${isBookmarked ? 'bookmarked' : ''}" title="نشان کردن">${heartIcon}</button>
      <button class="action-icon copy-btn" title="کپی واژه و معنی">📋</button>
    </div>
  `;

  card.querySelector('.bookmark-btn').addEventListener('click', () => toggleBookmark(item.word));
  card.querySelector('.copy-btn').addEventListener('click', () => copyWordToClipboard(item.word, item.meaning));

  container.appendChild(card);
}

function filterAndSearch() {
  const searchTerm = document.getElementById('searchInput').value.trim().toLowerCase();

  const filtered = vocabularyData.filter(item => {
    const matchesGrade = (currentGrade === 'all' || String(item.grade) === String(currentGrade));
    const matchesLetter = (currentLetter === 'all' || item.word.startsWith(currentLetter));
    const matchesSearch = item.word.toLowerCase().includes(searchTerm) ||
                          item.meaning.toLowerCase().includes(searchTerm);
    return matchesGrade && matchesLetter && matchesSearch;
  });

  renderDictionary(filtered, searchTerm);
}

function returnToMainWeb() {
  playSound('click');
  toggleMainHeader(false);
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-tab="dictionary"]').classList.add('active');
  currentTab = 'dictionary';

  const controlsPanel = document.getElementById('controlsPanel');
  if (controlsPanel) controlsPanel.style.display = 'block';
  filterAndSearch();
}

// ==========================================
// WRITING EXAM SECTION (Matching-Style + Landscape)
// ==========================================
function setWriteGrade(grade, btn) {
  playSound('click');
  document.querySelectorAll('#writeGradePills .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  writeConfig.grade = grade;
}

function renderWritingExamSetup() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Writing Exam.png', '✍️', 'تنظیمات امتحان نوشتاری');
  writeConfig.grade = 'all';

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Writing Exam.png', '✍️', 'امتحان نوشتاری صنف‌بندی‌شده', 'صنف مورد نظر خود را انتخاب کنید تا امتحان نوشتاری شروع شود:')}
      ${buildGradePillsHtml('writeGradePills', 'all', 'setWriteGrade')}
      <button class="match-start-btn" onclick="startWritingExam()">شروع امتحان 🚀</button>
      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;
}

function startWritingExam() {
  playSound('click');
  let pool = vocabularyData;
  if (writeConfig.grade !== 'all') {
    pool = vocabularyData.filter(item => String(item.grade) === String(writeConfig.grade));
  }

  if (pool.length < 5) {
    alert('واژگان کافی برای این صنف موجود نیست.');
    return;
  }

  const shuffled = [...pool].sort(() => 0.5 - Math.random());
  writeQuestions = shuffled.slice(0, 10);
  currentWriteIdx = 0;
  writeScore = 0;

  renderWritingQuestion();
}

function renderWritingQuestion() {
  const listContainer = document.getElementById('wordList');

  if (currentWriteIdx >= writeQuestions.length) {
    const percentage = Math.round((writeScore / writeQuestions.length) * 100);
    if (percentage >= 80) triggerConfetti();

    listContainer.innerHTML = `
      <div class="quiz-box">
        ${buildSectionHeader('Writing Exam.png', '🏆', 'کارنامه امتحان نوشتاری', 'نتیجه نهایی آزمون تشریحی شما')}
        <p style="font-size: 1.4rem; margin: 18px 0;">نمره شما: <strong style="color: var(--accent);">${writeScore} از ${writeQuestions.length}</strong> (${percentage}%)</p>
        <button class="match-start-btn" onclick="renderWritingExamSetup()">تکرار امتحان 🔄</button>
        <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
      </div>
    `;
    return;
  }

  const q = writeQuestions[currentWriteIdx];

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Writing Exam.png', '✍️', 'امتحان نوشتاری (تشریحی)', `سوال ${currentWriteIdx + 1} از ${writeQuestions.length}`)}
      <div class="quiz-question">معنی کلمه «<span style="color: var(--accent);">${escapeHtml(q.word)}</span>» (صنف ${q.grade}) را بنویسید:</div>
      
      <form id="writtenAnswerForm" style="margin-top: 15px;">
        <input type="text" id="userWrittenInput" class="search-box" required autocomplete="off" placeholder="معنی دقیق واژه را اینجا تایپ کنید..." style="margin-bottom: 16px; text-align: center; font-size: 1.1rem;">
        <button type="submit" class="match-start-btn">تایید پاسخ ✅</button>
      </form>
      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;

  document.getElementById('writtenAnswerForm').addEventListener('submit', (e) => {
    submitWrittenAnswer(e, q.meaning);
  });
  document.getElementById('userWrittenInput').focus();
}

function submitWrittenAnswer(e, correctMeaning) {
  e.preventDefault();
  const userVal = document.getElementById('userWrittenInput').value.trim().toLowerCase();
  const isCorrect = correctMeaning.toLowerCase().includes(userVal) && userVal.length > 1;

  if (isCorrect) {
    playSound('correct');
    writeScore++;
    showToast('پاسخ شما صحیح است! آفرین 🌟');
  } else {
    playSound('wrong');
    alert(`پاسخ نادرست. معنی صحیح: ${correctMeaning}`);
  }

  currentWriteIdx++;
  renderWritingQuestion();
}

// ==========================================
// CUSTOM WORD CREATOR & MANAGER (Matching-Style + Landscape)
// ==========================================
function setCustomGrade(grade, btn) {
  playSound('click');
  document.querySelectorAll('#customGradePills .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const hiddenInput = document.getElementById('customGradeInput');
  if (hiddenInput) hiddenInput.value = grade;
}

function renderCustomWordForm() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Add.png', '➕', 'مدیریت واژه‌های شخصی');

  const savedCustomListHtml = customWords.length > 0
    ? `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px;">` +
      customWords.map((cw, idx) => `
        <div style="display:flex; justify-content:space-between; align-items:center; background:var(--btn-bg); padding:12px 16px; border-radius:12px; border: 1px solid var(--card-border); text-align:right;">
          <div>
            <strong>${escapeHtml(cw.word)}</strong> <span style="font-size:0.8rem; color:#38bdf8;">(صنف ${cw.grade})</span>
            <div style="font-size:0.85rem; color:var(--text-muted);">${escapeHtml(cw.meaning)}</div>
          </div>
          <button type="button" onclick="deleteCustomWord(${idx})" style="background:var(--danger); color:#fff; border:none; padding:6px 12px; border-radius:8px; cursor:pointer; font-family:inherit; font-weight:bold;">حذف 🗑️</button>
        </div>
      `).join('') + `</div>`
    : '<p style="color:var(--text-muted); font-size:0.95rem;">هنوز واژه شخصی ثبت نکرده‌اید.</p>';

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Add.png', '➕', 'ثبت واژه جدید در لغت‌نامه', 'صنف مورد نظر را انتخاب کرده و واژه دلخواه خود را به مجموعه اضافه کنید:')}
      
      <form id="customWordForm" onsubmit="saveCustomWord(event)">
        <input type="hidden" id="customGradeInput" value="7">
        <div style="margin-bottom: 20px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;" id="customGradePills">
          <button type="button" class="filter-btn active" onclick="setCustomGrade('7', this)">صنف ۷</button>
          <button type="button" class="filter-btn" onclick="setCustomGrade('8', this)">صنف ۸</button>
          <button type="button" class="filter-btn" onclick="setCustomGrade('9', this)">صنف ۹</button>
          <button type="button" class="filter-btn" onclick="setCustomGrade('10', this)">صنف ۱۰</button>
          <button type="button" class="filter-btn" onclick="setCustomGrade('11', this)">صنف ۱۱</button>
          <button type="button" class="filter-btn" onclick="setCustomGrade('12', this)">صنف ۱۲</button>
        </div>

        <div class="landscape-settings-grid">
          <div class="landscape-setting-card">
            <label style="font-weight: bold; display: block; margin-bottom: 8px; color: var(--accent);">واژه جدید:</label>
            <input type="text" id="customWordInput" class="search-box" required placeholder="مثلاً: دلیر" style="margin-bottom: 0;">
          </div>
          <div class="landscape-setting-card">
            <label style="font-weight: bold; display: block; margin-bottom: 8px; color: var(--accent);">معنی واژه:</label>
            <input type="text" id="customMeaningInput" class="search-box" required placeholder="مثلاً: شجاع" style="margin-bottom: 0;">
          </div>
          <div class="landscape-setting-card">
            <label style="font-weight: bold; display: block; margin-bottom: 8px; color: var(--accent);">مثال کاربردی (اختیاری):</label>
            <input type="text" id="customExampleInput" class="search-box" placeholder="مثال کاربرد در جمله..." style="margin-bottom: 0;">
          </div>
        </div>

        <button type="submit" class="match-start-btn">ذخیره واژه 💾</button>
        <button type="button" class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
      </form>

      <div style="margin-top: 28px; border-top: 1px solid var(--card-border); padding-top: 20px;">
        <h3 style="font-size:1.15rem; margin-bottom:14px; color:var(--heading-color);">واژه‌های ثبت‌شده شما (${customWords.length})</h3>
        ${savedCustomListHtml}
      </div>
    </div>
  `;
}

function saveCustomWord(e) {
  e.preventDefault();
  playSound('correct');
  const newWord = {
    word: document.getElementById('customWordInput').value.trim(),
    meaning: document.getElementById('customMeaningInput').value.trim(),
    grade: document.getElementById('customGradeInput').value,
    pos: 'شخصی',
    example: document.getElementById('customExampleInput').value.trim() || 'ثبت شده توسط کاربر'
  };

  customWords.unshift(newWord);
  localStorage.setItem('customVocab', JSON.stringify(customWords));
  vocabularyData.unshift(newWord);

  const heroTotal = document.getElementById('heroTotalWords');
  if (heroTotal) heroTotal.textContent = `+${vocabularyData.length}`;

  triggerConfetti();
  showToast('واژه جدید با موفقیت افزوده شد! 🎉');
  renderCustomWordForm();
}

function deleteCustomWord(index) {
  playSound('click');
  const removed = customWords.splice(index, 1)[0];
  localStorage.setItem('customVocab', JSON.stringify(customWords));
  if (removed) {
    const vIdx = vocabularyData.findIndex(w => w.word === removed.word && w.pos === 'شخصی');
    if (vIdx > -1) vocabularyData.splice(vIdx, 1);
  }
  showToast('واژه شخصی حذف شد');
  renderCustomWordForm();
}

// ==========================================
// MATCHING GAME SECTION (Reference Design)
// ==========================================
let firstSelectedMatch = null;
let matchPairsCount = 0;
let matchTimer = null;
let matchSecondsLeft = 45;
let matchSelectedGrade = 'all';
let matchChances = 2;
let matchMistakesCount = 0;

function startMatchingGame() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Game.png', '🎮', 'بازی مقایسوی واژگان (دوستونی)');
  matchSelectedGrade = 'all';

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Game.png', '🎮', 'بازی مقایسوی صنف‌بندی‌شده', 'صنف مورد نظر خود را انتخاب کنید تا بازی شروع شود:')}
      ${buildGradePillsHtml('matchGradePills', 'all', 'setMatchGrade')}
      <button class="match-start-btn" onclick="initMatchGameSession()">شروع بازی 🚀</button>
      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;
}

function setMatchGrade(grade, btn) {
  playSound('click');
  document.querySelectorAll('#matchGradePills .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  matchSelectedGrade = grade;
}

function initMatchGameSession() {
  playSound('click');
  let pool = vocabularyData;
  if (matchSelectedGrade !== 'all') {
    pool = vocabularyData.filter(item => String(item.grade) === String(matchSelectedGrade));
  }

  if (pool.length < 4) {
    alert('واژگان کافی برای این صنف موجود نیست.');
    return;
  }

  const shuffled = [...pool].sort(() => 0.5 - Math.random()).slice(0, 4);
  matchPairsCount = shuffled.length;
  firstSelectedMatch = null;
  matchSecondsLeft = 45;
  matchChances = 2;
  matchMistakesCount = 0;

  let wordsColumn = [];
  let meaningsColumn = [];
  shuffled.forEach((item, idx) => {
    wordsColumn.push({ text: item.word, id: String(idx), type: 'word' });
    meaningsColumn.push({ text: item.meaning, id: String(idx), type: 'meaning' });
  });

  wordsColumn.sort(() => 0.5 - Math.random());
  meaningsColumn.sort(() => 0.5 - Math.random());

  const listContainer = document.getElementById('wordList');
  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Game.png', '🎮', 'بازی مقایسوی واژگان', 'یک واژه از ستون راست و معنی آن را از ستون چپ انتخاب کنید')}
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; background: rgba(15,23,42,0.55); padding: 10px 18px; border-radius: 12px; border: 1px solid var(--card-border);">
        <span id="matchChancesDisplay" style="font-weight: bold; color: var(--danger);">❤️❤️ جان (۲ فرصت)</span>
        <span id="matchMistakeDisplay" style="font-weight: bold; color: var(--danger);">خطاها: 0</span>
        <span id="matchTimerDisplay" style="font-weight: bold; color: var(--accent); font-size: 1.05rem;">⏱️ 45 ثانیه</span>
      </div>

      <div class="game-layout-with-timer">
        <div class="vertical-timer-container" title="تایمر بازی">
          <div id="verticalTimerFill" class="vertical-timer-fill" style="height: 100%;"></div>
        </div>

        <div style="flex-grow: 1;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 18px;">
            <div style="display: flex; flex-direction: column; gap: 12px;" id="colWords">
              <div style="font-weight: bold; color: var(--accent);">ستون واژگان</div>
              ${wordsColumn.map(w => `<div class="match-card" data-id="${w.id}" data-type="${w.type}" onclick="handleMatchClick(this)">${escapeHtml(w.text)}</div>`).join('')}
            </div>
            <div style="display: flex; flex-direction: column; gap: 12px;" id="colMeanings">
              <div style="font-weight: bold; color: var(--accent);">ستون معانی</div>
              ${meaningsColumn.map(m => `<div class="match-card" data-id="${m.id}" data-type="${m.type}" onclick="handleMatchClick(this)">${escapeHtml(m.text)}</div>`).join('')}
            </div>
          </div>
        </div>
      </div>
      
      <div style="margin-top: 22px;">
        <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
      </div>
    </div>
  `;

  stopMatchTimer();
  matchTimer = setInterval(() => {
    matchSecondsLeft--;
    const display = document.getElementById('matchTimerDisplay');
    const vFill = document.getElementById('verticalTimerFill');
    if (display) display.textContent = `⏱️ ${matchSecondsLeft} ثانیه`;
    if (vFill) vFill.style.height = `${(matchSecondsLeft / 45) * 100}%`;

    if (matchSecondsLeft <= 0) {
      stopMatchTimer();
      playSound('wrong');
      alert('زمان شما به پایان رسید! دوباره تلاش کنید.');
      initMatchGameSession();
    }
  }, 1000);
}

function stopMatchTimer() {
  if (matchTimer) {
    clearInterval(matchTimer);
    matchTimer = null;
  }
}

function handleMatchClick(cardElement) {
  playSound('click');
  if (cardElement.classList.contains('matched') || cardElement.classList.contains('selected')) return;

  if (!firstSelectedMatch) {
    firstSelectedMatch = cardElement;
    cardElement.classList.add('selected');
  } else {
    const firstId = firstSelectedMatch.getAttribute('data-id');
    const firstType = firstSelectedMatch.getAttribute('data-type');
    const secondId = cardElement.getAttribute('data-id');
    const secondType = cardElement.getAttribute('data-type');

    if (firstType !== secondType && firstId === secondId) {
      playSound('correct');
      firstSelectedMatch.classList.remove('selected');
      firstSelectedMatch.classList.add('matched');
      cardElement.classList.add('matched');
      firstSelectedMatch = null;
      matchPairsCount--;

      if (matchPairsCount === 0) {
        stopMatchTimer();
        triggerConfetti();
        setTimeout(() => {
          alert(`تبریک! شما برنده شدید با ${matchSecondsLeft} ثانیه زمان اضافه! 🌟`);
          initMatchGameSession();
        }, 400);
      }
    } else {
      playSound('wrong');
      matchMistakesCount++;
      matchChances--;

      const cDisp = document.getElementById('matchChancesDisplay');
      const mDisp = document.getElementById('matchMistakeDisplay');
      if (cDisp) cDisp.textContent = matchChances === 1 ? '❤️ جان (۱ فرصت)' : '❌ بدون جان';
      if (mDisp) mDisp.textContent = `خطاها: ${matchMistakesCount}`;

      firstSelectedMatch.classList.remove('selected');
      firstSelectedMatch.classList.add('wrong');
      cardElement.classList.add('wrong');
      const prevSelected = firstSelectedMatch;

      setTimeout(() => {
        prevSelected.classList.remove('wrong');
        cardElement.classList.remove('wrong');
        firstSelectedMatch = null;

        if (matchChances <= 0) {
          stopMatchTimer();
          alert(`شما ۲ اشتباه مرتکب شدید و بازی تمام شد!`);
          initMatchGameSession();
        }
      }, 600);
    }
  }
}

// ==========================================
// SPEED EXAM / GAME SECTION (Matching-Style + Landscape)
// ==========================================
function setSpeedGrade(grade, btn) {
  playSound('click');
  document.querySelectorAll('#speedGradePills .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  speedConfig.grade = grade;
}

function renderSpeedGameSetup() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Speed.png', '⚡', 'تنظیمات مسابقه سرعت');
  speedConfig.grade = 'all';

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Speed.png', '⚡', 'مسابقه سرعت صنف‌بندی‌شده', 'صنف مورد نظر خود را انتخاب کنید تا مسابقه سرعت شروع شود:')}
      ${buildGradePillsHtml('speedGradePills', 'all', 'setSpeedGrade')}
      <button class="match-start-btn" onclick="startSpeedGame()">شروع مسابقه 🚀</button>
      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;
}

function startSpeedGame() {
  playSound('click');
  let pool = vocabularyData;
  if (speedConfig.grade !== 'all') {
    pool = vocabularyData.filter(item => String(item.grade) === String(speedConfig.grade));
  }

  if (pool.length < 4) {
    alert('واژگان کافی برای این صنف موجود نیست.');
    return;
  }

  speedGameScore = 0;
  nextSpeedQuestion(pool);
}

function nextSpeedQuestion(pool) {
  speedGameWord = pool[Math.floor(Math.random() * pool.length)];
  speedGameSeconds = 20;

  const listContainer = document.getElementById('wordList');
  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Speed.png', '⚡', 'مسابقه سرعت واژگان', `معنی صحیح واژه (صنف ${speedGameWord.grade}) را قبل از اتمام زمان انتخاب کنید`)}
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; background: rgba(15,23,42,0.55); padding: 10px 18px; border-radius: 12px; border: 1px solid var(--card-border);">
        <span>امتیاز شما: <strong style="color: var(--accent); font-size: 1.15rem;">${speedGameScore}</strong></span>
        <span id="speedTimerText" style="color: var(--danger); font-weight: bold; font-size: 1.05rem;">⏳ 20 ثانیه</span>
      </div>
      
      <div class="game-layout-with-timer" style="align-items: center;">
        <div class="vertical-timer-container" style="height: 200px;" title="تایمر سرعت">
          <div id="verticalSpeedFill" class="vertical-timer-fill" style="height: 100%;"></div>
        </div>

        <div style="flex-grow: 1;">
          <div class="quiz-question" style="font-size: 2.1rem; color: var(--accent);">${escapeHtml(speedGameWord.word)}</div>
          <div class="quiz-options" id="speedOptions"></div>
        </div>
      </div>
      
      <div style="margin-top: 22px;">
        <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
      </div>
    </div>
  `;

  const wrongOptions = pool.filter(item => item.meaning !== speedGameWord.meaning).sort(() => 0.5 - Math.random()).slice(0, 3).map(i => i.meaning);
  const options = [...wrongOptions, speedGameWord.meaning].sort(() => 0.5 - Math.random());

  const optContainer = document.getElementById('speedOptions');
  optContainer.innerHTML = options.map(opt => `<button type="button" class="quiz-option-btn speed-option-btn">${escapeHtml(opt)}</button>`).join('');

  const optButtons = optContainer.querySelectorAll('.speed-option-btn');
  optButtons.forEach(btn => {
    btn.addEventListener('click', function () {
      if (!speedGameWord) return;
      const selected = this.textContent.trim();
      const correct = speedGameWord.meaning.trim();

      stopSpeedGameTimer();
      optButtons.forEach(b => b.style.pointerEvents = 'none');

      if (selected === correct) {
        playSound('correct');
        speedGameScore += 10;
        this.classList.add('correct');
        setTimeout(() => nextSpeedQuestion(pool), 600);
      } else {
        playSound('wrong');
        this.classList.add('wrong');
        optButtons.forEach(b => { if (b.textContent.trim() === correct) b.classList.add('correct'); });
        setTimeout(() => {
          alert(`پاسخ اشتباه! امتیاز نهایی شما: ${speedGameScore}`);
          renderSpeedGameSetup();
        }, 900);
      }
    });
  });

  stopSpeedGameTimer();
  speedGameTimer = setInterval(() => {
    speedGameSeconds--;
    const tEl = document.getElementById('speedTimerText');
    const fillEl = document.getElementById('verticalSpeedFill');

    if (tEl) tEl.textContent = `⏳ ${speedGameSeconds} ثانیه`;
    if (fillEl) fillEl.style.height = `${(speedGameSeconds / 20) * 100}%`;

    if (speedGameSeconds <= 0) {
      stopSpeedGameTimer();
      playSound('finished');
      alert(`زمان تمام شد! امتیاز نهایی شما: ${speedGameScore}`);
      renderSpeedGameSetup();
    }
  }, 1000);
}

function stopSpeedGameTimer() {
  if (speedGameTimer) {
    clearInterval(speedGameTimer);
    speedGameTimer = null;
  }
}

// ==========================================
// DARI-SUBJECT RESTRICTED AI TUTOR (Matching-Style + Landscape)
// ==========================================
function renderAiTutor() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('AI.png', '🤖', 'مشاور هوشمند زبان و ادبیات دری');

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('AI.png', '🤖', 'مشاور هوشمند زبان و ادبیات دری', 'سوالات ادبی، دستور زبان، معانی واژگان و شعر خود را از هوش مصنوعی بپرسید:')}
      <div class="ai-chat-box">
        <div class="ai-messages" id="aiMessages">
          <div class="ai-msg bot">سلام! من مشاور هوش مصنوعی صنف‌های ۷ الی ۱۲ لیسه افغان ترک هستم. لطفاً سوالات مربوط به <strong>زبان و ادبیات دری</strong> (واژگان، دستور زبان، شعر، شعرا و متون ادبی) را بپرسید تا راهنمایی‌تان کنم.</div>
        </div>
        <div class="ai-input-area">
          <input type="text" id="aiUserInput" class="search-box" style="margin-bottom: 0;" placeholder="سوال خود را درباره ادبیات دری بپرسید...">
          <button class="icon-btn" onclick="sendAiMessage()" style="background: var(--primary-gradient); color: white; font-weight: bold; padding: 0 24px; border: none;">ارسال 📤</button>
        </div>
      </div>
      <div style="margin-top: 16px;">
        <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
      </div>
    </div>
  `;

  const inputEl = document.getElementById('aiUserInput');
  if (inputEl) {
    inputEl.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') sendAiMessage();
    });
  }
}

async function sendAiMessage() {
  const input = document.getElementById('aiUserInput');
  const msgContainer = document.getElementById('aiMessages');
  const userText = input.value.trim();
  if (!userText) return;

  playSound('click');
  msgContainer.innerHTML += `<div class="ai-msg user">${escapeHtml(userText)}</div>`;
  input.value = '';
  msgContainer.scrollTop = msgContainer.scrollHeight;

  const lower = userText.toLowerCase();
  const allowedKeywords = ['دری', 'ادبیات', 'شعر', 'کلمه', 'لغت', 'معنی', 'گرامر', 'دستور', 'شاعر', 'صنف', 'بیت', 'مصرع', 'قافیه', 'قصیده', 'غزل', 'متن', 'فرهنگ', 'مولانا', 'حافظ', 'فردوسی', 'بیدل', 'نثر', 'نظم', 'سعدی', 'جامی', 'رودکی'];
  const isDariRelated = allowedKeywords.some(kw => lower.includes(kw));

  if (!isDariRelated && userText.length > 5) {
    msgContainer.innerHTML += `<div class="ai-msg bot">من فقط مشاور اختصاصی <strong>زبان و ادبیات دری</strong> هستم و به سوالات متفرقه پاسخ نمی‌دهم. لطفاً سوالی مرتبط با دروس دری مطرح کنید!</div>`;
    msgContainer.scrollTop = msgContainer.scrollHeight;
    playSound('wrong');
    return;
  }

  const loadingId = 'ai-loading-' + Date.now();
  msgContainer.innerHTML += `<div class="ai-msg bot" id="${loadingId}">در حال تحلیل ادبی... ✍️</div>`;
  msgContainer.scrollTop = msgContainer.scrollHeight;

  try {
    const prompt = encodeURIComponent(`شما یک مشاور سخت‌گیر و متخصص زبان و ادبیات دری برای مکاتب افغان ترک هستید. به زبان دری روان و دقیق پاسخ دهید: ${userText}`);
    const response = await fetch(`https://text.pollinations.ai/${prompt}`);
    const botReply = await response.text();

    const loadingEl = document.getElementById(loadingId);
    if (loadingEl) loadingEl.remove();

    msgContainer.innerHTML += `<div class="ai-msg bot">${escapeHtml(botReply).replace(/\n/g, '<br>')}</div>`;
    playSound('correct');
    msgContainer.scrollTop = msgContainer.scrollHeight;
  } catch (err) {
    const loadingEl = document.getElementById(loadingId);
    if (loadingEl) loadingEl.remove();

    msgContainer.innerHTML += `<div class="ai-msg bot">خطا در اتصال به هوش مصنوعی. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.</div>`;
    msgContainer.scrollTop = msgContainer.scrollHeight;
  }
}

// ==========================================
// MULTIPLE CHOICE SECTION (4-ANSWER - Matching-Style + Landscape)
// ==========================================
function setQuizGrade(grade, btn) {
  playSound('click');
  document.querySelectorAll('#quizGradePills .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  quizConfig.grade = grade;
}

function startMultipleChoiceQuiz() { renderQuizSetup(); }
function renderQuizSetup() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Exam.png', '📝', 'تنظیمات سوالات چهار جوابه');
  quizConfig.grade = 'all';

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Exam.png', '📝', 'آزمون چهار جوابه صنف‌بندی‌شده', 'صنف، سطح دشواری و تعداد سوالات را انتخاب کنید تا آزمون شروع شود:')}
      ${buildGradePillsHtml('quizGradePills', 'all', 'setQuizGrade')}

      <div class="landscape-settings-grid">
        <div class="landscape-setting-card">
          <label style="display: block; font-weight: bold; margin-bottom: 8px; color: var(--accent);">سطح دشواری آزمون:</label>
          <select id="quizDifficulty" class="search-box" style="margin-bottom: 0;">
            <option value="easy">آسان (۴ گزینه ساده)</option>
            <option value="medium" selected>متوسط (ترکیبی)</option>
            <option value="hard">سخت (سوالات صحیح/غلط)</option>
          </select>
        </div>
        <div class="landscape-setting-card">
          <label style="display: block; font-weight: bold; margin-bottom: 8px; color: var(--accent);">تعداد سوالات:</label>
          <select id="quizCount" class="search-box" style="margin-bottom: 0;">
            <option value="5">۵ سوال</option>
            <option value="10" selected>۱۰ سوال</option>
            <option value="15">۱۵ سوال</option>
          </select>
        </div>
      </div>

      <button class="match-start-btn" onclick="initAdvancedQuiz()">شروع آزمون 🚀</button>
      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;
}

function initAdvancedQuiz() {
  playSound('click');
  quizConfig.difficulty = document.getElementById('quizDifficulty').value;
  quizConfig.questionCount = parseInt(document.getElementById('quizCount').value);

  let pool = vocabularyData;
  if (quizConfig.grade !== 'all') {
    pool = vocabularyData.filter(item => String(item.grade) === String(quizConfig.grade));
  }

  if (pool.length < 4) {
    alert('تعداد واژگان این صنف کافی نیست.');
    return;
  }

  const shuffled = [...pool].sort(() => 0.5 - Math.random());
  quizQuestions = shuffled.slice(0, Math.min(quizConfig.questionCount, shuffled.length));
  currentQuizIdx = 0;
  quizScore = 0;
  userAnswersLog = [];

  renderAdvancedQuizQuestion();
}

function renderAdvancedQuizQuestion() {
  setStatsBar('Exam.png', '📝', `سوالات چهار جوابه (سوال ${currentQuizIdx + 1} از ${quizQuestions.length})`);

  if (currentQuizIdx >= quizQuestions.length) {
    renderQuizResults();
    return;
  }

  const q = quizQuestions[currentQuizIdx];
  let isTrueFalse = quizConfig.difficulty === 'hard' && Math.random() > 0.5;
  if (isTrueFalse) renderTrueFalseQuestion(q);
  else renderMultipleChoiceQuestion(q);
}

function renderMultipleChoiceQuestion(q) {
  const listContainer = document.getElementById('wordList');
  const wrongOptions = vocabularyData.filter(item => item.meaning !== q.meaning).sort(() => 0.5 - Math.random()).slice(0, 3).map(item => item.meaning);
  const options = [...wrongOptions, q.meaning].sort(() => 0.5 - Math.random());

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Exam.png', '📝', 'آزمون چهار جوابه', `سوال ${currentQuizIdx + 1} از ${quizQuestions.length}`)}
      <div class="quiz-question">معنی صحیح واژه «<span style="color: var(--accent);">${escapeHtml(q.word)}</span>» چیست؟</div>
      <div class="quiz-options" id="mcOptionsContainer"></div>
      <div style="margin-top: 22px;">
        <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
      </div>
    </div>
  `;

  const container = document.getElementById('mcOptionsContainer');
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'quiz-option-btn';
    btn.textContent = opt;
    btn.addEventListener('click', () => checkAdvancedAnswer(btn, opt, q.meaning, q.word));
    container.appendChild(btn);
  });
}

function renderTrueFalseQuestion(q) {
  const listContainer = document.getElementById('wordList');
  const isCorrectPair = Math.random() > 0.5;

  let wrongCandidates = vocabularyData.filter(item => item.meaning !== q.meaning);
  let randomWrongItem = wrongCandidates[Math.floor(Math.random() * wrongCandidates.length)];
  let displayedMeaning = isCorrectPair ? q.meaning : (randomWrongItem ? randomWrongItem.meaning : 'تعریف نامشخص');

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('Exam.png', '📝', 'آزمون صحیح / غلط', `سوال ${currentQuizIdx + 1} از ${quizQuestions.length}`)}
      <div class="quiz-question">آیا معنی واژه «<span style="color: var(--accent);">${escapeHtml(q.word)}</span>» برابر با «<strong>${escapeHtml(displayedMeaning)}</strong>» است؟</div>
      <div class="quiz-options">
        <button id="tfTrueBtn" class="quiz-option-btn" style="text-align: center; background: var(--success); color: white; font-weight: bold;">صحیح ✅</button>
        <button id="tfFalseBtn" class="quiz-option-btn" style="text-align: center; background: var(--danger); color: white; font-weight: bold;">غلط ❌</button>
      </div>
      <div style="margin-top: 22px;">
        <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
      </div>
    </div>
  `;

  document.getElementById('tfTrueBtn').addEventListener('click', function () {
    checkTrueFalseAnswer(this, isCorrectPair, true, q.word, q.meaning);
  });
  document.getElementById('tfFalseBtn').addEventListener('click', function () {
    checkTrueFalseAnswer(this, isCorrectPair, false, q.word, q.meaning);
  });
}

function checkAdvancedAnswer(btn, selected, correct, word) {
  const buttons = document.querySelectorAll('.quiz-option-btn');
  buttons.forEach(b => b.style.pointerEvents = 'none');

  const isCorrect = (selected.trim() === correct.trim());
  if (isCorrect) {
    playSound('correct');
    quizScore++;
    btn.classList.add('correct');
  } else {
    playSound('wrong');
    btn.classList.add('wrong');
    buttons.forEach(b => { if (b.textContent.trim() === correct.trim()) b.classList.add('correct'); });
  }

  userAnswersLog.push({ word, selected, correct, isCorrect });
  setTimeout(() => { currentQuizIdx++; renderAdvancedQuizQuestion(); }, 1200);
}

function checkTrueFalseAnswer(btn, isActualCorrect, userChoice, word, correctMeaning) {
  const buttons = document.querySelectorAll('.quiz-option-btn');
  buttons.forEach(b => b.style.pointerEvents = 'none');

  const isCorrect = (userChoice === isActualCorrect);
  if (isCorrect) { playSound('correct'); quizScore++; btn.style.border = '3px solid #fff'; }
  else { playSound('wrong'); btn.style.opacity = '0.6'; }

  userAnswersLog.push({ word, selected: userChoice ? 'صحیح' : 'غلط', correct: correctMeaning, isCorrect });
  setTimeout(() => { currentQuizIdx++; renderAdvancedQuizQuestion(); }, 1200);
}

function renderQuizResults() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Exam.png', '🏆', 'نتیجه نهایی سوالات چهار جوابه');

  const percentage = Math.round((quizScore / quizQuestions.length) * 100);
  if (percentage >= 80) triggerConfetti();

  let reviewHtml = `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; margin-bottom: 22px;">` +
    userAnswersLog.map((log, idx) => `
      <div style="text-align: right; padding: 12px 16px; border-radius: 12px; background: ${log.isCorrect ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)'}; border: 1px solid ${log.isCorrect ? 'var(--success)' : 'var(--danger)'};">
        <strong>${idx + 1}. واژه: ${escapeHtml(log.word)}</strong> — ${log.isCorrect ? '✅ درست' : '❌ نادرست'}
        <div style="font-size: 0.88rem; color: var(--text-muted); margin-top: 4px;">معنی صحیح: ${escapeHtml(log.correct)}</div>
      </div>
    `).join('') + `</div>`;

  listContainer.innerHTML = `
    <div class="quiz-box" style="max-height: 80vh; overflow-y: auto;">
      ${buildSectionHeader('Exam.png', '🏆', 'کارنامه سوالات چهار جوابه', `نمره نهایی شما: ${quizScore} از ${quizQuestions.length} (${percentage}%)`)}
      ${reviewHtml}
      <button class="match-start-btn" onclick="startMultipleChoiceQuiz()">تکرار آزمون 🔄</button>
      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;
}

// ==========================================
// FLASHCARDS SECTION (Matching-Style + Landscape)
// ==========================================
function setFlashGrade(grade, btn) {
  playSound('click');
  document.querySelectorAll('#flashGradePills .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedFlashGrade = grade;
}

function startFlashcards() { renderFlashcardSetup(); }
function renderFlashcardSetup() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('FlashCard.png', '🃏', 'تنظیمات فلش‌کارت‌های آموزشی');
  selectedFlashGrade = 'all';

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('FlashCard.png', '🃏', 'فلش‌کارت‌های آموزشی صنف‌بندی‌شده', 'صنف و حالت نمایش کارت‌ها را انتخاب کنید تا مطالعه شروع شود:')}
      ${buildGradePillsHtml('flashGradePills', 'all', 'setFlashGrade')}

      <div class="landscape-settings-grid" style="max-width: 680px; margin-left: auto; margin-right: auto;">
        <div class="landscape-setting-card">
          <label style="display: block; font-weight: bold; margin-bottom: 8px; color: var(--accent);">حالت نمایش کارت‌ها:</label>
          <select id="flashMode" class="search-box" style="margin-bottom: 0;">
            <option value="standard">استاندارد (روی کارت: واژه | پشت کارت: معنی)</option>
            <option value="reverse">چالش معکوس (روی کارت: معنی | پشت کارت: واژه)</option>
          </select>
        </div>
      </div>

      <button class="match-start-btn" onclick="initAdvancedFlashcards()">شروع مطالعه 🚀</button>
      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;
}

function initAdvancedFlashcards() {
  playSound('click');
  flashcardMode = document.getElementById('flashMode').value;

  let pool = vocabularyData;
  if (selectedFlashGrade !== 'all') {
    pool = vocabularyData.filter(item => String(item.grade) === String(selectedFlashGrade));
  }

  flashcardList = [...pool].sort(() => 0.5 - Math.random());
  currentFlashIndex = 0;

  document.removeEventListener('keydown', handleFlashcardKeyboard);
  document.addEventListener('keydown', handleFlashcardKeyboard);
  renderCurrentFlashcard();
}

function renderCurrentFlashcard() {
  const listContainer = document.getElementById('wordList');

  if (currentFlashIndex >= flashcardList.length) currentFlashIndex = flashcardList.length - 1;
  if (currentFlashIndex < 0) currentFlashIndex = 0;

  const item = flashcardList[currentFlashIndex];
  setStatsBar('FlashCard.png', '🃏', `فلش‌کارت (${currentFlashIndex + 1} از ${flashcardList.length})`);

  const frontTitle = flashcardMode === 'standard' ? item.word : item.meaning;
  const backTitle = flashcardMode === 'standard' ? item.meaning : item.word;
  const progressPercent = Math.round(((currentFlashIndex + 1) / flashcardList.length) * 100);

  listContainer.innerHTML = `
    <div class="quiz-box">
      ${buildSectionHeader('FlashCard.png', '🃏', 'مطالعه با فلش‌کارت', 'برای چرخاندن کارت روی آن کلیک کنید یا از کلید Space استفاده نمایید')}
      <div class="flashcard-wrapper">
        <div class="flashcard" id="mainFlashcard" onclick="playSound('click'); this.classList.toggle('flipped')">
          <div class="flash-face flash-front">
            <div class="flash-card-top"><span>صنف ${item.grade}</span><span>${currentFlashIndex + 1} / ${flashcardList.length}</span></div>
            <div class="flash-word">${escapeHtml(frontTitle)}</div>
            <div style="font-size: 0.9rem; opacity: 0.8; margin-top: 15px;">برای دیدن پاسخ کلیک کنید ⟳</div>
          </div>
          <div class="flash-face flash-back">
            <div class="flash-card-top" style="color: var(--btn-color);"><span>${escapeHtml(item.pos || 'اسم')}</span><span>صنف ${item.grade}</span></div>
            <div class="flash-meaning">${escapeHtml(backTitle)}</div>
            <div class="flash-example">${escapeHtml(item.example || '')}</div>
          </div>
        </div>

        <div class="flash-controls">
          <button class="learn-btn unknown" onclick="rateFlashcard('unknown', true)">نا آشنا ❌</button>
          <button class="learn-btn review" onclick="rateFlashcard('review', true)">نیازمند مرور ⚠️</button>
          <button class="learn-btn known" onclick="rateFlashcard('known', true)">خواندم ✅</button>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px;">
          <button class="match-back-btn" onclick="navigateFlashcard(-1)">قبلی ⬅️</button>
          <button class="match-start-btn" style="margin-bottom: 0;" onclick="navigateFlashcard(1)">بعدی ➡️</button>
        </div>

        <div style="margin-top: 12px;">
          <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
        </div>

        <div class="flash-progress">
          <div class="progress-bar"><div class="progress-fill" style="width: ${progressPercent}%;"></div></div>
        </div>
      </div>
    </div>
  `;
}

function rateFlashcard(status, autoAdvance = false) {
  playSound('click');
  let progressStats = JSON.parse(localStorage.getItem('vocabProgress')) || { known: 0, review: 0, unknown: 0 };
  if (status === 'known') progressStats.known++;
  else if (status === 'review') progressStats.review++;
  else if (status === 'unknown') progressStats.unknown++;

  localStorage.setItem('vocabProgress', JSON.stringify(progressStats));
  showToast('وضعیت واژه ثبت شد ✅');

  if (autoAdvance) {
    navigateFlashcard(1);
  }
}

function navigateFlashcard(direction) {
  playSound('click');
  currentFlashIndex += direction;
  if (currentFlashIndex >= flashcardList.length) {
    triggerConfetti();
    showToast('تبریک! تمام فلش‌کارت‌های این مجموعه مرور شد 🎉');
    currentFlashIndex = flashcardList.length - 1;
  }
  if (currentFlashIndex < 0) currentFlashIndex = 0;
  renderCurrentFlashcard();
}

function handleFlashcardKeyboard(e) {
  const card = document.getElementById('mainFlashcard');
  if (!card) return;
  if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); card.classList.toggle('flipped'); }
  else if (e.code === 'ArrowRight') { e.preventDefault(); navigateFlashcard(1); }
  else if (e.code === 'ArrowLeft') { e.preventDefault(); navigateFlashcard(-1); }
}

// ==========================================
// PROGRESS DASHBOARD, BACKUP & RANDOM WORD (Matching-Style + Landscape)
// ==========================================
function renderProgressDashboard() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Progress.png', '📊', 'داشبورد پیشرفت یادگیری');

  const progressStats = JSON.parse(localStorage.getItem('vocabProgress')) || { known: 0, review: 0, unknown: 0 };
  const bookmarksCount = bookmarkedWords.length;
  const totalVocab = typeof vocabularyData !== 'undefined' ? vocabularyData.length : 0;
  const masteryPercent = totalVocab > 0 ? Math.min(100, Math.round((progressStats.known / totalVocab) * 100)) : 0;
  const streakCount = checkDailyStreak();

  listContainer.innerHTML = `
    <div class="dashboard">
      ${buildSectionHeader('Progress.png', '📊', 'آمار کلی پیشرفت یادگیری', 'گزارش فعالیت‌ها، لغات مرور شده و میزان تسلط شما بر واژگان دری')}
      <div class="dashboard-stats-grid">
        <div class="stat-card"><span>🔥 زنجیره مطالعه فعلی</span><strong style="font-size:1.3rem; color:var(--accent);">${streakCount} روز متوالی</strong></div>
        <div class="stat-card"><span>📚 کل واژگان موجود</span><strong style="font-size:1.3rem; color:var(--heading-color);">${totalVocab} واژه</strong></div>
        <div class="stat-card"><span>❤️ لغات دلخواه</span><strong style="font-size:1.3rem; color:#f43f5e;">${bookmarksCount} واژه</strong></div>
        <div class="stat-card"><span>✅ واژه‌های خوانده شده</span><strong style="font-size:1.3rem; color:var(--success);">${progressStats.known} واژه</strong></div>
        <div class="stat-card"><span>⚠️ نیازمند مرور</span><strong style="font-size:1.3rem; color:#f59e0b;">${progressStats.review} واژه</strong></div>
      </div>

      <h3 style="margin-top: 16px; margin-bottom: 10px; color: var(--heading-color);">درصد تسلط کل (${masteryPercent}%)</h3>
      <div class="progress-bar" style="margin-bottom: 24px;"><div class="progress-fill" style="width: ${masteryPercent}%;"></div></div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <button class="match-start-btn" style="margin-bottom:0;" onclick="exportUserData()">دانلود نسخه پشتیبان 📥</button>
        <button class="icon-btn" onclick="resetUserProgress()" style="padding: 12px; background: var(--danger); color: white; font-weight: bold; border:none;">بازنشانی آمار 🔄</button>
      </div>

      <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
    </div>
  `;
}

function exportUserData() {
  playSound('click');
  const backup = {
    bookmarks: bookmarkedWords,
    customVocab: customWords,
    progress: JSON.parse(localStorage.getItem('vocabProgress')) || {},
    streak: JSON.parse(localStorage.getItem('vocabStreak')) || {}
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dari-dictionary-backup.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('نسخه پشتیبان دانلود شد 📥');
}

function resetUserProgress() {
  if (!confirm('آیا مطمئن هستید که می‌خواهید آمار مطالعه خود را صفر کنید؟')) return;
  localStorage.removeItem('vocabProgress');
  showToast('آمار مطالعه بازنشانی شد');
  renderProgressDashboard();
}

function renderRandomWord() {
  const listContainer = document.getElementById('wordList');
  setStatsBar('Random.png', '🎲', 'واژه تصادفی روز');

  if (typeof vocabularyData === 'undefined' || vocabularyData.length === 0) return;
  const item = vocabularyData[Math.floor(Math.random() * vocabularyData.length)];
  const isBookmarked = bookmarkedWords.some(b => b.word === item.word);

  listContainer.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'quiz-box';
  box.innerHTML = buildSectionHeader('Random.png', '🎲', 'واژه تصادفی و آموزشی', 'هر بار یک واژه جدید از میان واژگان صنف‌های ۷ الی ۱۲ بیاموزید:');

  const cardHolder = document.createElement('div');
  cardHolder.style.textAlign = 'right';
  cardHolder.style.marginBottom = '22px';
  appendCard(item, cardHolder, isBookmarked, '');
  box.appendChild(cardHolder);

  const actionsDiv = document.createElement('div');
  actionsDiv.innerHTML = `
    <button class="match-start-btn" onclick="renderRandomWord()">انتخاب واژه دیگر 🎲</button>
    <button class="match-back-btn" onclick="returnToMainWeb()">⬅️ بازگشت</button>
  `;
  box.appendChild(actionsDiv);
  listContainer.appendChild(box);
}