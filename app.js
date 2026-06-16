/* ═══════════════════════════════════════════════════════
   STUDY TRACKER — app.js
   Full logic: data model, localStorage, rendering, interactivity
   ═══════════════════════════════════════════════════════ */

'use strict';

/* ── Config ───────────────────────────────────────────── */
const START = new Date(2026, 4, 12); // May = 4
const END   = new Date(2026, 6, 31); // July = 6
const STORAGE_KEY = 'studyTracker_v2';

/** All daily goals with their max hours and display config */
const GOALS = [
  {
    id: 'fullstack',
    name: 'Full Stack Development',
    icon: '💻',
    maxMinutes: 180,
    target: 180,
    color: '#C4694A',       /* terra */
    bgColor: '#F0DDD4',
    checkItems: ['HTML/CSS', 'JavaScript', 'React', 'Backend/API', 'Database'],
  },
  {
    id: 'dsa',
    name: 'DSA Practice',
    icon: '🧠',
    maxMinutes: 180,
    target: 180,
    color: '#6A8C6F',       /* sage */
    bgColor: '#D9EAD9',
    checkItems: ['Theory/Concept', 'LeetCode Easy', 'LeetCode Medium', 'Review Solutions'],
  },
  {
    id: 'python',
    name: 'Python / Core Subjects',
    icon: '🐍',
    maxMinutes: 60,
    target: 60,
    color: '#4A7EA0',       /* sky */
    bgColor: '#D4E8F5',
    checkItems: ['Python', 'OS Concepts', 'DBMS', 'Networks', 'OOP', 'SE'],
  },
  {
    id: 'project',
    name: 'Project Work',
    icon: '🚀',
    maxMinutes: 120,
    target: 120,
    color: '#C49A3A',       /* amber */
    bgColor: '#F5E8C4',
    checkItems: ['Feature Build', 'Bug Fixes', 'Testing', 'Deployment', 'Github/Portfolio'],
  },
  {
    id: 'resume',
    name: 'Resume & Job Applications',
    icon: '📄',
    maxMinutes: 60,
    target: 60,
    color: '#8A6FA0',       /* purple-ish */
    bgColor: '#EDE4F5',
    checkItems: ['Resume Update', 'Update profiles', 'Applied Today', 'Check Mails'],
  },
];

const TOTAL_MINUTES = GOALS.reduce((s, g) => s + g.target, 0); /* 10 hrs/day */

/* ── Utility helpers ──────────────────────────────────── */

/** Format a Date as YYYY-MM-DD key */
function dateKey(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parse a YYYY-MM-DD string back to a local Date (no UTC shift) */
function parseKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Generate all dates from START to END (inclusive) */
function allDates() {
  const dates = [];
  const cur = new Date(START);
  while (cur <= END) {
    dates.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function fmtDuration(mins) {
  mins = Math.round(mins);

  const h = Math.floor(mins / 60);
  const m = mins % 60;

  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

/** Today as a Date (midnight local) */
function today() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function realToday() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

/** Is a date within our range? */
function inRange(d) {
  const t = typeof d === 'string' ? parseKey(d) : d;
  return t >= START && t <= END;
}

/** Format as "Monday, 12 May" */
function fmtFull(d) {
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}
function fmtShort(d) {
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Clamp a number */
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

/* ── Data Store ───────────────────────────────────────── */

/**
 * Schema for each day in storage:
 * {
 *   goals: {
 *     [goalId]: {
 *       hours: Number,          // 0–maxHours
 *       checks: String[],       // checked checkItem labels
 *       notes: String,
 *     }
 *   },
 *   dayNotes: String,
 * }
 */
let data = {};

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw) {
      data = JSON.parse(raw);

      // 🔥 MIGRATE OLD HOURS → MINUTES
      Object.keys(data).forEach(dayKey => {
        const day = data[dayKey];

        if (!day.goals) return;

        Object.keys(day.goals).forEach(goalId => {
          const g = day.goals[goalId];

          // If old format exists
          if (g.hours !== undefined && g.minutes === undefined) {
            g.minutes = Math.round(g.hours * 60);

            // optional cleanup
            delete g.hours;
          }
        });
      });

      // Save migrated format
      saveData();
    }

  } catch (e) {
    console.error('Failed to load data:', e);
    data = {};
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Storage full or unavailable');
  }
}

/** Get or init a day record */
function getDay(key) {
  if (!data[key]) {
    return { goals: {}, dayNotes: '' }; // ❌ do NOT store yet
  }
  return data[key];
}

/** Get or init a goal record within a day */
function getGoal(key, goalId) {
  const day = getDay(key);
  if (!day.goals[goalId]) {
    day.goals[goalId] = { minutes: 0, checks: [], notes: '' };
  }
  return day.goals[goalId];
}

/* ── Calculations ─────────────────────────────────────── */

/** Get a single goal's completion % for a day */
function goalPct(key, goal) {
  const g = data[key]?.goals?.[goal.id];
  if (!g) return 0;

  // ✅ PURE HOURS BASED (correct for your use case)
  return Math.min(1, g.minutes / goal.target);
}

/** Overall day completion % (0–100) */
function dayPct(key) {
  const d = data[key];
  if (!d) return 0;

  const total = Object.values(d.goals || {})
    .reduce((s, g) => s + (g.minutes || 0), 0);

  return Math.min(100, Math.round((total / TOTAL_MINUTES) * 100));
}

function dayEffort(key) {
  const d = data[key];
  if (!d) return false;

  return Object.values(d.goals || {}).some(g => g.minutes > 0);
}

function dayPerfect(key) {
  return dayPct(key) >= 80;
}

function calcStreaks() {
  const dates = allDates();
  const todayStr = dateKey(today());

  let effort = 0;
  let perfect = 0;

  // filter only up to today
  const pastDates = dates.filter(d => dateKey(d) <= todayStr);

  // 🔥 Effort streak
  for (let i = pastDates.length - 1; i >= 0; i--) {
    const k = dateKey(pastDates[i]);
    if (dayEffort(k)) effort++;
    else break;
  }

  // 🏆 Perfect streak
  for (let i = pastDates.length - 1; i >= 0; i--) {
    const k = dateKey(pastDates[i]);
    if (dayPerfect(k)) perfect++;
    else break;
  }

  return { effort, perfect };
}

/** Get all days that have any data */
function activeDays() {
  return Object.keys(data).filter(k => {
    const d = data[k];
    if (!d) return false;
    const hasGoalData = Object.values(d.goals || {}).some(g => g.minutes > 0 || g.checks.length > 0);
    return hasGoalData;
  });
}

/** Overall completion % across all days */
function overallPct() {
  const dates = allDates();
  const todayStr = dateKey(today());
  const pastDates = dates.filter(d => dateKey(d) <= todayStr);
  if (!pastDates.length) return 0;
  const sum = pastDates.reduce((s, d) => s + dayPct(dateKey(d)), 0);
  return Math.round(sum / pastDates.length);
}

/** Weekly pct (current week) */
function weekPct() {
  const t = today();
  const start = new Date(t);
  start.setDate(t.getDate() - t.getDay() + 1); // Monday

  let total = 0;
  let count = 0;

  for (let d = new Date(start); d <= t; d.setDate(d.getDate() + 1)) {
    const k = dateKey(d);
    const pct = dayPct(k);

    console.log(k, pct); // debug

    total += pct;
    count++;
  }

  return count ? Math.round(total / count) : 0;
}

/** Per-subject overall completion */
function subjectStats() {
  const dates = allDates();
  const todayStr = dateKey(today());
  return GOALS.map(goal => {
    const past = dates.filter(d => dateKey(d) <= todayStr);
    if (!past.length) return { goal, pct: 0, totalMinutes: 0 };
    const sumPct = past.reduce((s, d) => s + goalPct(dateKey(d), goal) * 100, 0);
    const totalMinutes = past.reduce((s, d) => s + (data[dateKey(d)]?.goals?.[goal.id]?.minutes || 0), 0);
    return { goal, pct: Math.round(sumPct / past.length), totalMinutes: Math.round(totalMinutes * 10) / 10 };
  });
}

/** Days left until July 31 */
function daysLeft() {
  const t = today();
  const diff = Math.ceil((END - t) / 86400000);
  return Math.max(0, diff);
}

/** Get week number (1-based) within our range */
function weekLabel(d) {
  const diff = Math.floor((d - START) / 86400000);
  return `Wk ${Math.floor(diff / 7) + 1}`;
}

/* ── Navigation & View switching ─────────────────────── */

let currentView = 'dashboard';
let calMonth = new Date(2026, 4, 1); /* May 2026 */
let trackerDate = realToday();
if (trackerDate < START) trackerDate = new Date(START);
if (trackerDate > END)   trackerDate = new Date(END);

function switchView(view, push = true) {

  document.querySelectorAll('.view')
    .forEach(v => v.classList.remove('active'));

  document.querySelectorAll('.nav-btn')
    .forEach(b => b.classList.remove('active'));

  document.getElementById(`view-${view}`)
    .classList.add('active');

  document.querySelector(`[data-view="${view}"]`)
    .classList.add('active');

  currentView = view;

  // close sidebar on mobile
  document.getElementById('sidebar')
    .classList.remove('open');

  // render correct page
  if (view === 'dashboard') renderDashboard();
  if (view === 'calendar') renderCalendar();
  if (view === 'tracker') renderTracker();
  if (view === 'stats') renderStats();

  // 🔥 update browser URL
  if (push) {
    history.pushState(
      { view },
      '',
      `#/${view}`
    );
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

/* ── Dashboard ────────────────────────────────────────── */

function renderDashboard() {
  // Date header
  const t = today();
  document.getElementById('dashDate').textContent = fmtFull(t);

  // Stats
  const overall = overallPct();
  document.getElementById('dashOverall').textContent = overall + '%';
  document.getElementById('dashOverallBar').style.width = overall + '%';

  const active = activeDays().length;
  const totalDays = allDates().length;
  document.getElementById('dashDaysActive').textContent = `${active} of ${totalDays} days tracked`;

  document.getElementById('dashWeek').textContent = weekPct() + '%';
  document.getElementById('dashWeekSub').textContent = 'This week';

  document.getElementById('dashDaysLeft').textContent = daysLeft();


  const s = calcStreaks();

  document.getElementById('dashBestStreak').textContent =
  `${s.effort} 🔥Effort | ${s.perfect} 🏆Perfect`;

  document.getElementById('streakCount').textContent = s.effort;

  // Today goals quick view
  const todayKey = dateKey(t);
  const pct = dayPct(todayKey);
  document.getElementById('dashTodayPct').textContent = pct + '% done';
  document.getElementById('dashTodayPct').style.background =
    pct >= 80 ? '#D9EAD9' : pct >= 40 ? '#F5E8C4' : '#F0DDD4';
  document.getElementById('dashTodayPct').style.color =
    pct >= 80 ? '#4D6E52' : pct >= 40 ? '#8A6020' : '#9E4F34';

  const goalsList = document.getElementById('dashGoalsList');
  goalsList.innerHTML = GOALS.map(g => {
    const gp = Math.round(goalPct(todayKey, g) * 100);
    const mins = data[todayKey]?.goals?.[g.id]?.minutes || 0;
    return `<div class="tg-row">
      <div class="tg-color" style="background:${g.color}"></div>
      <div class="tg-name">${g.icon} ${g.name}</div>
      <div class="tg-hrs">
        ${fmtDuration(mins)} / ${fmtDuration(g.target)}
      </div>
      <div class="tg-bar-wrap"><div class="tg-bar-fill" style="width:${gp}%;background:${g.color}"></div></div>
      <div class="tg-pct">${gp}%</div>
    </div>`;
  }).join('');

  renderHeatmap();
  renderSubjectBreakdown();
  renderDailyTarget();
  renderWeeklyGraph();
}

function attachHeatmapTooltip() {
  const tooltip = document.getElementById('globalTooltip');

  document.querySelectorAll('.hm-cell').forEach(cell => {
    const tip = cell.getAttribute('data-tip') || '';

    cell.addEventListener('mouseenter', () => {
      if (!tip) return;
      tooltip.textContent = tip;
      tooltip.style.opacity = 1;
    });

    cell.addEventListener('mousemove', (e) => {
      let x = e.clientX;
      let y = e.clientY;

      const padding = 100;

      if (x < padding) x = padding;
      if (window.innerWidth - x < padding) x = window.innerWidth - padding;
      // Prevent top cut
      if (y < 60) {
        tooltip.style.transform = 'translate(-50%, 20px)';
      } else {
        tooltip.style.transform = 'translate(-50%, -120%)';
      }

      tooltip.style.left = x + 'px';
      tooltip.style.top = y + 'px';
    });

    cell.addEventListener('mouseleave', () => {
      tooltip.style.opacity = 0;
    });
  });
}

function renderHeatmap() {
  const dates = allDates();
  const todayStr = dateKey(today());
  const heatmap = document.getElementById('heatmap');

  heatmap.innerHTML = dates.map(d => {
    const k = dateKey(d);
    const isFuture = k > todayStr;
    const pct = isFuture ? 0 : dayPct(k);

    // ✅ FIX: define here
    const isToday = k === dateKey(realToday());

    let cls = 'hm-future';
    if (!isFuture) {
      if (pct === 0) cls = 'hm-none';
      else if (pct < 40) cls = 'hm-low';
      else if (pct < 70) cls = 'hm-mid';
      else if (pct < 100) cls = 'hm-high';
      else cls = 'hm-full';
    }

    const tip = `${fmtShort(d)}: ${isFuture ? 'upcoming' : pct + '%'}`;

    return `
      <div class="hm-cell ${cls} ${isToday ? 'hm-today' : ''}" 
           data-tip="${tip}"
           onclick="${isFuture ? '' : `goToDay('${k}')`}">
      </div>
    `;
  }).join('');

  attachHeatmapTooltip();
}

function renderWeeklyGraph() {
  const container = document.getElementById('weeklyGraph');
  container.innerHTML = '';

  const t = trackerDate;

  const start = new Date(t);
  const day = t.getDay();
  const diff = (day === 0 ? -6 : 1 - day);
  start.setDate(t.getDate() + diff);

  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);

    const pct = dayPct(dateKey(d));

    const bar = document.createElement('div');
    bar.style.width = '20px';
    bar.style.height = `${pct}%`;
    bar.style.maxHeight = '100px';
    bar.style.background = '#C4694A';
    bar.style.borderRadius = '4px';

    bar.title = `${pct}%`;

    container.appendChild(bar);
  }

    // 🔥 Add labels
  const labels = ['M','T','W','T','F','S','S'];
  const labelContainer = document.getElementById('weeklyLabels');

  labelContainer.innerHTML = '';

  labels.forEach((l, i) => {
    const el = document.createElement('div');
    el.style.width = '20px';
    el.style.textAlign = 'center';
    el.style.fontSize = '12px';
    el.style.color = '#7A7570';
    el.textContent = l;

      const todayIndex = (new Date().getDay() + 6) % 7; // converts Sun=0 → Mon=0

  if (i === todayIndex) {
    el.style.color = '#C4694A';
    el.style.fontWeight = '600';
  }

    labelContainer.appendChild(el);
  });
}

function renderSubjectBreakdown() {
  const stats = subjectStats();
  document.getElementById('subjectBreakdown').innerHTML = stats.map(({ goal, pct }) =>
    `<div class="sb-row">
      <div class="sb-label">${goal.icon} ${goal.name}</div>
      <div class="sb-bar-wrap"><div class="sb-bar-fill" style="width:${pct}%;background:${goal.color}"></div></div>
      <div class="sb-pct">${pct}%</div>
    </div>`
  ).join('');
}

function goToDay(key) {
  trackerDate = parseKey(key);
  switchView('tracker');

  // 🔥 force correct render AFTER view switch
  setTimeout(() => {
    renderTracker();
  }, 0);
}

function setTodayInTracker() {
  trackerDate = today();
  if (trackerDate < START) trackerDate = new Date(START);
  if (trackerDate > END) trackerDate = new Date(END);
  renderTracker();
}

/* ── Calendar ─────────────────────────────────────────── */

function renderCalendar() {
  const label = calMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  document.getElementById('calMonthLabel').textContent = label;

  const year = calMonth.getFullYear();
  const month = calMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = dateKey(today());

  let html = '';

  // Blank cells before month starts
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="cal-day out-range"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    const k  = dateKey(dt);
    const isInRange = inRange(dt);
    const isFuture  = k > todayStr;
    const isSelected = k === dateKey(trackerDate);
    const isToday   = k === todayStr;

    if (!isInRange) {
      html += `<div class="cal-day future"><span class="day-num">${d}</span></div>`;
      continue;
    }

    const pct = isFuture ? -1 : dayPct(k);
    let cls = isFuture ? 'future' : 'ld-none';
    if (!isFuture) {
      if (pct >= 100)     cls = 'ld-full';
      else if (pct >= 70) cls = 'ld-high';
      else if (pct >= 40) cls = 'ld-mid';
      else if (pct > 0)   cls = 'ld-low';
    }

    const todayCls = isToday ? 'today' : '';
    const selectedCls = isSelected ? 'selected' : '';
    const tip = isFuture ? '' : `title="${pct}% complete"`;
    const click = `onclick="goToDay('${k}')"`
    html += `<div class="cal-day ${cls} ${todayCls} ${selectedCls}" ${tip} ${click}>
      <span class="day-num">${d}</span>
    </div>`;
  }

  document.getElementById('calDays').innerHTML = html;
}

function prevMonth() {
  calMonth.setMonth(calMonth.getMonth() - 1);
  if (calMonth < new Date(2026, 4, 1)) calMonth = new Date(2026, 4, 1);
  renderCalendar();
}
function nextMonth() {
  calMonth.setMonth(calMonth.getMonth() + 1);
  if (calMonth > new Date(2026, 6, 1)) calMonth = new Date(2026, 6, 1);
  renderCalendar();
}

/* ── Tracker ──────────────────────────────────────────── */

function renderTracker() {
  const key = dateKey(trackerDate);
  const dayRec = getDay(key);

  // Date picker
  document.getElementById('trackerDatePicker').value = key;
  document.getElementById('trackerDayLabel').textContent = fmtFull(trackerDate);

  // Summary bar
  const pct = dayPct(key);
  document.getElementById('trackerDayPct').textContent = pct + '% complete';
  document.getElementById('trackerDayBar').style.width = pct + '%';

  // Goal cards
  document.getElementById('goalCards').innerHTML = GOALS.map(goal => buildGoalCard(key, goal)).join('');

  // Day notes
  document.getElementById('dayNotesInput').value = dayRec.dayNotes || '';

  // Attach slider listeners (after HTML injection)
  GOALS.forEach(goal => {
    const slider = document.getElementById(`slider-${goal.id}`);
    const valEl  = document.getElementById(`hval-${goal.id}`);
    if (slider) {
      slider.addEventListener('input', () => {
        valEl.textContent = fmtDuration(slider.value);
        saveGoalHours(key, goal.id, parseFloat(slider.value));
      });
    }
  });
}

function buildGoalCard(key, goal) {
  const gr   = getGoal(key, goal.id);
  const pct  = Math.round(goalPct(key, goal) * 100);
  const mins = gr.minutes || 0;
  const cardCls = pct >= 80 ? 'complete' : pct > 0 ? 'partial' : 'empty';

  /* Build slider gradient */
  const sliderBg = `linear-gradient(
  90deg,
  ${goal.color} 0%,
  ${goal.color} ${(mins / goal.maxMinutes) * 100}%,
  #EAE4D6 ${(mins / goal.maxMinutes) * 100}%,
  #EAE4D6 100%
  )`;

  /* Check items */
  const checks = goal.checkItems.map(item => {
    const checked = gr.checks.includes(item);
    return `<label class="check-item ${checked ? 'checked' : ''}" onclick="toggleCheck('${key}','${goal.id}','${item}',this)">
      <div class="check-mark">${checked ? '✓' : ''}</div>
      ${item}
    </label>`;
  }).join('');

  return `<div class="goal-card ${cardCls}" id="gcard-${goal.id}">
    <div class="gc-header">
      <div class="gc-icon" style="background:${goal.bgColor}">${goal.icon}</div>
      <div class="gc-meta">
        <div class="gc-name">${goal.name}</div>
        <div class="gc-target">Target: ${fmtDuration(goal.target)}/day</div>
      </div>
      <div class="gc-right">
        <div class="gc-pct">${pct}%</div>
        <div class="gc-prog-bar">
          <div class="gc-prog-fill" style="width:${pct}%;background:${goal.color}"></div>
        </div>
      </div>
    </div>
    <div class="gc-body">
      <!-- Hours slider -->
      <div class="gc-hours-row">
        <span class="hours-label">Hours logged</span>
        <input
          type="range"
          class="hours-slider"
          id="slider-${goal.id}"
          min="0"
          max="${goal.maxMinutes}"
          step="5"
          value="${mins}"
          style="background:${sliderBg}"
        />
        <div class="hours-val" id="hval-${goal.id}">
          ${fmtDuration(mins)}
        </div>
      </div>
      <!-- Sub-topic checks -->
      <div class="gc-checks">${checks}</div>
      <!-- Notes -->
      <span class="notes-label">Notes</span>
      <textarea
        class="gc-notes"
        id="notes-${goal.id}"
        placeholder="What did you study? Any blockers? Key learnings…"
        onblur="saveGoalNotes('${key}','${goal.id}')"
      >${gr.notes}</textarea>
    </div>
  </div>`;
}

function saveGoalHours(key, goalId, minutes) {
  if (!data[key]) data[key] = { goals: {}, dayNotes: '' };

  const gr = getGoal(key, goalId);

  gr.minutes = clamp(
    Number(minutes),
    0,
    GOALS.find(g => g.id === goalId).maxMinutes
  );

  saveData();
  updateTrackerUI(key, goalId);
  updateSummaryBar(key);
  renderDashboard();
}

function toggleCheck(key, goalId, item, labelEl) {
  const gr = getGoal(key, goalId);
  const idx = gr.checks.indexOf(item);
  if (idx === -1) {
    gr.checks.push(item);
    labelEl.classList.add('checked');
    labelEl.querySelector('.check-mark').textContent = '✓';
  } else {
    gr.checks.splice(idx, 1);
    labelEl.classList.remove('checked');
    labelEl.querySelector('.check-mark').textContent = '';
  }
  saveData();
  updateTrackerUI(key, goalId);
  updateSummaryBar(key);
  renderDashboard();
}

function saveGoalNotes(key, goalId) {
  const el = document.getElementById(`notes-${goalId}`);
  if (el) {
    getGoal(key, goalId).notes = el.value;
    saveData();
  }
}

function saveDayNotes() {
  const key = dateKey(trackerDate);
  const el = document.getElementById('dayNotesInput');
  if (el) {
    getDay(key).dayNotes = el.value;
    saveData();
  }
}

function updateTrackerUI(key, goalId) {
  const goal = GOALS.find(g => g.id === goalId);
  const pct  = Math.round(goalPct(key, goal) * 100);
  const card = document.getElementById(`gcard-${goalId}`);
  if (!card) return;
  card.classList.remove('complete', 'partial', 'empty');
  card.classList.add(pct >= 80 ? 'complete' : pct > 0 ? 'partial' : 'empty');
  const pctEl  = card.querySelector('.gc-pct');
  const fillEl = card.querySelector('.gc-prog-fill');
  if (pctEl)  pctEl.textContent  = pct + '%';
  if (fillEl) fillEl.style.width = pct + '%';

  // Update slider gradient
  const slider = document.getElementById(`slider-${goalId}`);
  if (slider) {
    const mins = parseFloat(slider.value);
    slider.style.background = `linear-gradient(90deg, ${goal.color} 0%, ${goal.color} ${(mins/goal.maxMinutes)*100}%, #EAE4D6 ${(mins/goal.maxMinutes)*100}%, #EAE4D6 100%)`;
  }
}

function updateSummaryBar(key) {
  const pct = dayPct(key);
  document.getElementById('trackerDayPct').textContent = pct + '% complete';
  document.getElementById('trackerDayBar').style.width = pct + '%';
}

function loadTrackerDay() {
  const val = document.getElementById('trackerDatePicker').value;
  if (!val) return;

  const d = parseKey(val);

  // clamp instead of block
  if (d < START) trackerDate = new Date(START);
  else if (d > END) trackerDate = new Date(END);
  else trackerDate = d;

  renderTracker();
}

function moveDay(delta) {
  const d = new Date(trackerDate);
  d.setDate(d.getDate() + delta);
  if (d >= START && d <= END) {
    trackerDate = d;
    renderTracker();
  }
}

function resetDay() {
  const key = dateKey(trackerDate);
  if (!confirm(`Reset all data for ${fmtShort(trackerDate)}?`)) return;
  delete data[key];
  saveData();
  renderTracker();
  renderDashboard();
}

/* ── Stats ────────────────────────────────────────────── */

function renderStats() {
  renderMonthlyBars();
  renderSubjectDeep();
  renderStreakMap();
}

function renderMonthlyBars() {
  const months = [
    { label: 'May 2026',  start: new Date(2026, 4, 12), end: new Date(2026, 4, 31) },
    { label: 'June 2026', start: new Date(2026, 5, 1),  end: new Date(2026, 5, 30) },
    { label: 'July 2026', start: new Date(2026, 6, 1),  end: new Date(2026, 6, 31) },
  ];
  const todayStr = dateKey(today());

  document.getElementById('monthlyBars').innerHTML = months.map(mo => {
    // Split into weeks
    const weeks = [];
    const cur = new Date(mo.start);
    while (cur <= mo.end) {
      const weekStart = new Date(cur);
      const weekEnd   = new Date(cur); weekEnd.setDate(weekEnd.getDate() + 6);
      const label = `${fmtShort(weekStart)}`;
      // Collect days in this week within month range
      const days = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart); d.setDate(weekStart.getDate() + i);
        if (d >= mo.start && d <= mo.end && d >= START && d <= END) days.push(d);
      }
      const pastDays = days.filter(d => dateKey(d) <= todayStr);
      const weekPctVal = pastDays.length
        ? Math.round(pastDays.reduce((s, d) => s + dayPct(dateKey(d)), 0) / pastDays.length)
        : null;
      weeks.push({ label, pct: weekPctVal });
      cur.setDate(cur.getDate() + 7);
    }

    const weekRows = weeks.map((w, i) =>
      `<div class="monthly-week">
        <span class="monthly-wlabel">Wk ${i + 1}</span>
        <div class="monthly-wbar">
          <div class="monthly-wfill" style="width:${w.pct ?? 0}%;opacity:${w.pct === null ? 0.3 : 1}"></div>
        </div>
        <span class="monthly-wpct">${w.pct !== null ? w.pct + '%' : '–'}</span>
      </div>`
    ).join('');

    return `<div class="monthly-col">
      <div class="monthly-month">${mo.label}</div>
      ${weekRows}
    </div>`;
  }).join('');
}

function renderSubjectDeep() {
  const stats = subjectStats();
  document.getElementById('subjectDeep').innerHTML = `
    <div>
      ${stats.map(({ goal, pct, totalMinutes }) =>
        `<div class="sd-row">
          <div class="sd-label">
            <div class="sd-dot" style="background:${goal.color}"></div>
            ${goal.icon} ${goal.name}
          </div>
          <div class="sd-bar-wrap">
            <div class="sd-bar-fill" style="width:${pct}%;background:${goal.color}"></div>
          </div>
          <div class="sd-pct">${pct}%</div>
          <div class="sd-hrs">${totalMinutes}h</div>
        </div>`
      ).join('')}
    </div>`;
}

function renderStreakMap() {
  const dates = allDates();
  const todayStr = dateKey(today());
  document.getElementById('streakMap').innerHTML = dates.map(d => {
    const k = dateKey(d);
    const isFuture = k > todayStr;
    const pct = isFuture ? 0 : dayPct(k);
    let bg = '#EAE4D6';
    if (!isFuture) {
      if (pct >= 100)     bg = '#8F3E24';
      else if (pct >= 70) bg = '#C4694A';
      else if (pct >= 40) bg = '#D98B6A';
      else if (pct > 0)   bg = '#F2C9BD';
    }
    const tip = `${fmtShort(d)}: ${isFuture ? 'upcoming' : pct + '%'}`;
    return `
      <div class="sm-cell" 
          data-tip="${tip}" 
          style="background:${bg}"
          onclick="${isFuture ? '' : `goToDay('${k}')`}">
      </div>
    `;
  }).join('');
}

function renderDailyTarget() {
  const k = dateKey(trackerDate);
  const d = data[k] || { goals: {} };

  let totalDone = 0;

  GOALS.forEach(g => {
    const gr = d.goals?.[g.id];

    // ✅ now using minutes
    if (gr) totalDone += gr.minutes || 0;
  });

  const remaining = TOTAL_MINUTES - totalDone;

  document.getElementById('dailyTargetBox').textContent =
    `Total: ${fmtDuration(totalDone)} / ${fmtDuration(TOTAL_MINUTES)} — ` +
    (remaining > 0
      ? `You are ${fmtDuration(remaining)} behind`
      : `Great job! Target completed 🎉`);
}

/* ── Dashboard date display ───────────────────────────── */
function initDashDate() {
  const t = today();
  document.getElementById('dashDate').textContent = fmtFull(t);
  document.getElementById('dashWeekLabel').textContent = 'Last 12 weeks';
}

/* ── Boot ─────────────────────────────────────────────── */
loadData();
initDashDate();
renderDashboard();

/* Make functions available globally for inline HTML handlers */
window.switchView     = switchView;
window.toggleSidebar  = toggleSidebar;
window.prevMonth      = prevMonth;
window.nextMonth      = nextMonth;
window.loadTrackerDay = loadTrackerDay;
window.moveDay        = moveDay;
window.toggleCheck    = toggleCheck;
window.saveGoalNotes  = saveGoalNotes;
window.saveDayNotes   = saveDayNotes;
window.resetDay       = resetDay;
window.goToDay        = goToDay;
window.setTodayInTracker = setTodayInTracker;
window.addEventListener('popstate', () => {

  const hash = location.hash.replace('#/', '');

  const validViews = [
    'dashboard',
    'calendar',
    'tracker',
    'stats'
  ];

  const view = validViews.includes(hash)
    ? hash
    : 'dashboard';

  switchView(view, false);
});

const initialHash = location.hash.replace('#/', '');

const validViews = [
  'dashboard',
  'calendar',
  'tracker',
  'stats'
];

if (validViews.includes(initialHash)) {
  switchView(initialHash, false);
} else {
  switchView('dashboard', false);
}