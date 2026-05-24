/* ==========================================
   CalorieFlow — Application Logic
   ========================================== */

(function () {
  'use strict';

  // ---- Constants ----
  const STORAGE_KEYS = {
    ENTRIES: 'calorieflow_entries',
    GOALS: 'calorieflow_goals',
  };

  const MEAL_EMOJIS = {
    breakfast: '🌅',
    lunch: '☀️',
    dinner: '🌙',
    snack: '🍿',
  };

  const DEFAULT_GOALS = {
    calories: 2000,
    protein: 150,
    carbs: 250,
    fat: 65,
  };

  // ---- State ----
  let currentDate = getTodayString();
  let activeFilter = 'all';

  // ---- DOM References ----
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    headerDate: $('#header-date'),
    btnPrev: $('#btn-prev-day'),
    btnNext: $('#btn-next-day'),
    btnToday: $('#btn-today'),
    progressRingFill: $('#progress-ring-fill'),
    progressConsumed: $('#progress-consumed'),
    detailGoal: $('#detail-goal'),
    detailRemaining: $('#detail-remaining'),
    macroProtein: $('#macro-protein'),
    macroCarbs: $('#macro-carbs'),
    macroFat: $('#macro-fat'),
    proteinBarFill: $('#protein-bar-fill'),
    carbsBarFill: $('#carbs-bar-fill'),
    fatBarFill: $('#fat-bar-fill'),
    foodForm: $('#food-form'),
    foodName: $('#food-name'),
    foodCalories: $('#food-calories'),
    foodMeal: $('#food-meal'),
    foodProtein: $('#food-protein'),
    foodCarbs: $('#food-carbs'),
    foodFat: $('#food-fat'),
    entriesList: $('#entries-list'),
    emptyState: $('#empty-state'),
    mealTabs: $('#meal-tabs'),
    btnClearAll: $('#btn-clear-all'),
    btnSettings: $('#btn-settings'),
    modalOverlay: $('#modal-overlay'),
    btnCloseModal: $('#btn-close-modal'),
    goalForm: $('#goal-form'),
    goalCalories: $('#goal-calories'),
    goalProtein: $('#goal-protein'),
    goalCarbs: $('#goal-carbs'),
    goalFat: $('#goal-fat'),
    toastContainer: $('#toast-container'),
  };

  // ---- Utility Functions ----

  function getTodayString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatDisplayDate(dateStr) {
    const date = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((date - today) / 86400000);

    const options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
    const formatted = date.toLocaleDateString('en-US', options);

    if (diff === 0) return `Today — ${formatted}`;
    if (diff === -1) return `Yesterday — ${formatted}`;
    if (diff === 1) return `Tomorrow — ${formatted}`;
    return formatted;
  }

  function shiftDate(dateStr, days) {
    const date = new Date(dateStr + 'T00:00:00');
    date.setDate(date.getDate() + days);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  // ---- LocalStorage Helpers ----

  function loadEntries() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ENTRIES);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  function saveEntries(entries) {
    localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
  }

  function loadGoals() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.GOALS);
      return data ? JSON.parse(data) : { ...DEFAULT_GOALS };
    } catch {
      return { ...DEFAULT_GOALS };
    }
  }

  function saveGoals(goals) {
    localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(goals));
  }

  function getEntriesForDate(dateStr) {
    const all = loadEntries();
    return all[dateStr] || [];
  }

  function addEntry(dateStr, entry) {
    const all = loadEntries();
    if (!all[dateStr]) all[dateStr] = [];
    all[dateStr].unshift(entry);
    saveEntries(all);
  }

  function deleteEntry(dateStr, entryId) {
    const all = loadEntries();
    if (all[dateStr]) {
      all[dateStr] = all[dateStr].filter((e) => e.id !== entryId);
      if (all[dateStr].length === 0) delete all[dateStr];
      saveEntries(all);
    }
  }

  function clearEntriesForDate(dateStr) {
    const all = loadEntries();
    delete all[dateStr];
    saveEntries(all);
  }

  // ---- Toast Notifications ----

  function showToast(message, type = 'success') {
    const icons = {
      success: '✅',
      error: '❌',
      info: 'ℹ️',
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('removing');
      toast.addEventListener('animationend', () => toast.remove());
    }, 2800);
  }

  // ---- Progress Ring ----

  function updateProgressRing(consumed, goal) {
    const circumference = 2 * Math.PI * 70; // r = 70
    const pct = Math.min(consumed / goal, 1);
    const offset = circumference * (1 - pct);
    dom.progressRingFill.style.strokeDasharray = circumference;
    dom.progressRingFill.style.strokeDashoffset = offset;
  }

  // ---- Animated Counter ----

  function animateCounter(element, target) {
    const current = parseInt(element.textContent) || 0;
    if (current === target) return;

    const duration = 600;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(current + (target - current) * eased);
      element.textContent = value;
      if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  // ---- Render Stats ----

  function renderStats() {
    const entries = getEntriesForDate(currentDate);
    const goals = loadGoals();

    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;

    entries.forEach((e) => {
      totalCalories += e.calories || 0;
      totalProtein += e.protein || 0;
      totalCarbs += e.carbs || 0;
      totalFat += e.fat || 0;
    });

    // Progress ring
    animateCounter(dom.progressConsumed, totalCalories);
    updateProgressRing(totalCalories, goals.calories);

    // Goal & remaining
    dom.detailGoal.textContent = goals.calories.toLocaleString();

    const remaining = goals.calories - totalCalories;
    animateCounter(dom.detailRemaining, remaining);

    if (remaining < 0) {
      dom.detailRemaining.classList.add('over');
    } else {
      dom.detailRemaining.classList.remove('over');
    }

    // Macros
    dom.macroProtein.textContent = `${totalProtein}g`;
    dom.macroCarbs.textContent = `${totalCarbs}g`;
    dom.macroFat.textContent = `${totalFat}g`;

    // Macro bars
    const proteinPct = goals.protein > 0 ? Math.min((totalProtein / goals.protein) * 100, 100) : 0;
    const carbsPct = goals.carbs > 0 ? Math.min((totalCarbs / goals.carbs) * 100, 100) : 0;
    const fatPct = goals.fat > 0 ? Math.min((totalFat / goals.fat) * 100, 100) : 0;

    dom.proteinBarFill.style.width = `${proteinPct}%`;
    dom.carbsBarFill.style.width = `${carbsPct}%`;
    dom.fatBarFill.style.width = `${fatPct}%`;
  }

  // ---- Render Entries ----

  function renderEntries() {
    const entries = getEntriesForDate(currentDate);
    const filtered = activeFilter === 'all' ? entries : entries.filter((e) => e.meal === activeFilter);

    // Clear list
    dom.entriesList.innerHTML = '';

    if (filtered.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'empty-state';
      emptyEl.id = 'empty-state';
      emptyEl.innerHTML = `
        <div class="empty-state-icon">🍽️</div>
        <p>${entries.length === 0 ? 'No meals logged yet' : 'No entries for this filter'}</p>
        <span>${entries.length === 0 ? 'Add your first entry to get started!' : 'Try selecting a different meal type.'}</span>
      `;
      dom.entriesList.appendChild(emptyEl);
      return;
    }

    filtered.forEach((entry, index) => {
      const item = document.createElement('div');
      item.className = 'entry-item';
      item.style.animationDelay = `${index * 0.05}s`;

      const macrosHtml = [];
      if (entry.protein) macrosHtml.push(`<span><span class="macro-dot protein"></span>${entry.protein}g P</span>`);
      if (entry.carbs) macrosHtml.push(`<span><span class="macro-dot carbs"></span>${entry.carbs}g C</span>`);
      if (entry.fat) macrosHtml.push(`<span><span class="macro-dot fat"></span>${entry.fat}g F</span>`);

      item.innerHTML = `
        <div class="entry-meal-badge">${MEAL_EMOJIS[entry.meal] || '🍴'}</div>
        <div class="entry-info">
          <div class="entry-name" title="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}</div>
          <div class="entry-macros">${macrosHtml.join('')}</div>
        </div>
        <div class="entry-calories">${entry.calories} <small>kcal</small></div>
        <button class="btn-delete" data-id="${entry.id}" title="Delete entry" aria-label="Delete entry">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        </button>
      `;

      dom.entriesList.appendChild(item);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---- Render All ----

  function renderAll() {
    dom.headerDate.textContent = formatDisplayDate(currentDate);
    renderStats();
    renderEntries();
  }

  // ---- Event Handlers ----

  // Navigation
  dom.btnPrev.addEventListener('click', () => {
    currentDate = shiftDate(currentDate, -1);
    renderAll();
  });

  dom.btnNext.addEventListener('click', () => {
    currentDate = shiftDate(currentDate, 1);
    renderAll();
  });

  dom.btnToday.addEventListener('click', () => {
    currentDate = getTodayString();
    renderAll();
    showToast('Jumped to today', 'info');
  });

  // Add Food
  dom.foodForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = dom.foodName.value.trim();
    const calories = parseInt(dom.foodCalories.value) || 0;
    const meal = dom.foodMeal.value;
    const protein = parseInt(dom.foodProtein.value) || 0;
    const carbs = parseInt(dom.foodCarbs.value) || 0;
    const fat = parseInt(dom.foodFat.value) || 0;

    if (!name) {
      showToast('Please enter a food name', 'error');
      dom.foodName.focus();
      return;
    }

    if (calories <= 0) {
      showToast('Please enter valid calories', 'error');
      dom.foodCalories.focus();
      return;
    }

    const entry = {
      id: generateId(),
      name,
      calories,
      meal,
      protein,
      carbs,
      fat,
      time: new Date().toISOString(),
    };

    addEntry(currentDate, entry);
    dom.foodForm.reset();
    renderAll();
    showToast(`${name} added — ${calories} kcal`, 'success');

    // Focus back to name for quick successive entries
    dom.foodName.focus();
  });

  // Delete Entry
  dom.entriesList.addEventListener('click', (e) => {
    const deleteBtn = e.target.closest('.btn-delete');
    if (!deleteBtn) return;

    const id = deleteBtn.dataset.id;
    const item = deleteBtn.closest('.entry-item');

    // Animate out
    item.style.transition = 'all 0.3s ease-in';
    item.style.opacity = '0';
    item.style.transform = 'translateX(30px)';

    setTimeout(() => {
      deleteEntry(currentDate, id);
      renderAll();
      showToast('Entry removed', 'info');
    }, 300);
  });

  // Clear All
  dom.btnClearAll.addEventListener('click', () => {
    const entries = getEntriesForDate(currentDate);
    if (entries.length === 0) {
      showToast('Nothing to clear', 'info');
      return;
    }

    if (confirm('Clear all entries for this day?')) {
      clearEntriesForDate(currentDate);
      renderAll();
      showToast('All entries cleared', 'info');
    }
  });

  // Meal Tabs
  dom.mealTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (!tab) return;

    $$('.tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    activeFilter = tab.dataset.meal;
    renderEntries();
  });

  // Settings Modal
  dom.btnSettings.addEventListener('click', () => {
    const goals = loadGoals();
    dom.goalCalories.value = goals.calories;
    dom.goalProtein.value = goals.protein;
    dom.goalCarbs.value = goals.carbs;
    dom.goalFat.value = goals.fat;
    dom.modalOverlay.classList.add('active');
  });

  dom.btnCloseModal.addEventListener('click', closeModal);
  dom.modalOverlay.addEventListener('click', (e) => {
    if (e.target === dom.modalOverlay) closeModal();
  });

  function closeModal() {
    dom.modalOverlay.classList.remove('active');
  }

  // Save Goals
  dom.goalForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const calories = parseInt(dom.goalCalories.value) || DEFAULT_GOALS.calories;
    const protein = parseInt(dom.goalProtein.value) || DEFAULT_GOALS.protein;
    const carbs = parseInt(dom.goalCarbs.value) || DEFAULT_GOALS.carbs;
    const fat = parseInt(dom.goalFat.value) || DEFAULT_GOALS.fat;

    saveGoals({ calories, protein, carbs, fat });
    closeModal();
    renderAll();
    showToast('Goals updated successfully!', 'success');
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
    }
    // Arrow keys for day navigation (when not focused on input)
    if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') {
      if (e.key === 'ArrowLeft') {
        currentDate = shiftDate(currentDate, -1);
        renderAll();
      }
      if (e.key === 'ArrowRight') {
        currentDate = shiftDate(currentDate, 1);
        renderAll();
      }
    }
  });

  // ---- Initialize ----
  renderAll();
})();
