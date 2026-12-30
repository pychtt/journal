"use strict";

// ---------- ค่าคงที่ ----------
const MOODS = ["Bad", "Not great", "Okay", "Good", "Great"];
const dot = (m) => (m ? `<i class="dot" style="background:var(--m${m})" title="${MOODS[m - 1]}"></i>` : "");
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const EMOTIONS = ["Calm", "Happy", "Excited", "Proud", "Grateful", "Tired", "Stressed", "Anxious", "Sad", "Frustrated"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EXPENSE_CATS = ["Food", "Transport", "Home & bills", "Shopping", "Health", "Fun", "Savings", "Other"];
const INCOME_CATS = ["Salary", "Side income", "Other"];
const AREAS = ["Work", "Health", "Money", "Relationships", "Growth", "Future"];
const PREV = icon('<path d="M14.5 6 8.5 12l6 6"/>');
const NEXT = icon('<path d="M9.5 6l6 6-6 6"/>');
const CLOSE = icon('<path d="M7 7l10 10M17 7 7 17"/>');
const TABS = [
  ["today", icon('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>'), "Today"],
  ["plan", icon('<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>'), "Plan"],
  ["notes", icon('<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>'), "Notes"],
  ["money", icon('<path d="M4 7h16v12H4zM4 7l12-3v3M15 13h2"/>'), "Money"],
  ["more", icon('<path d="M5 12h.01M12 12h.01M19 12h.01" style="stroke-width:3"/>'), "More"],
];
const IN_MORE = ["goals", "habits", "letters", "templates"];

// ข้อมูลที่เคยบันทึกด้วยรุ่นภาษาไทย แปลงค่าตัวเลือกให้ตรงกับรุ่นอังกฤษ
const OLD = {
  "สงบ": "Calm", "ดีใจ": "Happy", "ตื่นเต้น": "Excited", "ภูมิใจ": "Proud", "ขอบคุณ": "Grateful", "เหนื่อย": "Tired", "เครียด": "Stressed", "กังวล": "Anxious", "เศร้า": "Sad", "หงุดหงิด": "Frustrated",
  "อาหาร": "Food", "เดินทาง": "Transport", "บ้าน/บิล": "Home & bills", "ช้อปปิ้ง": "Shopping", "สุขภาพ": "Health", "ความสุข": "Fun", "ออม/ลงทุน": "Savings", "อื่น ๆ": "Other",
  "เงินเดือน": "Salary", "รายได้เสริม": "Side income", "งาน": "Work", "การเงิน": "Money", "ความสัมพันธ์": "Relationships", "พัฒนาตัวเอง": "Growth", "อนาคต": "Future",
  "ส่วนตัว": "Personal", "วางแผนชีวิต": "Life planning", "ปี 2027": "Year 2027", "3 ปี": "3 years", "5 ปี": "5 years", "สักวันหนึ่ง": "Someday", "บาท": "THB",
};
const en = (v) => OLD[v] || v;
function migrate(s) {
  s.cats.forEach((c) => { c.name = en(c.name); });
  s.txns.forEach((t) => { t.cat = en(t.cat); });
  s.goals.forEach((g) => { g.area = en(g.area); g.horizon = en(g.horizon); g.unit = en(g.unit); });
  for (const c of Object.values(s.checkins)) c.emotions = (c.emotions || []).map(en);
  const budget = s.pages["fin:budget"];
  if (budget) s.pages["fin:budget"] = Object.fromEntries(Object.entries(budget).map(([k, v]) => [en(k), v]));
  return s;
}

const emptyState = () => ({
  version: 1,
  cats: [
    { id: "work", icon: "💼", name: "Work" },
    { id: "me", icon: "🌿", name: "Personal" },
    { id: "life", icon: "🧭", name: "Life planning" },
    { id: "money", icon: "💰", name: "Money" },
    { id: "future", icon: "🔭", name: "Future" },
  ],
  pages: {}, docs: [], entries: [], tasks: [], goals: [], habits: [], txns: [], checkins: {}, budget: 0, lastBackup: "",
});

// ---------- เครื่องมือ ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const nice = (s) => { const d = fromIso(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const baht = (n) => "฿" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const cat = (id) => S.cats.find((c) => c.id === id) || { icon: "📝", name: "Other" };
const options = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(t)}</option>`).join("");
const moodRow = (sel, act) => `<div class="moods">${MOODS.map((m, i) =>
  `<button type="button" data-act="${act}" data-v="${i + 1}" aria-pressed="${sel === i + 1}" >${dot(i + 1)}<small>${m}</small></button>`).join("")}</div>`;

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2200);
}

// ---------- Goals ----------
const METHODS = [["num", "Number"], ["steps", "Steps"], ["habit", "Habit count"]];
const num = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
// เป้าหมายรุ่นแรกเก็บแค่เปอร์เซ็นต์ แปลงเป็นแบบตัวเลขเต็ม 100 โดยไม่ทิ้งความคืบหน้าเดิม
function upgradeGoal(g) {
  if (g.method) return g;
  const { progress, ...rest } = g;
  return { ...rest, method: "num", target: 100, unit: "%", start: today(), due: "", autoSave: false, habitId: "",
    steps: [], logs: progress ? [{ id: uid(), date: today(), amount: progress }] : [] };
}
const inRange = (d, g) => d >= g.start && (!g.due || d <= g.due);
function goalStat(g) {
  let now = 0, total = 0;
  if (g.method === "steps") { total = g.steps.length; now = g.steps.filter((x) => x.done).length; }
  else if (g.method === "habit") { total = g.target; now = (S.habits.find((h) => h.id === g.habitId)?.days || []).filter((d) => inRange(d, g)).length; }
  else {
    total = g.target;
    now = g.logs.reduce((n, l) => n + l.amount, 0);
    if (g.autoSave) now += S.txns.filter((t) => t.type === "out" && t.cat === "Savings" && inRange(t.date, g)).reduce((n, t) => n + t.amount, 0);
  }
  const pct = total > 0 ? Math.min(100, Math.max(0, (now / total) * 100)) : 0;
  // เทียบกับเส้นตรงจากวันเริ่มถึงวันครบกำหนด ยอมให้ช้าได้ 5%
  let status = "", late = false, expected = null;
  if (pct >= 100) status = "Achieved";
  else if (today() < g.start) status = `Starts ${nice(g.start)}`;
  else if (g.due && today() > g.due) { status = "Overdue"; late = true; }
  else if (g.due) {
    expected = Math.min(100, ((fromIso(today()) - fromIso(g.start)) / Math.max(1, fromIso(g.due) - fromIso(g.start))) * 100);
    late = pct < expected - 5;
    status = late ? "Behind" : "On track";
  }
  return { now, total, pct, status, late, expected };
}

function habitSummary(h, week) {
  const done = week.filter((d) => h.days.includes(d)).length, target = h.perWeek || 7;
  return `Did ${done} of ${target} days${done >= target ? " · target reached" : ""}`;
}

function goalCard(g) {
  const st = goalStat(g), id = esc(g.id);
  const habit = S.habits.find((h) => h.id === g.habitId);
  const amount = g.method === "steps" ? `${st.now} of ${st.total} steps`
    : `${num(st.now)} / ${num(st.total)} ${esc(g.method === "habit" ? "times" : g.unit)}`;
  let body = "";
  if (g.method === "steps") {
    body = `${g.steps.map((x) => `<div class="row step"><input type="checkbox" data-change="step" data-id="${id}" data-v="${esc(x.id)}" ${x.done ? "checked" : ""} aria-label="Done ${esc(x.title)}">
      <div class="grow"><span class="${x.done ? "done" : ""}">${esc(x.title)}</span>${x.done && x.doneDate ? `<div class="muted">Done ${nice(x.doneDate)}</div>` : ""}</div>
      <button class="plain" data-act="del-step" data-id="${id}" data-v="${esc(x.id)}" aria-label="Delete step">${CLOSE}</button></div>`).join("")}
      <form data-form="goal-step" data-id="${id}"><div class="row"><input name="title" placeholder="Add a step" required><button>Add</button></div></form>`;
  } else if (g.method === "habit") {
    body = `<div class="muted">${habit ? `Counted from habit “${esc(habit.name)}”` : "The linked habit was deleted. Tap Edit to pick another."}</div>`;
  } else {
    const logs = [...g.logs].sort((a, b) => b.date.localeCompare(a.date));
    body = `<form data-form="goal-log" data-id="${id}"><div class="row">
      <input name="amount" type="number" step="0.01" inputmode="decimal" placeholder="Add amount" aria-label="Add amount" required><button>Log amount</button></div></form>
      ${g.autoSave ? `<div class="muted">Includes “Savings” entries within the goal period</div>` : ""}
      ${logs.length ? `<details data-goal="${id}" ${ui.openGoals.has(g.id) ? "open" : ""}><summary class="muted">History (${logs.length})</summary>
        ${logs.map((l) => `<div class="row"><div class="grow muted">${nice(l.date)}</div><span>${l.amount > 0 ? "+" : ""}${num(l.amount)}</span>
        <button class="plain" data-act="del-log" data-id="${id}" data-v="${esc(l.id)}" aria-label="Delete this amount">${CLOSE}</button></div>`).join("")}</details>` : ""}`;
  }
  return `<section class="card goal">
    <div class="row"><div class="grow"><b>${esc(g.title)}</b></div><button class="plain" data-act="edit-goal" data-id="${id}">Edit</button></div>
    <div class="muted">${esc(g.area)} · ${esc(g.horizon)}${g.due ? ` · Due ${nice(g.due)}` : ""}</div>
    <div class="row between"><span>${amount}</span><span class="${st.late ? "bad" : "muted"}">${st.status} ${Math.round(st.pct)}%</span></div>
    <div class="bar"><i style="width:${st.pct}%"></i></div>
    ${st.expected !== null ? `<div class="muted">On schedule you would be at ${Math.round(st.expected)}%</div>` : ""}
    <div class="goal-body">${body}</div></section>`;
}

// ---------- ที่เก็บข้อมูล (IndexedDB ในเครื่อง) ----------
let S = emptyState();
let db = null;

function openDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("planner2027", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function readState() {
  return new Promise((resolve, reject) => {
    const r = db.transaction("kv").objectStore("kv").get("state");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function save() {
  if (!db) return toast("Can't save on this device. Please export a backup.");
  const tx = db.transaction("kv", "readwrite");
  tx.objectStore("kv").put(S, "state");
  tx.onabort = tx.onerror = () => toast("Saving failed");
}

// ---------- สถานะหน้าจอ ----------
const ui = {
  tab: "today", filter: "all", query: "", entryId: null,
  year: 2027, day: today().startsWith("2027") ? today() : "2027-01-01",
  month: today().slice(0, 7), openGoals: new Set(),
};

// ---------- ส่วนประกอบ ----------
const entryLocked = (e) => e.openOn && e.openOn > today();

function entryItem(e) {
  const c = cat(e.cat);
  return `<button class="entry ${ui.entryId === e.id ? "selected" : ""}" data-act="open-entry" data-id="${esc(e.id)}">
    <div class="muted">${dot(e.mood)} ${esc(c.name)} · ${nice(e.date)} ${e.star ? "★" : ""}</div>
    ${entryLocked(e) ? `<p>Letter to the future, opens ${nice(e.openOn)}</p>`
      : `${e.title ? `<b>${esc(e.title)}</b>` : ""}<p>${esc(e.body)}</p>`}
  </button>`;
}
const entryList = (list, empty) => list.length ? `<div class="list">${list.map(entryItem).join("")}</div>` : `<div class="muted">${empty}</div>`;
const sortedEntries = () => [...S.entries].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);

function taskRows(list, empty) {
  if (!list.length) return `<div class="muted">${empty}</div>`;
  return `<div class="list">${list.map((t) => `<div class="row">
    <input type="checkbox" data-change="task" data-id="${esc(t.id)}" ${t.done ? "checked" : ""} aria-label="Done ${esc(t.title)}">
    <div class="grow"><span class="${t.done ? "done" : ""}">${esc(t.title)}</span>
      <div class="muted ${!t.done && t.date < today() ? "bad" : ""}">${esc(cat(t.cat).name)} · ${nice(t.date)}</div></div>
    <button class="plain" data-act="del" data-kind="tasks" data-id="${esc(t.id)}" aria-label="Delete">${CLOSE}</button>
  </div>`).join("")}</div>`;
}

// ---------- หน้าต่าง ๆ ----------
const views = {
  today() {
    const d = today();
    const weekCount = (h) => h.days.filter((x) => x >= weekStart(d) && x <= addDays(weekStart(d), 6)).length;
    const ci = S.checkins[d] || { emotions: [] };
    const tasks = S.tasks.filter((t) => t.date === d || (!t.done && t.date < d));
    const hasData = S.entries.length || S.tasks.length || S.txns.length || S.goals.length || S.docs.length || Object.keys(S.pages).length;
    const stale = hasData && (!S.lastBackup || (fromIso(d) - fromIso(S.lastBackup)) / 864e5 >= 7);
    return `<div class="head"><div><h1>Today</h1><div class="muted">${nice(d)}</div></div></div>
    <div class="cols"><div class="col">
      <section class="card"><h2>How are you feeling today?</h2>${moodRow(ci.mood, "mood")}
        <div class="emotions">${EMOTIONS.map((e) =>
          `<button data-act="emotion" data-v="${e}" aria-pressed="${ci.emotions.includes(e)}">${e}</button>`).join("")}</div></section>
      ${fields(`day:${d}`, DAY.top)}
      <button data-act="p-open" data-v="${d}">Open today's plan</button>
      <section class="card"><h2>Today's tasks</h2>${taskRows(tasks, "No tasks yet. Tap ＋ to add one")}</section>
    </div><div class="col">
      <section class="card"><h2>Today's habits</h2>${S.habits.length ? S.habits.map((h) => `<button class="habit-today" data-act="habit" data-id="${esc(h.id)}" data-v="${d}" aria-pressed="${h.days.includes(d)}">
        <i></i><span>${esc(h.name)}</span><small>${weekCount(h)}/${h.perWeek || 7} this week</small></button>`).join("")
        : `<div class="muted">No habits yet</div><button data-act="tab" data-v="habits">Add a habit</button>`}</section>
      <section class="card"><h2>Quick note</h2><form data-form="quick">
        <textarea name="body" data-draft="quick" placeholder="What's on your mind…" required></textarea>
        <div class="row"><select name="cat">${options(S.cats.map((c) => [c.id, c.name]), "me")}</select>
        <button class="primary">Save</button></div></form></section>
      <section class="card"><h2>Latest notes</h2>${entryList(sortedEntries().filter((e) => e.date <= d).slice(0, 3),"No notes yet. Write your first one.")}</section>
      ${!hasData ? `<section class="card"><h2>Want to see it with data?</h2><button data-act="sample">Load sample data</button>
        <div class="muted">You can remove it later in More → Settings and backup</div></section>` : ""}
      ${stale ? `<section class="card"><div class="muted">No backup in the last 7 days</div><button data-act="export">Back up now</button></section>` : ""}
    </div></div>`;
  },

  notes() {
    return `<div class="head"><h1>Notes</h1></div>
    <div class="chips" style="margin-bottom:10px">${[{ id: "all", name: "All" }, ...S.cats].map((c) =>
      `<button data-act="filter" data-v="${esc(c.id)}" aria-pressed="${ui.filter === c.id}">${esc(c.name)}</button>`).join("")}</div>
    <input type="search" data-input="query" placeholder="Search words or #tag" value="${esc(ui.query)}" style="margin-bottom:12px">
    <div id="results">${views.results()}</div>`;
  },

  results() {
    const q = ui.query.trim().toLowerCase().replace(/^#/, "");
    const list = sortedEntries().filter((e) =>
      (ui.filter === "all" || e.cat === ui.filter) &&
      (!q || (!entryLocked(e) && [e.title, e.body, ...e.tags].join(" ").toLowerCase().includes(q))));
    const sel = list.find((e) => e.id === ui.entryId) || list[0];
    const wide = matchMedia("(min-width: 640px)").matches;
    return `<div class="cols"><section class="card">${entryList(list, "No notes found")}</section>
      ${wide && sel ? `<section class="card">${entryDetail(sel)}</section>` : ""}</div>`;
  },

  calendar() {
    const y = ui.year;
    // อารมณ์ของแต่ละวัน: ใช้เช็กอินก่อน ถ้าไม่มีใช้ค่าเฉลี่ยจากบันทึก
    const sums = {}, noted = new Set();
    for (const e of S.entries) {
      noted.add(e.date);
      if (e.mood) { const s = (sums[e.date] ||= [0, 0]); s[0] += e.mood; s[1]++; }
    }
    const moodOf = (d) => S.checkins[d]?.mood || (sums[d] ? Math.round(sums[d][0] / sums[d][1]) : 0);
    const monthAvg = [];
    const months = MONTHS.map((name, m) => {
      const len = new Date(y, m + 1, 0).getDate();
      let cells = "<span></span>".repeat(new Date(y, m, 1).getDay()), total = 0, n = 0;
      for (let i = 1; i <= len; i++) {
        const d = `${y}-${pad(m + 1)}-${pad(i)}`, mood = moodOf(d);
        if (mood) { total += mood; n++; }
        cells += `<button class="${noted.has(d) ? "note" : ""} ${d === today() ? "today" : ""} ${d === ui.day ? "sel" : ""}"
          ${mood ? `data-m="${mood}"` : ""} data-act="day" data-v="${d}" aria-label="${nice(d)}">${i}</button>`;
      }
      monthAvg.push(n ? total / n : 0);
      return `<div class="month"><h3>${name}</h3><div class="grid7">${cells}</div></div>`;
    }).join("");
    const dayEntries = S.entries.filter((e) => e.date === ui.day);
    const ci = S.checkins[ui.day];
    return `<div class="head"><h1>Year ${y}</h1><div class="row">
      <button data-act="year" data-v="-1" aria-label="Previous year">${PREV}</button><button data-act="year" data-v="1" aria-label="Next year">${NEXT}</button></div></div>
    <div class="cols">
      <section class="card"><div class="year">${months}</div></section>
      <div class="col">
        <section class="card"><h2>${nice(ui.day)}</h2>
          ${moodOf(ui.day) ? `<div>${dot(moodOf(ui.day))} ${MOODS[moodOf(ui.day) - 1]} ${esc((ci?.emotions || []).join(", "))}</div>` : ""}
          ${entryList(dayEntries, "No notes on this day")}
          ${taskRows(S.tasks.filter((t) => t.date === ui.day), "")}
          <div class="chips" style="margin-top:10px"><button data-act="new-entry" data-date="${ui.day}">+ Note</button>
          <button data-act="new-task" data-date="${ui.day}">+ Task</button>
          <button data-act="p-open" data-v="${ui.day}">Open day page</button></div></section>
        <section class="card"><h2>Average mood by month</h2>
          <div class="chart">${monthAvg.map((v, i) => `<i style="height:${v * 20}%;${v ? `background:var(--m${Math.round(v)})` : ""}" title="${MONTHS[i]} ${v ? v.toFixed(1) : "-"}"></i>`).join("")}</div>
          <div class="row muted" style="justify-content:space-between"><span>Jan</span><span>Dec</span></div></section>
      </div>
    </div>`;
  },

  goals() {
    return `<div class="head"><h1>Goals</h1></div>
    <div class="cols">
      ${S.goals.length ? S.goals.map(goalCard).join("") : `<section class="card"><div class="muted">No goals yet</div></section>`}
      <button data-act="new-goal">+ Goals</button>
    </div>`;
  },

  habits() {
    const start = weekStart(today()), week = [...Array(7)].map((_, i) => addDays(start, i)); // อาทิตย์ถึงเสาร์ของสัปดาห์นี้
    return `<div class="head"><div><h1>Habits</h1><div class="muted">This week, ${shortDate(week[0])} – ${shortDate(week[6])}. Tap the days you did it.</div></div></div>
    <div class="cols">
      ${S.habits.map((h) => `<section class="card"><div class="row"><div class="grow"><b>${esc(h.name)}</b></div>
          <button class="plain" data-act="del" data-kind="habits" data-id="${esc(h.id)}" aria-label="Delete">${CLOSE}</button></div>
          <div class="row between habit-goal"><span class="muted">${habitSummary(h, week)}</span>
          <select data-change="per-week" data-id="${esc(h.id)}" aria-label="Weekly target">${options([1, 2, 3, 4, 5, 6, 7].map((n) => [String(n), `${n} ${n === 1 ? "day" : "days"}/week`]), String(h.perWeek || 7))}</select></div>
          <div class="week">${week.map((d) => `<button data-act="habit" data-id="${esc(h.id)}" data-v="${d}"
            aria-pressed="${h.days.includes(d)}" aria-label="${nice(d)}" class="${d === today() ? "today" : ""}" ${d > today() ? "disabled" : ""}>${DAYS[fromIso(d).getDay()]}</button>`).join("")}</div></section>`).join("")}
      <section class="card"><h2>Add a habit</h2>
        <form data-form="habit"><input name="name" placeholder="e.g. Exercise" required>
        <div class="muted">How many days a week?</div>
        <div class="nums" role="radiogroup" aria-label="Days per week">${[1, 2, 3, 4, 5, 6, 7].map((n) =>
          `<label><input type="radio" name="perWeek" value="${n}" ${n === 7 ? "checked" : ""}><span>${n}</span></label>`).join("")}</div>
        <button class="primary">Add</button></form></section>
    </div>`;
  },

  letters() {
    const letters = sortedEntries().filter((e) => e.openOn);
    return `<div class="head"><div><h1>Letters</h1><div class="muted">Write to your future self</div></div></div>
    <div class="cols"><section class="card">${entryList(letters, "Write to yourself and choose when to open it")}
      <button data-act="new-letter" style="margin-top:14px">+ Write a letter</button></section></div>`;
  },

  money() {
    const list = S.txns.filter((t) => t.date.startsWith(ui.month)).sort((a, b) => b.date.localeCompare(a.date));
    const sum = (f) => list.filter(f).reduce((n, t) => n + t.amount, 0);
    const income = sum((t) => t.type === "in"), out = sum((t) => t.type === "out");
    const saved = sum((t) => t.type === "out" && t.cat === "Savings");
    const spent = out - saved;
    const byCat = EXPENSE_CATS.map((c) => [c, sum((t) => t.type === "out" && t.cat === c)]).filter(([, v]) => v);
    const [y, m] = ui.month.split("-").map(Number);
    return `<div class="head"><h1>Money</h1><div class="row">
      <button data-act="month" data-v="-1" aria-label="Previous month">${PREV}</button><span>${MONTHS[m - 1]} ${y}</span>
      <button data-act="month" data-v="1" aria-label="Next month">${NEXT}</button></div></div>
    <div class="cols"><div class="col">
      <section class="card"><div class="stats">
        <div><span class="muted">Income</span><b class="good">${baht(income)}</b></div>
        <div><span class="muted">Spent</span><b class="bad">${baht(spent)}</b></div>
        <div><span class="muted">Saved</span><b>${baht(saved)}</b></div></div>
        <div class="muted" style="text-align:center;margin-top:8px">Balance ${baht(income - out)}</div></section>
      <section class="card"><h2>Monthly spending budget</h2>
        <form data-form="budget"><div class="row"><input name="budget" type="number" min="0" inputmode="decimal" value="${S.budget || ""}" placeholder="THB"><button>Set budget</button></div></form>
        ${S.budget ? `<div class="bar ${spent > S.budget ? "over" : ""}"><i style="width:${Math.min(100, spent / S.budget * 100)}%"></i></div>
          <div class="muted">${spent > S.budget ? `Over budget by ${baht(spent - S.budget)}` : `Left ${baht(S.budget - spent)}`}</div>` : ""}</section>
      <section class="card"><h2>Where it went</h2>${byCat.length ? byCat.map(([c, v]) => `<div class="row"><div class="grow">${c}</div>${baht(v)}</div>
        <div class="bar" style="margin-bottom:8px"><i style="width:${v / out * 100}%"></i></div>`).join("") : `<div class="muted">No expenses yet</div>`}</section>
    </div><div class="col">
      <section class="card"><h2>Transactions</h2>${list.length ? `<div class="list">${list.map((t) => `<div class="row">
        <div class="grow">${esc(t.note || t.cat)}<div class="muted">${esc(t.cat)} · ${nice(t.date)}</div></div>
        <b class="${t.type === "in" ? "good" : ""}">${t.type === "in" ? "+" : "−"}${baht(t.amount)}</b>
        <button class="plain" data-act="del" data-kind="txns" data-id="${esc(t.id)}" aria-label="Delete">${CLOSE}</button></div>`).join("")}</div>`
        : `<div class="muted">No transactions this month</div>`}
        <button data-act="new-txn" style="margin-top:10px">+ Income / expense</button></section>
    </div></div>`;
  },
};

function entryDetail(e) {
  const c = cat(e.cat);
  return `<div class="muted">${dot(e.mood)} ${esc(c.name)} · ${nice(e.date)}</div>
  ${entryLocked(e) ? `<p>This letter opens ${nice(e.openOn)}</p>`
    : `${e.title ? `<h2 style="margin-top:8px">${esc(e.title)}</h2>` : ""}<p class="pre">${esc(e.body)}</p>
       <div>${e.tags.map((t) => `<span class="tag">#${esc(t)}</span> `).join("")}</div>`}
  <div class="row" style="margin-top:12px">${entryLocked(e) ? "" : `<button data-act="edit-entry" data-id="${esc(e.id)}">Edit</button>`}
  <button data-act="del" data-kind="entries" data-id="${esc(e.id)}">Delete</button></div>`;
}

function render() {
  $("#nav").innerHTML = TABS.map(([id, icon, name]) =>
    `<button data-act="tab" data-v="${id}" ${(IN_MORE.includes(ui.tab) ? "more" : ui.tab) === id ? 'aria-current="page"' : ""}>${icon}${name}</button>`).join("");
  $("#main").innerHTML = (["goals", "habits", "letters"].includes(ui.tab) ? `<button class="plain" data-act="tab" data-v="more">‹ More</button>` : "") + views[ui.tab]();
  balance($("#main"));
  restoreDrafts($("#main"));
}
// กลุ่มไหนมีกล่องเป็นจำนวนคี่ ให้กล่องสุดท้ายกว้างเต็มแถว จะได้ไม่มีช่องโหว่ด้านขวา
function balance(root) {
  for (const grid of root.querySelectorAll(".cols")) {
    let run = [];
    const close = () => { if (run.length % 2) run.at(-1).classList.add("wide"); run = []; };
    for (const el of grid.children) {
      if (el.matches(".wide, .section, button")) close();
      else run.push(el);
    }
    close();
  }
}

// ---------- ร่างอัตโนมัติ: พับ/กางจอหรือปิดแอป ข้อความไม่หาย ----------
function restoreDrafts(root) {
  for (const el of root.querySelectorAll("[data-draft]")) {
    const v = localStorage.getItem("draft:" + el.dataset.draft);
    if (v !== null) el.value = v;
  }
}
const clearDraft = (key) => localStorage.removeItem("draft:" + key);

// ---------- แผ่นฟอร์ม ----------
const sheet = () => $("#sheet");
// ปฏิทินของแอปเอง: ช่องจริงเก็บค่า yyyy-mm-dd แบบซ่อน ส่วนที่เห็นคือปุ่มกับปฏิทินที่กางใต้ช่อง
function dateField(input) {
  const required = input.required, min = input.getAttribute("min") || "";
  input.type = "hidden";
  const button = document.createElement("button"), panel = document.createElement("div");
  button.type = "button";
  button.className = "datefield";
  button.setAttribute("aria-expanded", "false");
  input.after(button);
  panel.className = "picker";
  panel.hidden = true;
  // วางใต้แถวทั้งแถว ปฏิทินจะได้กว้างเต็มฟอร์ม
  (input.closest(".two") || input.closest("label")).after(panel);
  let view;

  const show = () => {
    const d = input.value && fromIso(input.value);
    button.textContent = d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "Select date";
  };
  const close = () => { panel.hidden = true; button.setAttribute("aria-expanded", "false"); };
  const pick = (value) => { input.value = value; show(); close(); };
  const draw = () => {
    const y = view.getFullYear(), m = view.getMonth(), count = new Date(y, m + 1, 0).getDate();
    const nav = (step, label, icon) => `<button type="button" data-step="${step}" aria-label="${label}">${icon}</button>`;
    let days = "<span></span>".repeat(new Date(y, m, 1).getDay());
    for (let n = 1; n <= count; n++) {
      const v = `${y}-${String(m + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`;
      days += `<button type="button" data-day="${v}" class="${v === today() ? "today" : ""}" aria-pressed="${v === input.value}" ${v < min ? "disabled" : ""}>${n}</button>`;
    }
    panel.innerHTML = `<div class="picker-head">${nav(-12, "Previous year", "«")}${nav(-1, "Previous month", PREV)}
      <b>${MONTHS[m]} ${y}</b>${nav(1, "Next month", NEXT)}${nav(12, "Next year", "»")}</div>
      <div class="picker-grid">${DAYS.map((d) => `<small>${d[0]}</small>`).join("")}${days}</div>
      <div class="two"><button type="button" data-day="${today()}" ${today() < min ? "disabled" : ""}>Today</button>
      <button type="button" data-day="" ${required ? "data-close" : ""}>${required ? "Close" : "Clear"}</button></div>`;
  };
  button.addEventListener("click", () => {
    if (!panel.hidden) return close();
    input.form.querySelectorAll(".picker").forEach((p) => { p.hidden = true; });
    input.form.querySelectorAll(".datefield").forEach((b) => b.setAttribute("aria-expanded", "false"));
    view = fromIso(input.value || today());
    view.setDate(1);
    draw();
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    panel.scrollIntoView({ block: "nearest" });
  });
  panel.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.step) { view.setMonth(view.getMonth() + Number(b.dataset.step)); draw(); }
    else if ("close" in b.dataset) close();
    else pick(b.dataset.day);
  });
  show();
}

function openSheet(title, html) {
  sheet().innerHTML = `<div class="head"><h2>${title}</h2><button type="button" data-act="close" aria-label="Close">${CLOSE}</button></div>${html}`;
  restoreDrafts(sheet());
  sheet().querySelectorAll('input[type="date"]').forEach(dateField);
  if (!sheet().open) sheet().showModal();
}
const closeSheet = () => sheet().close();

function entryForm({ id = "", date = today(), letter = false } = {}) {
  const e = S.entries.find((x) => x.id === id) ||
    { date, cat: letter ? "future" : (ui.filter !== "all" ? ui.filter : "me"), title: "", body: "", tags: [], mood: 0 };
  const isLetter = letter || !!e.openOn;
  const key = id || (isLetter ? "letter" : "new");
  openSheet(id ? "Edit note" : isLetter ? "Letter to the future" : "New note", `<form data-form="entry" data-id="${esc(id)}" data-key="${esc(key)}">
    <div class="two"><label>Category<select name="cat">${options(S.cats.map((c) => [c.id, c.name]), e.cat)}</select></label>
    <label>Date<input type="date" name="date" value="${e.date}" required></label></div>
    ${isLetter ? `<label>Opens on<input type="date" name="openOn" value="${e.openOn || "2027-12-31"}" min="${today()}" required></label>` : ""}
    <input name="title" data-draft="title:${esc(key)}" placeholder="Title (optional)" value="${esc(e.title)}">
    <textarea name="body" data-draft="body:${esc(key)}" placeholder="Write your story…" required>${esc(e.body)}</textarea>
    <input name="tags" placeholder="Tags, separated by spaces" value="${esc(e.tags.join(" "))}">
    <input type="hidden" name="mood" value="${e.mood || ""}">${moodRow(e.mood, "form-mood")}
    <label class="check"><input type="checkbox" name="star" ${e.star ? "checked" : ""}> ★ Highlight / an achievement to remember</label>
    <button class="primary">Save</button></form>`);
}

function taskForm(date = today()) {
  openSheet("New task", `<form data-form="task">
    <input name="title" placeholder="What needs doing?" required>
    <div class="two"><label>Category<select name="cat">${options(S.cats.map((c) => [c.id, c.name]), "work")}</select></label>
    <label>Due date<input type="date" name="date" value="${date}" required></label></div>
    <button class="primary">Add</button></form>`);
}

function txnForm() {
  openSheet("Income / expense", `<form data-form="txn">
    <div class="two"><label>Type<select name="type" data-change="txn-type"><option value="out">Expense</option><option value="in">Income</option></select></label>
    <label>Category<select name="cat">${options(EXPENSE_CATS.map((c) => [c, c]))}</select></label></div>
    <label>Amount<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></label>
    <input name="note" placeholder="Memo (optional)">
    <label>Date<input type="date" name="date" value="${today()}" required></label>
    <button class="primary">Save</button></form>`);
}

function goalForm(id = "") {
  const g = S.goals.find((x) => x.id === id) ||
    { title: "", area: AREAS[0], horizon: "Year 2027", method: "num", target: "", unit: "THB", start: "2027-01-01", due: "2027-12-31", autoSave: false, habitId: "" };
  openSheet(id ? "Edit goal" : "New goal", `<form data-form="goal" data-id="${esc(id)}">
    <input name="title" placeholder="What do you want to achieve?" value="${esc(g.title)}" required>
    <div class="two"><label>Area<select name="area">${options(AREAS.map((a) => [a, a]), g.area)}</select></label>
    <label>Horizon<select name="horizon">${options(["Year 2027", "3 years", "5 years", "Someday"].map((a) => [a, a]), g.horizon)}</select></label></div>
    <div class="two"><label>Start<input type="date" name="start" value="${g.start}" required></label>
    <label>Due (optional)<input type="date" name="due" value="${g.due}"></label></div>
    <label>Measure progress by<select name="method" data-change="method">${options(METHODS, g.method)}</select></label>
    <label data-for="num habit">Target<input name="target" type="number" min="0.01" step="0.01" inputmode="decimal" value="${g.target || ""}"></label>
    <label data-for="num">Unit<input name="unit" value="${esc(g.unit)}" placeholder="THB, books, km"></label>
    <label data-for="num" class="check"><input type="checkbox" name="autoSave" ${g.autoSave ? "checked" : ""}> Add “Savings” entries from Money automatically</label>
    <label data-for="habit">Habit to count<select name="habitId">${options([["", "— Choose a habit —"], ...S.habits.map((h) => [h.id, h.name])], g.habitId)}</select></label>
    <div data-for="habit" class="muted">Not listed? Add it in Habits first</div>
    <div data-for="steps" class="muted">Save, then add steps on the goal card</div>
    <button class="primary">Save</button>
    ${id ? `<button type="button" data-act="del" data-kind="goals" data-id="${esc(id)}">Delete goal</button>` : ""}</form>`);
  showMethod(sheet().querySelector("form"));
}
// แสดงและบังคับกรอกเฉพาะช่องของวิธีวัดที่เลือก
function showMethod(form) {
  const m = form.elements.method.value;
  for (const el of form.querySelectorAll("[data-for]")) el.hidden = !el.dataset.for.split(" ").includes(m);
  form.elements.target.required = m !== "steps";
  form.elements.target.disabled = m === "steps";
  form.elements.habitId.required = m === "habit";
}

function addMenu() {
  openSheet("Add something", `<div class="col">
    <button class="primary" data-act="new-entry">Write a note</button>
    <button data-act="new-task">Add a task</button>
    <button data-act="new-txn">Log income / expense</button>
    <button data-act="new-goal">Set a goal</button></div>`);
}

function settings() {
  openSheet("Settings", `<div class="col">
    <section class="card"><h2>Backup</h2><div class="muted">Your data stays on this device only. Backup files are not encrypted, so keep them safe.</div>
      <div class="row" style="margin-top:8px"><button data-act="export">Download backup</button></div>
      <label style="margin-top:8px">Import backup<input type="file" accept="application/json,.json" data-change="import"></label></section>
    <section class="card"><h2>Categories</h2>${S.cats.map((c) => `<div class="row" style="margin-bottom:6px">
      <input data-change="cat-name" data-id="${esc(c.id)}" value="${esc(c.name)}" aria-label="Category name">
      <button class="plain" data-act="del-cat" data-id="${esc(c.id)}" aria-label="Delete category">${CLOSE}</button></div>`).join("")}
      <form data-form="cat"><div class="row"><input name="name" placeholder="New category" required><button>Add</button></div></form></section>
    <section class="card"><h2>Data</h2><div class="row"><button data-act="sample">Load sample</button>
      <button data-act="clear-sample">Remove sample</button></div></section></div>`);
}

// ---------- ข้อมูลตัวอย่าง (ติด sample: true ไว้ลบออกได้) ----------
function addSample() {
  removeSample();
  const t = today(), x = () => ({ id: uid(), sample: true });
  const entry = (date, c, mood, title, body, tags = [], star = false) =>
    S.entries.push({ ...x(), created: Date.now(), date, cat: c, mood, title, body, tags, star });
  entry(t, "work", 4, "Wrapping up the year", "Sent the last piece of work for the year. Such a relief.", ["project"], true);
  entry(t, "life", 3, "Thinking about next year", "In 2027 I want regular sleep and more time for myself.", ["2027"]);
  entry("2027-01-02", "me", 5, "A new year", "(Sample) Morning walk in nice weather", ["Health"]);
  for (let i = 0; i < 90; i++) {
    const d = iso(new Date(2027, 0, 1 + i));
    if (!S.checkins[d]) S.checkins[d] = { mood: 1 + ((i * 7 + Math.floor(i / 5)) % 5), emotions: [], sample: true };
  }
  S.tasks.push({ ...x(), date: t, cat: "work", title: "Year-end summary", done: false },
    { ...x(), date: t, cat: "me", title: "Tidy my desk", done: true });
  const goal = (o) => S.goals.push({ ...x(), horizon: "Year 2027", method: "num", target: 0, unit: "", start: t, due: "2027-12-31",
    autoSave: false, habitId: "", logs: [], steps: [], ...o });
  goal({ title: "Emergency fund", area: "Money", target: 180000, unit: "THB", autoSave: true, logs: [{ id: uid(), date: t, amount: 40000 }] });
  goal({ title: "Trip to Japan", area: "Future", method: "steps", steps: ["Get a passport", "Save for flights", "Book a hotel"]
    .map((title, i) => ({ id: uid(), title, done: i === 0, doneDate: i === 0 ? t : "" })) });
  S.habits.push({ ...x(), name: "Drink 2 L of water", perWeek: 5, days: [t] });
  const txn = (type, c, amount, note) => S.txns.push({ ...x(), date: t, type, cat: c, amount, note });
  txn("in", "Salary", 35000, "Salary"); txn("out", "Food", 180, "Lunch");
  txn("out", "Home & bills", 7500, "Rent"); txn("out", "Savings", 5000, "Savings");
  save(); render(); toast("Sample data added");
}
function removeSample() {
  for (const k of ["entries", "tasks", "goals", "habits", "txns"]) S[k] = S[k].filter((i) => !i.sample);
  for (const [d, c] of Object.entries(S.checkins)) if (c.sample) delete S.checkins[d];
}

// ---------- สำรอง / นำเข้า ----------
function exportData() {
  S.lastBackup = today(); save();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }));
  a.download = `planner-backup-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  render();
}
// หน้ากรอกมีได้แค่ข้อความ จริง/เท็จ รายการ และออบเจกต์ธรรมดา
function cleanValue(v, depth = 0) {
  if (typeof v === "boolean") return v;
  if (typeof v !== "object" || v === null) return String(v ?? "");
  if (depth > 5) return "";
  if (Array.isArray(v)) return v.map((x) => cleanValue(x, depth + 1));
  return Object.fromEntries(Object.entries(v).filter(([k]) => !["__proto__", "constructor", "prototype"].includes(k)).map(([k, x]) => [k, cleanValue(x, depth + 1)]));
}
// รับเฉพาะโครงสร้างที่รู้จัก กันไฟล์ผิดทำแอปพังหรือแทรกโค้ด
function cleanImport(raw) {
  if (!raw || raw.version !== 1 || !["cats", "entries", "tasks", "goals", "habits", "txns"].every((k) => Array.isArray(raw[k]))) throw new Error("bad");
  const str = (v) => String(v ?? ""), date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : today());
  const mood = (v) => ([1, 2, 3, 4, 5].includes(v) ? v : 0);
  const base = (i) => ({ id: str(i.id) || uid(), sample: !!i.sample });
  const s = emptyState();
  s.cats = raw.cats.map((c) => ({ id: str(c.id), icon: esc(str(c.icon).slice(0, 4)), name: str(c.name) }));
  s.entries = raw.entries.map((e) => ({ ...base(e), created: Number(e.created) || 0, date: date(e.date), cat: str(e.cat), mood: mood(e.mood),
    title: str(e.title), body: str(e.body), tags: (Array.isArray(e.tags) ? e.tags : []).map(str), star: !!e.star,
    openOn: e.openOn ? date(e.openOn) : "" }));
  s.tasks = raw.tasks.map((t) => ({ ...base(t), date: date(t.date), cat: str(t.cat), title: str(t.title), done: !!t.done }));
  const list = (v) => (Array.isArray(v) ? v : []);
  s.goals = raw.goals.map(upgradeGoal).map((g) => ({ ...base(g), title: str(g.title), area: str(g.area), horizon: str(g.horizon),
    method: METHODS.some(([m]) => m === g.method) ? g.method : "num", target: Number(g.target) || 0, unit: str(g.unit),
    start: date(g.start), due: g.due ? date(g.due) : "", autoSave: !!g.autoSave, habitId: str(g.habitId),
    logs: list(g.logs).map((l) => ({ id: str(l.id) || uid(), date: date(l.date), amount: Number(l.amount) || 0 })),
    steps: list(g.steps).map((x) => ({ id: str(x.id) || uid(), title: str(x.title), done: !!x.done, doneDate: x.doneDate ? date(x.doneDate) : "" })) }));
  s.habits = raw.habits.map((h) => ({ ...base(h), name: str(h.name), perWeek: [1, 2, 3, 4, 5, 6, 7].includes(h.perWeek) ? h.perWeek : 7, days: (Array.isArray(h.days) ? h.days : []).map(date) }));
  s.txns = raw.txns.map((t) => ({ ...base(t), date: date(t.date), type: t.type === "in" ? "in" : "out", cat: str(t.cat), amount: Number(t.amount) || 0, note: str(t.note) }));
  for (const [d, c] of Object.entries(raw.checkins || {}))
    s.checkins[date(d)] = { mood: mood(c.mood), emotions: (c.emotions || []).map(en).filter((x) => EMOTIONS.includes(x)), sample: !!c.sample };
  s.pages = cleanValue(raw.pages || {});
  s.docs = list(raw.docs).map((d) => ({ id: str(d.id) || uid(), tpl: str(d.tpl), date: date(d.date) }));
  s.budget = Number(raw.budget) || 0;
  s.lastBackup = raw.lastBackup ? date(raw.lastBackup) : "";
  return migrate(s);
}

// ---------- เหตุการณ์ ----------
const actions = {
  tab: (v) => { ui.tab = v; scrollTo(0, 0); },
  mood: (v) => { const c = (S.checkins[today()] ||= { emotions: [] }); c.mood = +v; delete c.sample; save(); },
  emotion: (v) => {
    const c = (S.checkins[today()] ||= { emotions: [] });
    c.emotions = c.emotions.includes(v) ? c.emotions.filter((x) => x !== v) : [...c.emotions, v];
    delete c.sample; save();
  },
  filter: (v) => { ui.filter = v; ui.entryId = null; },
  year: (v) => { ui.year += +v; ui.day = ui.cursor = `${ui.year}-01-01`; },
  day: (v) => { ui.day = v; },
  month: (v) => { const [y, m] = ui.month.split("-").map(Number); ui.month = iso(new Date(y, m - 1 + +v, 1)).slice(0, 7); },
  "del-step": (v, el) => {
    if (!confirm("Delete this step?")) return;
    const g = S.goals.find((x) => x.id === el.dataset.id); g.steps = g.steps.filter((x) => x.id !== v); save();
  },
  "del-log": (v, el) => {
    if (!confirm("Delete this amount?")) return;
    const g = S.goals.find((x) => x.id === el.dataset.id); g.logs = g.logs.filter((x) => x.id !== v); save();
  },
  habit: (v, el) => {
    const h = S.habits.find((x) => x.id === el.dataset.id);
    h.days = h.days.includes(v) ? h.days.filter((d) => d !== v) : [...h.days, v]; save();
  },
  del: (_, el) => {
    if (!confirm("Delete this item? This can't be undone")) return;
    S[el.dataset.kind] = S[el.dataset.kind].filter((x) => x.id !== el.dataset.id);
    save(); closeSheet();
  },
};

document.addEventListener("click", (ev) => {
  if (ev.target === sheet()) return closeSheet();
  const el = ev.target.closest("[data-act]");
  if (!el) return;
  const { act, v, id, date } = el.dataset;
  if (actions[act]) { actions[act](v, el); return render(); }
  if (act === "close") closeSheet();
  if (act === "settings") settings();
  if (act === "new-entry") entryForm({ date: date || today() });
  if (act === "new-letter") entryForm({ letter: true });
  if (act === "new-task") taskForm(date);
  if (act === "new-txn") txnForm();
  if (act === "new-goal") goalForm();
  if (act === "edit-goal") goalForm(id);
  if (act === "edit-entry") entryForm({ id });
  if (act === "open-entry") {
    ui.entryId = id;
    const e = S.entries.find((x) => x.id === id);
    if (ui.tab === "notes" && matchMedia("(min-width: 640px)").matches) render();
    else openSheet("Note", entryDetail(e));
  }
  if (act === "form-mood") {
    const input = el.closest("form").elements.mood;
    input.value = input.value === v ? "" : v;
    for (const b of el.parentElement.children) b.setAttribute("aria-pressed", b.dataset.v === input.value);
  }
  if (act === "sample") { closeSheet(); addSample(); }
  if (act === "clear-sample") { removeSample(); save(); closeSheet(); render(); toast("Sample data removed"); }
  if (act === "export") exportData();
  if (act === "del-cat") {
    if (S.cats.length === 1) return toast("You need at least one category");
    if (!confirm("Delete this category? Its notes will be kept")) return;
    S.cats = S.cats.filter((c) => c.id !== id); ui.filter = "all"; save(); render(); settings();
  }
});
$("#fab").addEventListener("click", addMenu);

document.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const form = ev.target, f = Object.fromEntries(new FormData(form)), kind = form.dataset.form;
  if (!kind) return; // ฟอร์มของ planner.js จัดการเอง
  if (kind === "quick") {
    if (!f.body.trim()) return;
    S.entries.push({ id: uid(), created: Date.now(), date: today(), cat: f.cat, title: "", body: f.body.trim(), tags: [], mood: S.checkins[today()]?.mood || 0 });
    clearDraft("quick");
  }
  if (kind === "entry") {
    const old = S.entries.find((e) => e.id === form.dataset.id);
    const data = { cat: f.cat, date: f.date, openOn: f.openOn || "", title: f.title.trim(), body: f.body.trim(),
      tags: f.tags.split(/\s+/).map((t) => t.replace(/^#/, "")).filter(Boolean), mood: +f.mood || 0, star: !!f.star };
    if (!data.body) return;
    if (old) Object.assign(old, data, { sample: false });
    else S.entries.push({ id: uid(), created: Date.now(), ...data });
    clearDraft("title:" + form.dataset.key); clearDraft("body:" + form.dataset.key);
  }
  if (kind === "task") S.tasks.push({ id: uid(), title: f.title.trim(), cat: f.cat, date: f.date, done: false });
  if (kind === "txn") { S.txns.push({ id: uid(), type: f.type, cat: f.cat, amount: Number(f.amount), note: f.note.trim(), date: f.date }); ui.month = f.date.slice(0, 7); }
  if (kind === "goal") {
    if (f.due && f.due < f.start) return toast("Due date can't be before the start date");
    const old = S.goals.find((g) => g.id === form.dataset.id);
    const data = { title: f.title.trim(), area: f.area, horizon: f.horizon, method: f.method, start: f.start, due: f.due,
      target: Number(f.target) || old?.target || 0, unit: f.unit.trim(), autoSave: !!f.autoSave, habitId: f.habitId };
    if (old) Object.assign(old, data, { sample: false });
    else S.goals.push({ id: uid(), ...data, logs: [], steps: [] });
  }
  if (kind === "goal-log" || kind === "goal-step") {
    const g = S.goals.find((x) => x.id === form.dataset.id);
    if (kind === "goal-log") { if (!Number(f.amount)) return; g.logs.push({ id: uid(), date: today(), amount: Number(f.amount) }); }
    else { if (!f.title.trim()) return; g.steps.push({ id: uid(), title: f.title.trim(), done: false, doneDate: "" }); }
    g.sample = false;
  }
  if (kind === "habit") S.habits.push({ id: uid(), name: f.name.trim(), perWeek: Number(f.perWeek) || 7, days: [] });
  if (kind === "budget") S.budget = Number(f.budget) || 0;
  if (kind === "cat") S.cats.push({ id: uid(), icon: "📝", name: f.name.trim() });
  save(); render();
  if (kind === "cat") return settings();
  closeSheet(); toast("Saved");
});

document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.dataset.draft) localStorage.setItem("draft:" + el.dataset.draft, el.value);
  if (el.dataset.input === "query") { ui.query = el.value; { $("#results").innerHTML = views.results(); balance($("#results")); } }
});

document.addEventListener("change", async (ev) => {
  const el = ev.target, kind = el.dataset.change;
  if (kind === "method") showMethod(el.form);
  if (kind === "step") {
    const x = S.goals.find((g) => g.id === el.dataset.id).steps.find((i) => i.id === el.dataset.v);
    x.done = el.checked; x.doneDate = el.checked ? today() : ""; save(); render();
  }
  if (kind === "per-week") { S.habits.find((h) => h.id === el.dataset.id).perWeek = Number(el.value); save(); render(); }
  if (kind === "task") { S.tasks.find((t) => t.id === el.dataset.id).done = el.checked; save(); render(); }
  if (kind === "txn-type") el.form.elements.cat.innerHTML = options((el.value === "in" ? INCOME_CATS : EXPENSE_CATS).map((c) => [c, c]));
  if (kind === "cat-name" && el.value.trim()) { S.cats.find((c) => c.id === el.dataset.id).name = el.value.trim(); save(); render(); }
  if (kind === "import" && el.files[0]) {
    try {
      const next = cleanImport(JSON.parse(await el.files[0].text()));
      if (!confirm("Replace all data on this device with this file?")) return;
      S = next; save(); closeSheet(); render(); toast("Imported");
    } catch { toast("Couldn't import this file"); }
  }
});

// จำว่าเปิดประวัติของเป้าไหนไว้ ไม่ให้ปิดเองตอนวาดหน้าใหม่
document.addEventListener("toggle", (ev) => {
  const id = ev.target.dataset?.goal;
  if (id) ui.openGoals[ev.target.open ? "add" : "delete"](id);
}, true);

// พับ/กางจอ: จัดหน้าใหม่ โดยไม่ปิดฟอร์มที่เปิดค้างอยู่
matchMedia("(min-width: 640px)").addEventListener("change", render);

addEventListener("DOMContentLoaded", async () => {
  try {
    db = await openDb();
    S = { ...emptyState(), ...(await readState()) };
    S.goals = S.goals.map(upgradeGoal);
    migrate(S);
  } catch { toast("Couldn't open storage"); }
  navigator.storage?.persist?.();
  render();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
});
