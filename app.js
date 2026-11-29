/* Jakobs Lesetagebuch – reine Client-Seite, keine Abhängigkeiten. */
(function () {
  "use strict";

  // ---------- Einstellungen (hier anpassen) ----------
  const CONFIG = {
    // Wie viele Quizfragen müssen richtig sein? (Anteil 0..1)
    passRatio: 0.8,
    // Mindest-Lesezeit in Sekunden, bevor das Quiz freigeschaltet wird.
    // 0 = sofort. Ca. 1000 Wörter brauchen mit 12 Jahren gut 6–8 Minuten.
    minReadSeconds: 240,
    // Dürfen verpasste Geschichten vergangener Tage nachgeholt werden?
    allowPastDays: true,
  };

  const STORAGE_KEY = "lesetagebuch.v1";
  const FONT_KEY = "lesetagebuch.fontsize";
  const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
    "August", "September", "Oktober", "November", "Dezember"];
  const DOW = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const DOW_LONG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

  const app = document.getElementById("app");
  let storyIndex = [];          // [{date, title, genre}]
  let calMonth = null;          // {y, m}
  let readTimer = null;

  // ---------- Hilfsfunktionen ----------
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayIso = () => iso(new Date());
  const parseIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const longDate = (s) => {
    const d = parseIso(s);
    return `${DOW_LONG[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
  }
  function saveProgress(p) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* privat-Modus */ }
  }
  function markDone(date, score, total) {
    const p = loadProgress();
    p[date] = { score, total, at: new Date().toISOString() };
    saveProgress(p);
    updateStats();
  }

  function hasStory(date) { return storyIndex.some((s) => s.date === date); }
  function isUnlocked(date) {
    const t = todayIso();
    if (date > t) return false;
    if (date === t) return true;
    return CONFIG.allowPastDays;
  }

  function updateStats() {
    const p = loadProgress();
    document.getElementById("stat-total").textContent = Object.keys(p).length;
    // Serie: aufeinanderfolgende Tage bis heute (heute darf noch offen sein)
    let streak = 0;
    const d = new Date();
    if (!p[iso(d)]) d.setDate(d.getDate() - 1);
    while (p[iso(d)]) { streak++; d.setDate(d.getDate() - 1); }
    document.getElementById("stat-streak").textContent = streak;
  }

  // ---------- Router ----------
  function route() {
    clearInterval(readTimer);
    const m = location.hash.match(/^#\/(\d{4}-\d{2}-\d{2})$/);
    if (m) renderStory(m[1]); else renderHome();
    window.scrollTo(0, 0);
  }

  // ---------- Startseite mit Kalender ----------
  function renderHome() {
    const t = todayIso();
    const todays = storyIndex.find((s) => s.date === t);
    const done = loadProgress()[t];

    let hero;
    if (todays) {
      hero = `
        <section class="card hero">
          <div>
            <p class="kicker">Heute · ${esc(longDate(t))}</p>
            <h1>${esc(todays.title)}</h1>
            ${todays.genre ? `<p class="genre">${esc(todays.genre)}</p>` : ""}
          </div>
          <a class="btn" href="#/${t}">${done ? "✓ Nochmal lesen" : "Jetzt lesen →"}</a>
        </section>`;
    } else {
      hero = `
        <section class="card hero">
          <div>
            <p class="kicker">Heute · ${esc(longDate(t))}</p>
            <h1>Für heute ist noch keine Geschichte da.</h1>
            <p class="genre">Schau später noch einmal vorbei!</p>
          </div>
        </section>`;
    }

    if (!calMonth) { const d = new Date(); calMonth = { y: d.getFullYear(), m: d.getMonth() }; }
    app.innerHTML = hero + `<section class="card" id="calendar"></section>`;
    renderCalendar();
  }

  function renderCalendar() {
    const el = document.getElementById("calendar");
    const { y, m } = calMonth;
    const t = todayIso();
    const progress = loadProgress();
    const first = new Date(y, m, 1);
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7; // Montag = 0

    const dates = storyIndex.map((s) => s.date).sort();
    const minMonth = dates.length ? dates[0].slice(0, 7) : t.slice(0, 7);
    const thisMonth = `${y}-${pad(m + 1)}`;
    const canPrev = thisMonth > minMonth;
    const canNext = thisMonth < t.slice(0, 7);

    let cells = DOW.map((d) => `<div class="cal-dow">${d}</div>`).join("");
    for (let i = 0; i < offset; i++) cells += `<div class="day empty"></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${y}-${pad(m + 1)}-${pad(d)}`;
      const classes = ["day"];
      let mark = "";
      let label = longDate(date);
      const story = storyIndex.find((s) => s.date === date);
      let link = false;
      if (date > t) {
        classes.push("future"); mark = story ? "🔒" : ""; label += story ? ": noch geheim" : "";
      } else if (progress[date]) {
        classes.push("done"); mark = "⭐"; link = true; label += ": geschafft";
      } else if (story && isUnlocked(date)) {
        classes.push("open"); mark = "📖"; link = true; label += `: ${story.title}`;
      } else {
        classes.push("none"); label += ": keine Geschichte";
      }
      if (date === t) classes.push("today");
      const inner = `<span class="num">${d}</span><span class="mark" aria-hidden="true">${mark}</span>`;
      cells += link
        ? `<a class="${classes.join(" ")}" href="#/${date}" title="${esc(label)}" aria-label="${esc(label)}">${inner}</a>`
        : `<div class="${classes.join(" ")}" title="${esc(label)}" aria-label="${esc(label)}">${inner}</div>`;
    }

    el.innerHTML = `
      <div class="cal-head">
        <button class="icon-btn" id="cal-prev" aria-label="Voriger Monat" ${canPrev ? "" : "disabled"}>‹</button>
        <h2>${MONTHS[m]} ${y}</h2>
        <button class="icon-btn" id="cal-next" aria-label="Nächster Monat" ${canNext ? "" : "disabled"}>›</button>
      </div>
      <div class="cal-grid">${cells}</div>
      <div class="legend">
        <span><i class="swatch done"></i> geschafft</span>
        <span><i class="swatch open"></i> wartet auf dich</span>
        <span><i class="swatch today"></i> heute</span>
        <span>🔒 kommt noch</span>
      </div>`;
    el.querySelector("#cal-prev").onclick = () => shiftMonth(-1);
    el.querySelector("#cal-next").onclick = () => shiftMonth(1);
  }

  function shiftMonth(delta) {
    const d = new Date(calMonth.y, calMonth.m + delta, 1);
    calMonth = { y: d.getFullYear(), m: d.getMonth() };
    renderCalendar();
  }

  // ---------- Geschichte ----------
  async function renderStory(date) {
    if (!hasStory(date) || !isUnlocked(date)) {
      app.innerHTML = `
        <section class="card empty-state">
          <p class="big">${date > todayIso() ? "🔒" : "🤷"}</p>
          <h2>${date > todayIso() ? "Nicht schummeln! Diese Geschichte ist noch geheim." : "Für diesen Tag gibt es keine Geschichte."}</h2>
          <a class="btn" href="#/">Zum Kalender</a>
        </section>`;
      return;
    }

    app.innerHTML = `<p class="loading">Lade Geschichte …</p>`;
    let story;
    try {
      const res = await fetch(`stories/${date}.json`, { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      story = await res.json();
    } catch (e) {
      app.innerHTML = `<section class="card empty-state"><p class="big">😕</p>
        <h2>Die Geschichte konnte nicht geladen werden.</h2><a class="btn" href="#/">Zum Kalender</a></section>`;
      return;
    }

    const done = loadProgress()[date];
    const words = story.paragraphs.join(" ").split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 150));

    app.innerHTML = `
      <div class="story-nav">
        <a class="btn secondary" href="#/">← Kalender</a>
        <div class="font-tools" role="group" aria-label="Schriftgröße">
          <button id="font-down" aria-label="Schrift kleiner">A−</button>
          <button id="font-up" aria-label="Schrift größer">A+</button>
        </div>
      </div>
      ${done ? `<div class="done-banner">⭐ Geschafft! Du hattest ${done.score} von ${done.total} Fragen richtig.</div>` : ""}
      <article class="card story">
        <p class="meta">${esc(longDate(date))}${story.genre ? " · " + esc(story.genre) : ""} · ca. ${minutes} Min. Lesezeit</p>
        <h1>${esc(story.title)}</h1>
        <div class="story-body">${story.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        <p class="the-end">${story.continued ? "Fortsetzung folgt morgen …" : "– Ende –"}</p>
      </article>
      <div id="quiz-area"></div>`;

    setupFontTools();

    const quizArea = document.getElementById("quiz-area");
    if (done) {
      renderQuiz(quizArea, story, date, true);
      return;
    }

    // Quiz erst nach Mindest-Lesezeit freischalten
    const key = `lesetagebuch.start.${date}`;
    let started = Number(sessionStorageGet(key)) || Date.now();
    sessionStorageSet(key, started);

    quizArea.innerHTML = `
      <div class="finish-box">
        <button class="btn" id="finish-btn">Ich bin fertig – zum Quiz!</button>
        <p class="hint" id="finish-hint"></p>
      </div>`;
    const btn = document.getElementById("finish-btn");
    const hint = document.getElementById("finish-hint");
    const tick = () => {
      const left = Math.ceil(CONFIG.minReadSeconds - (Date.now() - started) / 1000);
      if (left > 0) {
        btn.disabled = true;
        const mm = Math.floor(left / 60), ss = pad(left % 60);
        hint.textContent = `Lies in Ruhe – das Quiz öffnet sich in ${mm}:${ss}.`;
      } else {
        btn.disabled = false;
        hint.textContent = "5 Fragen warten auf dich. Du kannst jederzeit nach oben scrollen und nachlesen.";
        clearInterval(readTimer);
      }
    };
    tick();
    readTimer = setInterval(tick, 1000);
    btn.onclick = () => {
      clearInterval(readTimer);
      renderQuiz(quizArea, story, date, false);
      quizArea.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  }

  function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch { return null; } }
  function sessionStorageSet(k, v) { try { sessionStorage.setItem(k, v); } catch { /* egal */ } }

  function setupFontTools() {
    const root = document.documentElement;
    let size = 1.15;
    try { size = Number(localStorage.getItem(FONT_KEY)) || 1.15; } catch { /* egal */ }
    const apply = () => {
      root.style.setProperty("--story-size", size + "rem");
      try { localStorage.setItem(FONT_KEY, size); } catch { /* egal */ }
    };
    apply();
    document.getElementById("font-down").onclick = () => { size = Math.max(0.95, +(size - 0.1).toFixed(2)); apply(); };
    document.getElementById("font-up").onclick = () => { size = Math.min(1.6, +(size + 0.1).toFixed(2)); apply(); };
  }

  // ---------- Quiz ----------
  function renderQuiz(container, story, date, alreadyDone) {
    const qs = story.quiz;
    const need = Math.ceil(qs.length * CONFIG.passRatio);

    container.innerHTML = `
      <section class="card quiz">
        <h2>🧠 Quiz</h2>
        <p class="intro">${alreadyDone
          ? "Hier sind die richtigen Antworten."
          : `Beantworte die Fragen. Mindestens ${need} von ${qs.length} müssen richtig sein.`}</p>
        <form id="quiz-form">
          ${qs.map((q, i) => `
            <fieldset class="question" data-q="${i}">
              <legend>${i + 1}. ${esc(q.question)}</legend>
              ${shuffledOrder(q.options.length, `${date}#${i}`).map((j) => `
                <label class="option">
                  <input type="radio" name="q${i}" value="${j}" ${alreadyDone && j === q.answer ? "checked" : ""} ${alreadyDone ? "disabled" : ""}>
                  <span>${esc(q.options[j])}</span>
                </label>`).join("")}
            </fieldset>`).join("")}
          <div id="quiz-result" aria-live="polite"></div>
          ${alreadyDone ? `<a class="btn" href="#/">Zurück zum Kalender</a>` : `<button class="btn" type="submit">Antworten prüfen</button>`}
        </form>
      </section>`;

    const form = container.querySelector("#quiz-form");
    if (alreadyDone) {
      form.querySelectorAll(".question").forEach((fs, i) =>
        fs.querySelector(`input[value="${qs[i].answer}"]`).closest(".option").classList.add("right"));
      return;
    }

    form.addEventListener("change", (e) => {
      // Markierungen einer Frage zurücksetzen, sobald neu gewählt wird
      const fs = e.target.closest(".question");
      fs.classList.remove("is-wrong", "is-right");
      fs.querySelectorAll(".option").forEach((o) => o.classList.remove("wrong", "right"));
    });

    form.onsubmit = (e) => {
      e.preventDefault();
      const result = form.querySelector("#quiz-result");
      const answers = qs.map((_, i) => {
        const c = form.querySelector(`input[name="q${i}"]:checked`);
        return c ? Number(c.value) : null;
      });
      if (answers.includes(null)) {
        result.innerHTML = `<div class="result fail"><p>Bitte beantworte zuerst alle Fragen.</p></div>`;
        return;
      }
      let score = 0;
      form.querySelectorAll(".question").forEach((fs, i) => {
        const ok = answers[i] === qs[i].answer;
        if (ok) score++;
        fs.classList.toggle("is-right", ok);
        fs.classList.toggle("is-wrong", !ok);
        fs.querySelectorAll(".option").forEach((o) => {
          const chosen = Number(o.querySelector("input").value) === answers[i];
          o.classList.toggle("right", ok && chosen);
          o.classList.toggle("wrong", !ok && chosen);
        });
      });

      if (score >= need) {
        markDone(date, score, qs.length);
        form.querySelectorAll("input").forEach((i) => (i.disabled = true));
        form.querySelector('button[type="submit"]').remove();
        result.innerHTML = `
          <div class="result pass">
            <p class="big">🎉 Super gemacht!</p>
            <p>${score} von ${qs.length} richtig. Die Geschichte ist in deinem Kalender abgehakt.</p>
          </div>
          <a class="btn" href="#/">Zurück zum Kalender</a>`;
        confetti();
      } else {
        result.innerHTML = `
          <div class="result fail">
            <p class="big">Fast!</p>
            <p>${score} von ${qs.length} richtig – du brauchst ${need}. Lies die Stellen noch einmal nach und ändere die rot markierten Antworten.</p>
          </div>`;
      }
      result.scrollIntoView({ behavior: "smooth", block: "center" });
    };
  }

  // Antworten gemischt anzeigen – pro Frage immer gleich, damit sich
  // die Reihenfolge beim erneuten Versuch nicht ändert.
  function shuffledOrder(n, seedText) {
    let seed = 0;
    for (const c of seedText) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const order = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function confetti() {
    const box = document.createElement("div");
    box.className = "confetti";
    const colors = ["#d2601a", "#2f8a4f", "#2a6fdb", "#e5b81a", "#c0392b", "#8e44ad"];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement("i");
      p.style.left = Math.random() * 100 + "vw";
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = 2 + Math.random() * 2.5 + "s";
      p.style.animationDelay = Math.random() * 0.6 + "s";
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 5500);
  }

  // ---------- Farbdesign (hell / dunkel) ----------
  const THEME_KEY = "lesetagebuch.theme";
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function currentTheme() {
    const t = document.documentElement.dataset.theme;
    if (t === "dark" || t === "light") return t;
    return darkQuery.matches ? "dark" : "light";
  }
  function updateThemeButton() {
    const btn = document.getElementById("theme-toggle");
    const dark = currentTheme() === "dark";
    btn.textContent = dark ? "☀️" : "🌙";
    btn.title = dark ? "Helles Design" : "Dunkles Design";
    btn.setAttribute("aria-label", dark ? "Helles Design einschalten" : "Dunkles Design einschalten");
  }
  function setupThemeToggle() {
    document.getElementById("theme-toggle").onclick = () => {
      const next = currentTheme() === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem(THEME_KEY, next); } catch { /* egal */ }
      updateThemeButton();
    };
    darkQuery.addEventListener("change", updateThemeButton);
    updateThemeButton();
  }

  // ---------- Start ----------
  async function init() {
    setupThemeToggle();
    try {
      const res = await fetch("stories/index.json", { cache: "no-cache" });
      storyIndex = await res.json();
    } catch (e) {
      storyIndex = [];
    }
    updateStats();
    window.addEventListener("hashchange", route);
    route();
  }

  init();
})();
