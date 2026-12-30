"use strict";
// แพลนเนอร์: วัน/สัปดาห์/เดือน/ไตรมาส/ปี, การเงินแบบละเอียด และคลังเทมเพลต
// ทุกหน้ากรอกใช้ตัวเดียวกัน: S.pages[คีย์หน้า][คีย์ช่อง] พิมพ์แล้วบันทึกเอง

// ---------- ตัวกรอกหน้า ----------
// ช่อง: [id, ชื่อ, ชนิด, ตัวเลือก]  ชนิด: text | short | check | table
const T = (id, label, rows = 3) => [id, label, "text", rows];
const I = (id, label) => [id, label, "short"];
const C = (id, label) => [id, label, "check"];
const G = (id, label, cols, rows) => [id, label, "table", { cols, rows }];

const page = (key) => S.pages[key] || {};
const setField = (key, id, value) => { (S.pages[key] ||= {})[id] = value; };
let saveTimer = null;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(flushSave, 300); }
function flushSave() { if (saveTimer !== null) { clearTimeout(saveTimer); saveTimer = null; save(); } }
addEventListener("pagehide", flushSave);
document.addEventListener("visibilitychange", () => { if (document.hidden) flushSave(); });

function field(key, [id, label, type, opt]) {
  const v = page(key)[id], at = `data-p="${esc(key)}" data-f="${esc(id)}"`;
  let body = "";
  if (type === "text") body = `<textarea ${at} rows="${opt}" aria-label="${esc(label)}">${esc(v)}</textarea>`;
  if (type === "short") body = `<input ${at} value="${esc(v)}" aria-label="${esc(label)}">`;
  if (type === "check") {
    body = (v || []).map((x, i) => `<div class="row item"><input type="checkbox" data-pdone ${at} data-r="${i}" ${x.d ? "checked" : ""} aria-label="Done">
      <input class="grow line ${x.d ? "done" : ""}" ${at} data-r="${i}" value="${esc(x.t)}" aria-label="${esc(label)}">
      <button class="plain" data-act="p-del" ${at} data-v="${i}" aria-label="Delete">${CLOSE}</button></div>`).join("") +
      `<form data-pform="check" ${at}><div class="row item"><input name="t" class="grow line" placeholder="Add an item…" aria-label="Add to ${esc(label)}" required><button>Add</button></div></form>`;
  }
  if (type === "table") {
    const rows = v || (opt.rows || []).map((r) => [r, ...Array(opt.cols.length - 1).fill("")]);
    body = `<div class="scroll ${opt.cols.length > 2 ? "stack" : ""}"><table style="min-width:${opt.cols.length * 96}px"><thead><tr>${opt.cols.map((c) => `<th>${esc(c)}</th>`).join("")}<th></th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr>${opt.cols.map((c, j) => `<td data-label="${esc(c)}" class="${j && j === opt.cols.length - 1 && opt.cols.length % 2 === 0 ? "full" : ""}"><input class="line" ${at} data-r="${i}" data-c="${j}" value="${esc(r[j])}" aria-label="${esc(c)} row ${i + 1}"></td>`).join("")}
      <td><button class="plain" data-act="p-del" ${at} data-v="${i}" aria-label="Delete row">${CLOSE}</button></td></tr>`).join("")}</tbody></table></div>
      <button class="add-row" data-act="p-row" ${at}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add item</span></button>`;
  }
  return `<section class="card ${type === "table" ? "wide" : ""}"><h2>${esc(label)}</h2>${body}</section>`;
}
const fields = (key, list) => list.map((f) => field(key, f)).join("");
const section = (title) => `<h3 class="section wide">${title}</h3>`;

// ค่าปัจจุบันของตาราง (รวมแถวเริ่มต้นที่ยังไม่เคยบันทึก)
function specOf(key, id) { return (SPECS(key) || []).find((f) => f[0] === id); }
function tableRows(key, id) {
  const spec = specOf(key, id), v = page(key)[id];
  if (v) return v;
  return (spec?.[3].rows || []).map((r) => [r, ...Array(spec[3].cols.length - 1).fill("")]);
}

// ---------- Date ----------
const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n) => { const d = fromIso(s); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1)); };
const weekStart = (s) => addDays(s, -fromIso(s).getDay()); // สัปดาห์เริ่มวันอาทิตย์
const summaryHead = `<div class="summary-head"><h2>Summary</h2><button type="button" data-act="p-refresh" aria-label="Recalculate" title="Recalculate"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5"/></svg></button></div>`;
const shortDate = (s) => `${fromIso(s).getDate()} ${MONTHS[fromIso(s).getMonth()]}`;
const HOURS = Array.from({ length: 16 }, (_, i) => `${pad(i + 6)}:00`);

// ---------- โครงหน้าแต่ละช่วงเวลา ----------
const DAY = {
  top: [C("top", "3 top priorities today")],
};
const WEEK = {
  plan: [C("top", "3 top priorities this week"), C("todo", "To do")],
  reflect: [T("good", "What went well this week?"), T("hard", "What was hard?"), T("next", "Next week I will…"), T("notes", "Weekly notes")],
};
const MONTH = {
  plan: [C("goals", "Goals this month"), T("focus", "Focus and priorities"), C("remind", "Reminders"), T("notes", "Notes", 4)],
  reflect: [T("high", "Month highlights"), T("learn", "What did I learn?"), T("proud", "What am I proud of?"), T("letgo", "What do I want to let go?"),
    T("grateful", "What am I grateful for?"), T("next", "Intentions for next month")],
  money: [T("moneyWin", "Money wins"), T("moneyNext", "Next month with money I will…")],
};
const QUARTER = {
  plan: [C("goals", "Goals this quarter"), G("projects", "Projects and milestones", ["Project", "Milestone", "Due", "Status"])],
  reflect: [T("done", "What got done"), T("stuck", "What got stuck"), T("next", "What to change next quarter")],
};
const YEAR_PAGES = {
  lookback: ["Looking back at last year", [T("proud", "What am I proud of?"), T("hard", "The hardest part"), T("learn", "What did I learn?"),
    T("surprise", "Biggest surprise"), T("keep", "Keep doing"), T("letgo", "Let go of"), I("line", "The year in one sentence")]],
  intent: ["Intentions for the year", [C("list", "Intentions"), T("more", "Do more of"), T("less", "Do less of"), T("notes", "Notes", 5)]],
  areas: ["Life areas", [I("one", "Number one goal of the year"), C("work", "Work and career"), C("money", "Money"), C("health", "Health and body"),
    C("love", "Relationships"), C("grow", "Growth and learning"), C("fun", "Fun and adventure")]],
  roadmap: ["Year roadmap", [G("map", "Goals by month", ["Goal", ...MONTHS]), T("top", "What matters most this year"), T("block", "What might get in the way")]],
  themes: ["Monthly themes", [G("list", "Theme, main goal and reward", ["Month", "Theme", "Main goal", "Reward"], MONTHS)]],
  vision: ["Vision board", [T("big", "Dream big", 3), T("places", "Places to go"), T("people", "Important people"), T("want", "Things I want"), T("words", "Words that inspire me"), T("why", "Why this matters")]],
  timeoff: ["Time off and trips", [I("have", "Leave days available"), G("trips", "Trips and holidays", ["Date", "Where / what", "Leave days", "Booked?"])]],
  dates: ["Important dates", [G("list", "Birthdays, events and deadlines", ["Date (yyyy-mm-dd)", "What"])]],
  review: ["Year-end review", [T("high", "Highlights"), T("proud", "What am I proud of?"), T("best", "Best moment"), T("learn", "Lesson"), T("letgo", "Leave behind with this year"), T("story", "The story of this year", 6)]],
};
function SPECS(key) {
  const [kind, id] = key.split(":");
  if (kind === "year") return YEAR_PAGES[id.split("|")[1]]?.[1];
  if (kind === "week") return [...WEEK.plan, ...WEEK.reflect];
  if (kind === "q") return [...QUARTER.plan, ...QUARTER.reflect];
  if (kind === "month") return [...MONTH.plan, ...MONTH.reflect, ...MONTH.money];
  if (kind === "doc") return tplOf(S.docs.find((d) => d.id === id)?.tpl)?.fields;
  if (kind === "fin") return FIN[id];
}

// ---------- หน้าแพลน ----------
Object.assign(ui, { mode: "day", cursor: today().startsWith("2027") ? today() : "2027-01-01", yearPage: "", money: "log", doc: "" });
const MODES = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["quarter", "Quarter"], ["year", "Year"]];
const chips = (list, sel, act) => `<div class="chips tabs">${list.map(([v, t]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${sel === v}">${t}</button>`).join("")}</div>`;
const stepper = (title, sub = "") => `<div class="head"><div><h1>${title}</h1>${sub ? `<div class="muted">${sub}</div>` : ""}</div><div class="row">
  <button data-act="p-step" data-v="-1" aria-label="Previous">${PREV}</button><button data-act="p-step" data-v="1" aria-label="Next">${NEXT}</button></div></div>`;
const dayLink = (d, text, cls = "") => `<button class="${cls}" data-act="p-open" data-v="${d}" aria-label="Open ${nice(d)}">${text}</button>`;

function moodPick(d) {
  return `<section class="card"><h2>Mood</h2>${moodRow(S.checkins[d]?.mood, "p-mood")}</section>`;
}

const planViews = {
  day() {
    const d = ui.cursor, key = `day:${d}`, p = page(key);
    return `${stepper(`${DAYS[fromIso(d).getDay()]} ${shortDate(d)}`, String(fromIso(d).getFullYear()))}
    <div class="cols"><div class="col">
      ${moodPick(d)}${fields(key, DAY.top)}
      <section class="card"><h2>Tasks</h2>${taskRows(S.tasks.filter((t) => t.date === d), "No tasks yet")}
        <div class="row" style="margin-top:10px"><button data-act="new-task" data-date="${d}">+ Task</button><button data-act="new-entry" data-date="${d}">+ Note</button></div></section>
      ${S.entries.some((e) => e.date === d) ? `<section class="card"><h2>Notes for this day</h2>${entryList(S.entries.filter((e) => e.date === d), "")}</section>` : ""}
    </div><div class="col">
      <section class="card"><h2>Schedule</h2>${HOURS.map((h) => `<label class="hour"><span>${h}</span><input class="line" data-p="${key}" data-f="h${h.slice(0, 2)}" value="${esc(p["h" + h.slice(0, 2)])}"></label>`).join("")}</section>
    </div></div>`;
  },

  week() {
    const start = weekStart(ui.cursor), days = [...Array(7)].map((_, i) => addDays(start, i));
    return `${stepper("Week", `${shortDate(start)} – ${shortDate(days[6])} ${fromIso(days[6]).getFullYear()}`)}
    <div class="cols">${section("Plan")}${fields(`week:${start}`, WEEK.plan)}${section("Days")}${days.map((d) => {
      const p = page(`day:${d}`);
      const lines = [
        ...(p.top || []).map((x) => `★ ${x.t}`),
        ...HOURS.filter((h) => p["h" + h.slice(0, 2)]).map((h) => `${h} ${p["h" + h.slice(0, 2)]}`),
        ...S.tasks.filter((t) => t.date === d).map((t) => `${t.done ? "✓" : "○"} ${t.title}`),
      ];
      return `<section class="card">${dayLink(d, `${DAYS[fromIso(d).getDay()]} ${shortDate(d)}`, "plain daytitle")}
        ${lines.length ? lines.map((l) => `<div class="ellipsis">${esc(l)}</div>`).join("") : `<div class="muted">Free</div>`}</section>`;
    }).join("")}${section("Weekly reflect")}${fields(`week:${start}`, WEEK.reflect)}</div>`;
  },

  month() {
    const first = ui.cursor.slice(0, 7) + "-01", f = fromIso(first), y = f.getFullYear(), m = f.getMonth();
    const len = new Date(y, m + 1, 0).getDate(), key = `month:${first.slice(0, 7)}`;
    const days = [...Array(len)].map((_, i) => addDays(first, i));
    const dates = (page(`year:${y}|dates`).list || []).filter((r) => String(r[0]).startsWith(first.slice(0, 7)));
    const theme = (page(`year:${y}|themes`).list || [])[m];
    const cells = "<span></span>".repeat(f.getDay()) + days.map((d, i) => {
      const mood = S.checkins[d]?.mood;
      const n = S.tasks.filter((t) => t.date === d).length + dates.filter((r) => r[0] === d).length + S.entries.filter((e) => e.date === d).length;
      return dayLink(d, `<span>${i + 1}</span>${mood ? dot(mood) : ""}${n ? `<small>${n}</small>` : ""}`, d === today() ? "cell today" : "cell");
    }).join("");
    return `${stepper(`${MONTHS[m]} ${y}`, theme && (theme[1] || theme[2]) ? esc([theme[1], theme[2]].filter(Boolean).join(" · ")) : "")}
    <div class="cols">${section("Calendar")}<section class="card wide"><div class="cal">${DAYS.map((d) => `<b>${d}</b>`).join("")}${cells}</div>
      ${dates.map((r) => `<div class="muted">${esc(shortDate(/^\d{4}-\d\d-\d\d$/.test(r[0]) ? r[0] : first))} · ${esc(r[1])}</div>`).join("")}</section>
      ${section("Plan")}${fields(key, MONTH.plan)}
      ${section("Habits")}<section class="card wide"><h2>Habits this month</h2>${S.habits.length ? `<div class="habits">${S.habits.map((h) => `<div><div class="muted">${esc(h.name)} · ${days.filter((d) => h.days.includes(d)).length} days</div>
        <div class="grid7 mini">${"<span></span>".repeat(f.getDay())}${days.map((d, i) => `<button data-act="habit" data-id="${esc(h.id)}" data-v="${d}" aria-pressed="${h.days.includes(d)}" aria-label="${nice(d)}">${i + 1}</button>`).join("")}</div></div>`).join("")}</div>`
        : `<div class="muted">Add habits under More → Habits</div>`}</section>
      <details class="wide fold" ${ui.reflectOpen ? "open" : ""}><summary>Monthly reflect</summary><div class="cols">${fields(key, MONTH.reflect)}</div></details>
    </div>`;
  },

  quarter() {
    const f = fromIso(ui.cursor), q = Math.floor(f.getMonth() / 3), y = f.getFullYear();
    return `${stepper(`Quarter ${q + 1}`, `${MONTHS[q * 3]} – ${MONTHS[q * 3 + 2]} ${y}`)}
    <div class="chips tabs">${[0, 1, 2].map((i) => `<button data-act="p-month" data-v="${y}-${pad(q * 3 + i + 1)}-01">${MONTHS[q * 3 + i]}</button>`).join("")}</div>
    <div class="cols">${section("Plan")}${fields(`q:${y}-${q + 1}`, QUARTER.plan)}${section("Quarterly reflect")}${fields(`q:${y}-${q + 1}`, QUARTER.reflect)}</div>`;
  },

  year() {
    const y = fromIso(ui.cursor).getFullYear();
    if (ui.yearPage) {
      const back = `<button class="plain" data-act="p-year" data-v="">‹ Year overview</button>`;
      if (ui.yearPage === "pixels") { ui.year = y; return back + views.calendar(); }
      const [title, list] = YEAR_PAGES[ui.yearPage];
      return `${back}<div class="head"><h1>${title}</h1><span class="muted">${y}</span></div><div class="cols">${fields(`year:${y}|${ui.yearPage}`, list)}</div>`;
    }
    return `${stepper(`Year ${y}`)}${yearDashboard(y)}`;
  },
};

// เรียงตามช่วงของปี
const YEAR_MENU = [["Start the year", ["lookback", "vision", "intent", "areas", "roadmap", "themes"]],
  ["During the year", ["pixels", "dates", "timeoff"]], ["Close the year", ["review", "letters"]]];

function yearDashboard(y) {
  const p = `${y}-`, inY = (list) => list.filter((x) => x.date.startsWith(p));
  const moods = Object.entries(S.checkins).filter(([d, c]) => d.startsWith(p) && c.mood);
  const avg = (list) => (list.length ? list.reduce((n, [, c]) => n + c.mood, 0) / list.length : 0);
  const sum = (f) => inY(S.txns).filter(f).reduce((n, t) => n + t.amount, 0);
  const saving = (t) => t.type === "out" && t.cat === "Savings";
  const stats = [["Notes", inY(S.entries).length], ["Avg mood", moods.length ? avg(moods).toFixed(1) : "-"],
    ["Tasks done", inY(S.tasks).filter((t) => t.done).length], ["Habit check-offs", S.habits.reduce((n, h) => n + h.days.filter((d) => d.startsWith(p)).length, 0)],
    ["Income", baht(sum((t) => t.type === "in"))], ["Spent", baht(sum((t) => t.type === "out" && !saving(t)))], ["Savings", baht(sum(saving))],
    ["Goals achieved", `${S.goals.filter((g) => goalStat(g).pct >= 100).length}/${S.goals.length}`]];
  const months = MONTHS.map((name, m) => {
    const v = avg(moods.filter(([d]) => d.startsWith(`${p}${pad(m + 1)}`)));
    return `<button class="bar-month" data-act="p-month" data-v="${p}${pad(m + 1)}-01" aria-label="${name} ${y}">
      <span><i style="height:${v * 20}%;${v ? `background:var(--m${Math.round(v)})` : ""}"></i></span><small>${name[0]}</small></button>`;
  }).join("");
  const dates = (page(`year:${y}|dates`).list || []).filter((r) => String(r[0]).startsWith(p) && r[0] >= today()).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 4);
  const off = page(`year:${y}|timeoff`), trips = (off.trips || []).filter((r) => r[0] || r[1]);
  const used = trips.reduce((n, r) => n + money(r[2]), 0);
  const empty = (text) => `<div class="muted">${text}</div>`;
  const label = (id) => id === "pixels" ? "Mood calendar" : id === "letters" ? "Letters to the future" : YEAR_PAGES[id][0];
  return `<div class="cols">
    <section class="card wide"><div class="stats four">${stats.map(([k, v]) => `<div><span class="muted">${k}</span><b>${v}</b></div>`).join("")}</div></section>
    <section class="card"><h2>Mood by month</h2><div class="months">${months}</div></section>
    <section class="card"><h2>Goals</h2>${S.goals.length ? S.goals.slice(0, 4).map((g) => { const st = goalStat(g); return `<div class="mini-goal"><div class="row"><div class="grow">${esc(g.title)}</div>
      <span class="${st.late ? "bad" : "muted"}">${Math.round(st.pct)}%</span></div><div class="bar"><i style="width:${st.pct}%"></i></div></div>`; }).join("") : empty("No goals yet")}
      <button class="plain more" data-act="tab" data-v="goals">All goals</button></section>
    <section class="card"><h2>Coming up</h2>${dates.length ? dates.map((r) => `<div class="row"><div class="grow">${esc(r[1])}</div><span class="muted">${/^\d{4}-\d\d-\d\d$/.test(r[0]) ? shortDate(r[0]) : esc(r[0])}</span></div>`).join("") : empty("No upcoming dates")}</section>
    <section class="card"><h2>Time off and trips</h2>${off.have ? `<div>${num(money(off.have) - used)} of ${num(money(off.have))} leave days left</div>` : ""}
      ${trips.length ? trips.slice(0, 3).map((r) => `<div class="row"><div class="grow">${esc(r[1] || r[0])}</div><span class="muted">${esc(r[0])}</span></div>`).join("") : empty("No trips planned")}</section>
    ${YEAR_MENU.map(([title, ids]) => `${section(title)}<div class="menu wide">${ids.map((id) =>
      `<button data-act="${id === "letters" ? "tab" : "p-year"}" data-v="${id}">${label(id)}</button>`).join("")}</div>`).join("")}
  </div>`;
}

views.plan = () => chips(MODES, ui.mode, "p-mode") + planViews[ui.mode]();

// ---------- การเงินแบบละเอียด ----------
const FIN = {
  bills: [G("list", "Recurring bills and subscriptions", ["Item", "Due day", "Amount"])],
  debts: [G("list", "Debts", ["Lender / item", "Balance", "Interest %", "Monthly payment"])],
  assets: [G("list", "Savings and investments", ["Item", "Current value"], ["Cash / bank", "Funds / stocks", "Other"])],
};
const money = (v) => Number(String(v ?? "").replace(/[,฿\s]/g, "")) || 0;
const total = (key, col) => tableRows(key, "list").reduce((n, r) => n + money(r[col]), 0);
const logView = views.money;
const moneyViews = {
  log: () => logView() + `<div class="cols" style="margin-top:16px">${fields(`month:${ui.month}`, MONTH.money)}</div>`,
  budget() {
    const spent = (c) => S.txns.filter((t) => t.type === "out" && t.cat === c && t.date.startsWith(ui.month)).reduce((n, t) => n + t.amount, 0);
    const plan = page("fin:budget");
    const planned = EXPENSE_CATS.reduce((n, c) => n + money(plan[c]), 0), actual = EXPENSE_CATS.reduce((n, c) => n + spent(c), 0);
    const [y, m] = ui.month.split("-").map(Number);
    return `<div class="head"><h1>Budget by category</h1><div class="row"><button data-act="month" data-v="-1" aria-label="Previous month">${PREV}</button><span>${MONTHS[m - 1]} ${y}</span><button data-act="month" data-v="1" aria-label="Next month">${NEXT}</button></div></div>
    <section class="card">${summaryHead}<div class="stats">
      <div><span class="muted">Planned</span><b>${baht(planned)}</b></div><div><span class="muted">Actual</span><b>${baht(actual)}</b></div><div><span class="muted">Difference</span><b class="${actual > planned ? "bad" : "good"}">${baht(planned - actual)}</b></div></div></section>
    <section class="card" style="margin-top:16px"><div class="list">${EXPENSE_CATS.map((c) => { const s = spent(c), b = money(plan[c]); return `<div class="budget"><div class="row"><div class="grow">${c}</div>
      <input data-p="fin:budget" data-f="${c}" inputmode="decimal" value="${esc(plan[c])}" placeholder="Budget" aria-label="Budget ${c}"></div>
      <div class="muted ${b && s > b ? "bad" : ""}">Paid ${baht(s)}${b ? ` · ${s > b ? "Over" : "Left"} ${baht(Math.abs(b - s))}` : ""}</div></div>`; }).join("")}</div></section>`;
  },
  bills() {
    const rows = tableRows("fin:bills", "list").filter((r) => r[0]), paid = page(`fin:paid-${ui.month}`);
    const [y, m] = ui.month.split("-").map(Number);
    return `<div class="head"><h1>Bills</h1><div class="row"><button data-act="month" data-v="-1" aria-label="Previous month">${PREV}</button><span>${MONTHS[m - 1]} ${y}</span><button data-act="month" data-v="1" aria-label="Next month">${NEXT}</button></div></div>
    <div class="cols"><section class="card"><h2>Paid this month?</h2>${rows.length ? rows.map((r) => `<label class="check"><input type="checkbox" data-pflag data-p="fin:paid-${ui.month}" data-f="${esc(r[0])}" ${paid[r[0]] ? "checked" : ""}>
      <span class="grow ${paid[r[0]] ? "done" : ""}">${esc(r[0])}${r[1] ? ` · due on day ${esc(r[1])}` : ""}</span><span>${baht(money(r[2]))}</span></label>`).join("") : `<div class="muted">Add bills in the table first</div>`}
      <div class="muted">Total per month ${baht(total("fin:bills", 2))}</div></section>${fields("fin:bills", FIN.bills)}</div>`;
  },
  worth() {
    const have = total("fin:assets", 1), owe = total("fin:debts", 1);
    return `<div class="head"><h1>Net worth</h1></div><section class="card">${summaryHead}<div class="stats">
      <div><span class="muted">Assets</span><b>${baht(have)}</b></div><div><span class="muted">Debts</span><b>${baht(owe)}</b></div><div><span class="muted">Net</span><b class="${have < owe ? "bad" : "good"}">${baht(have - owe)}</b></div></div></section>
    <div class="cols" style="margin-top:16px">${fields("fin:assets", FIN.assets)}${fields("fin:debts", FIN.debts)}</div>`;
  },
};
views.money = () => chips([["log", "Log"], ["budget", "Budget"], ["bills", "Bills"], ["worth", "Net"]], ui.money, "p-money") + moneyViews[ui.money]();

// ---------- เพิ่มเติมและเทมเพลต ----------
// หน้า More แบบรายการโปร่ง ๆ: ไอคอนเส้นบาง ชื่อ คำอธิบายสั้น คั่นด้วยเส้นเดียว
const MORE_ICONS = {
  goals: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  habits: '<path d="M20 12a8 8 0 1 1-3-6.2M8.5 11.5l3.5 3.5 8-8"/>',
  letters: '<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>',
  templates: '<path d="M6 3h9l3 3v15H6zM9 10h6M9 14h6"/>',
  settings: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
};
const moreRow = (attrs, id, name, note) => `<button ${attrs}><svg viewBox="0 0 24 24" aria-hidden="true">${MORE_ICONS[id]}</svg>
  <span><b>${name}</b><small>${note}</small></span><i aria-hidden="true">›</i></button>`;
views.more = () => `<div class="head"><h1>More</h1></div><div class="more-list">
  ${[["goals", "Goals", "Track what you're working toward"], ["habits", "Habits", "Small things, every week"],
    ["letters", "Letters", "Write to your future self"], ["templates", "Forms & lists", "Meeting notes, wishlist and more"]]
    .map(([id, name, note]) => moreRow(`data-act="tab" data-v="${id}"`, id, name, note)).join("")}</div>
  <div class="more-list">${moreRow('data-act="settings"', "settings", "Settings", "Categories and backup")}</div>`;

const tplOf = (id) => TEMPLATES.find((t) => t.id === id);
views.templates = () => {
  const doc = S.docs.find((d) => d.id === ui.doc);
  if (doc) {
    const t = tplOf(doc.tpl);
    return `<button class="plain" data-act="p-doc" data-v="">‹ Forms & lists</button>
    <div class="head"><div><h1>${esc(t?.name)}</h1><div class="muted">${nice(doc.date)}</div></div>
    <button class="plain" data-act="p-docdel" data-v="${esc(doc.id)}">Delete this page</button></div>
    <div class="cols">${t ? fields(`doc:${doc.id}`, t.fields) : ""}</div>`;
  }
  const cats = [...new Set(TEMPLATES.map((t) => t.cat))];
  const mine = [...S.docs].reverse().filter((d) => tplOf(d.tpl));
  return `<button class="plain" data-act="tab" data-v="more">‹ More</button><div class="head"><h1>Forms & lists</h1></div>
  ${mine.length ? `<section class="card list" style="margin-bottom:16px"><h2>My pages</h2>${mine.map((d) => `<button class="entry" data-act="p-doc" data-v="${esc(d.id)}">${esc(tplOf(d.tpl)?.name)} <span class="muted">${nice(d.date)}</span></button>`).join("")}</section>` : ""}
  ${cats.map((c) => `<h3 class="menu-title">${c}</h3><div class="menu">${TEMPLATES.filter((t) => t.cat === c).map((t) => `<button data-act="p-new" data-v="${t.id}">${t.name}</button>`).join("")}</div>`).join("")}`;
};

// ---------- เหตุการณ์ ----------
Object.assign(actions, {
  "p-mode": (v) => { ui.mode = v; ui.yearPage = ""; if (v === "year" && ui.cursor < "2027") ui.cursor = "2027-01-01"; scrollTo(0, 0); },
  "p-step": (v) => {
    const n = +v;
    if (ui.mode === "day") ui.cursor = addDays(ui.cursor, n);
    if (ui.mode === "week") ui.cursor = addDays(ui.cursor, n * 7);
    if (ui.mode === "month") ui.cursor = addMonths(ui.cursor, n);
    if (ui.mode === "quarter") ui.cursor = addMonths(ui.cursor, n * 3);
    if (ui.mode === "year") ui.cursor = `${fromIso(ui.cursor).getFullYear() + n}-01-01`;
  },
  "p-open": (v) => { ui.cursor = v; ui.mode = "day"; ui.tab = "plan"; scrollTo(0, 0); },
  "p-month": (v) => { ui.cursor = v; ui.mode = "month"; },
  "p-year": (v) => { ui.yearPage = v; scrollTo(0, 0); },
  "p-money": (v) => { ui.money = v; },
  "p-refresh": () => { flushSave(); toast("Totals updated"); },
  "p-mood": (v) => { const c = (S.checkins[ui.cursor] ||= { emotions: [] }); c.mood = +v; delete c.sample; save(); },
  "p-doc": (v) => { ui.doc = v; scrollTo(0, 0); },
  "p-new": (v) => { const d = { id: uid(), tpl: v, date: today() }; S.docs.push(d); ui.doc = d.id; save(); scrollTo(0, 0); },
  "p-docdel": (v) => {
    if (!confirm("Delete this page? This can't be undone")) return;
    S.docs = S.docs.filter((d) => d.id !== v); delete S.pages[`doc:${v}`]; ui.doc = ""; save();
  },
  "p-row": (_, el) => {
    const { p, f } = el.dataset, rows = tableRows(p, f).map((r) => [...r]);
    rows.push(Array(specOf(p, f)[3].cols.length).fill("")); setField(p, f, rows); save();
  },
  "p-del": (v, el) => {
    const { p, f } = el.dataset, list = specOf(p, f)?.[2] === "table" || (p.startsWith("fin:") && f === "list") ? tableRows(p, f) : page(p)[f] || [];
    const row = list[+v];
    const filled = Array.isArray(row) ? row.some(Boolean) : row?.t;
    if (filled && !confirm("Delete this item?")) return;
    setField(p, f, list.filter((_, i) => i !== +v)); save();
  },
});

document.addEventListener("input", (ev) => {
  const el = ev.target, { p, f, r, c } = el.dataset;
  if (!p || el.type === "checkbox") return;
  if (c !== undefined) {
    const rows = tableRows(p, f).map((x) => [...x]);
    rows[+r][+c] = el.value; setField(p, f, rows);
  } else if (r !== undefined) page(p)[f][+r].t = el.value;
  else setField(p, f, el.value);
  saveSoon();
});

document.addEventListener("change", (ev) => {
  const el = ev.target, { p, f, r } = el.dataset;
  if (el.dataset.pdone !== undefined) {
    page(p)[f][+r].d = el.checked; save();
    el.parentElement.querySelector(".line").classList.toggle("done", el.checked);
  }
  if (el.dataset.pflag !== undefined) { setField(p, f, el.checked); save(); render(); }
});

document.addEventListener("submit", (ev) => {
  const form = ev.target;
  if (form.dataset.pform !== "check") return;
  ev.preventDefault();
  const { p, f } = form.dataset, text = form.elements.t.value.trim();
  if (!text) return;
  setField(p, f, [...(page(p)[f] || []), { t: text, d: false }]); save(); render();
  document.querySelector(`form[data-pform][data-p="${CSS.escape(p)}"][data-f="${CSS.escape(f)}"] input`)?.focus();
});

// จำว่ากางส่วนทบทวนไว้ไหม (หน้าจะวาดใหม่เมื่อติ๊กนิสัย) เหตุการณ์ toggle ไม่ bubble จึงดักแบบ capture
document.addEventListener("toggle", (ev) => { if (ev.target.classList.contains("fold")) ui.reflectOpen = ev.target.open; }, true);
