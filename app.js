(() => {
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
    },
  };

  /* ---------- theme ---------- */
  const themeBtn = document.getElementById("themeBtn");
  const applyTheme = (t) => {
    document.documentElement.dataset.theme = t;
    themeBtn.textContent = t === "light" ? "Switch to dark theme" : "Switch to light theme";
  };
  applyTheme(store.get("nvg-theme", "dark"));
  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    applyTheme(next);
    store.set("nvg-theme", next);
  });

  /* ---------- navigation ---------- */
  const lessons = [...document.querySelectorAll(".lesson")];
  const links = [...document.querySelectorAll(".nav a")];
  const sidebar = document.querySelector(".sidebar");
  let done = new Set(store.get("nvg-done", []));

  function show(id, push = true) {
    if (!lessons.some((l) => l.id === id)) id = lessons[0].id;
    lessons.forEach((l) => l.classList.toggle("active", l.id === id));
    links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + id));
    if (push) history.replaceState(null, "", "#" + id);
    sidebar.classList.remove("open");
    window.scrollTo({ top: 0 });
    store.set("nvg-last", id);
    if (id !== lessons[0].id) store.set("nvg-resume", id);
    onShow(id);
  }

  links.forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      show(a.getAttribute("href").slice(1));
    })
  );

  document.querySelector(".menu-btn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    sidebar.classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (sidebar.classList.contains("open") && !sidebar.contains(e.target)) sidebar.classList.remove("open");
  });

  /* ---------- progress ---------- */
  const trackable = lessons.filter((l) => !l.dataset.untracked);

  function renderProgress() {
    links.forEach((a) => a.classList.toggle("done", done.has(a.getAttribute("href").slice(1))));
    const count = trackable.filter((l) => done.has(l.id)).length;
    document.getElementById("progressText").textContent = `${count}/${trackable.length}`;
    document.getElementById("dashProgress").textContent = `${count} of ${trackable.length} lessons completed`;
    document.getElementById("progressFill").style.width = `${(count / trackable.length) * 100}%`;
    document.querySelectorAll(".mark-done").forEach((b) => {
      const id = b.closest(".lesson").id;
      b.classList.toggle("done", done.has(id));
      b.textContent = done.has(id) ? "✓ Completed" : "Mark lesson as done";
    });
  }

  // build footers
  lessons.forEach((l, i) => {
    const footer = document.createElement("div");
    footer.className = "lesson-footer";
    const prev = lessons[i - 1], next = lessons[i + 1];
    footer.innerHTML = `
      <div>${prev ? `<button class="btn secondary" data-go="${prev.id}">← ${prev.dataset.title}</button>` : ""}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${l.dataset.untracked ? "" : `<button class="btn secondary mark-done">Mark lesson as done</button>`}
        ${next ? `<button class="btn" data-go="${next.id}">${next.dataset.title} →</button>` : ""}
      </div>`;
    l.appendChild(footer);
  });

  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) show(go.dataset.go);
    const mark = e.target.closest(".mark-done");
    if (mark) {
      const id = mark.closest(".lesson").id;
      done.has(id) ? done.delete(id) : done.add(id);
      store.set("nvg-done", [...done]);
      renderProgress();
    }
  });

  document.getElementById("resetProgress")?.addEventListener("click", () => {
    if (!confirm("Reset all lesson progress and checklists?")) return;
    done = new Set();
    store.set("nvg-done", []);
    store.set("nvg-checks", {});
    document.querySelectorAll(".checklist input").forEach((c) => (c.checked = false));
    renderProgress();
  });

  /* ---------- checklists ---------- */
  const checks = store.get("nvg-checks", {});
  document.querySelectorAll(".checklist input[data-key]").forEach((c) => {
    c.checked = !!checks[c.dataset.key];
    c.addEventListener("change", () => {
      checks[c.dataset.key] = c.checked;
      store.set("nvg-checks", checks);
    });
  });

  /* ---------- cheat sheet filter ---------- */
  const filter = document.getElementById("cheatFilter");
  filter?.addEventListener("input", () => {
    const q = filter.value.trim().toLowerCase();
    document.querySelectorAll("#cheatsheet table.keys tbody tr").forEach((tr) => {
      tr.style.display = !q || tr.textContent.toLowerCase().includes(q) ? "" : "none";
    });
    document.querySelectorAll("#cheatsheet .cheat-block").forEach((b) => {
      const visible = [...b.querySelectorAll("tbody tr")].some((tr) => tr.style.display !== "none");
      b.style.display = visible ? "" : "none";
    });
  });

  /* ---------- quiz ---------- */
  const QUIZ = [
    // [level, question, accepted answers...]
    ["basics", "Leave Insert mode and go back to Normal mode", "<esc>", "esc"],
    ["basics", "Save the file (command)", ":w"],
    ["basics", "Quit without saving", ":q!"],
    ["basics", "Save and quit", ":wq", ":x", "ZZ"],
    ["basics", "Insert text before the cursor", "i"],
    ["basics", "Append text after the cursor", "a"],
    ["basics", "Append at the end of the line", "A"],
    ["basics", "Insert at the first non-blank character of the line", "I"],
    ["basics", "Open a new line below and enter Insert mode", "o"],
    ["basics", "Open a new line above and enter Insert mode", "O"],
    ["basics", "Undo", "u"],
    ["basics", "Redo", "<c-r>", "ctrl-r", "ctrl+r"],
    ["basics", "Move to the start of the next word", "w"],
    ["basics", "Move back to the start of the previous word", "b"],
    ["basics", "Move to the end of the word", "e"],
    ["basics", "Jump to the first line of the file", "gg"],
    ["basics", "Jump to the last line of the file", "G"],
    ["basics", "Jump to the end of the line", "$"],
    ["basics", "Jump to the first non-blank character of the line", "^"],
    ["basics", "Move down 5 lines", "5j"],
    ["editing", "Delete the whole line", "dd"],
    ["editing", "Delete from cursor to end of the word", "dw"],
    ["editing", "Delete from cursor to end of the line", "D", "d$"],
    ["editing", "Change (delete + insert) the whole word under the cursor", "ciw"],
    ["editing", "Delete everything inside the parentheses", "di(", "di)", "dib"],
    ["editing", "Change the text inside double quotes", 'ci"'],
    ["editing", "Copy (yank) the whole line", "yy", "Y"],
    ["editing", "Paste after the cursor", "p"],
    ["editing", "Paste before the cursor", "P"],
    ["editing", "Repeat the last change", "."],
    ["editing", "Delete the character under the cursor", "x"],
    ["editing", "Replace a single character with 'z'", "rz"],
    ["editing", "Join the line below onto this one", "J"],
    ["editing", "Indent the current line", ">>"],
    ["editing", "Delete 3 lines", "3dd", "d2j"],
    ["editing", "Change from cursor to end of line", "C", "c$"],
    ["editing", "Delete a word including the space after it (text object)", "daw"],
    ["editing", "Select the whole line in visual mode", "V"],
    ["search", "Jump forward to the next 'x' on this line", "fx"],
    ["search", "Jump to just before the next ',' on this line", "t,"],
    ["search", "Search forward for the text 'main'", "/main"],
    ["search", "Go to the next search match", "n"],
    ["search", "Search for the word under the cursor", "*"],
    ["search", "Jump to the matching bracket", "%"],
    ["search", "Replace every 'int' with 'long' in the whole file", ":%s/int/long/g"],
    ["search", "Start recording a macro into register q", "qq"],
    ["search", "Play the macro in register q", "@q"],
    ["search", "Jump anywhere on screen with Flash (LazyVim)", "s"],
    ["lazyvim", "Open the which-key menu of LazyVim commands", "<space>", "space", "<leader>"],
    ["lazyvim", "Find a file by name", "<leader><space>", "<space><space>", "<leader>ff", "<space>ff"],
    ["lazyvim", "Search text in all project files (grep)", "<leader>/", "<space>/", "<leader>sg", "<space>sg"],
    ["lazyvim", "Toggle the file explorer", "<leader>e", "<space>e"],
    ["lazyvim", "Go to the next buffer (tab at the top)", "<s-l>", "shift-l", "shift+l", "L", "]b"],
    ["lazyvim", "Close the current buffer", "<leader>bd", "<space>bd"],
    ["lazyvim", "Toggle the floating terminal", "<c-/>", "ctrl-/", "ctrl+/"],
    ["lazyvim", "Go to the definition of a symbol (LSP)", "gd"],
    ["lazyvim", "Show documentation of the symbol under the cursor", "K"],
    ["lazyvim", "Rename a variable everywhere", "<leader>cr", "<space>cr"],
    ["lazyvim", "Show code actions / quick fixes", "<leader>ca", "<space>ca"],
    ["lazyvim", "Format the file", "<leader>cf", "<space>cf"],
    ["lazyvim", "Comment / uncomment the current line", "gcc"],
    ["lazyvim", "Jump to the next diagnostic (error/warning)", "]d"],
    ["lazyvim", "Surround the word with quotes using mini.surround", 'gsaiw"'],
    ["lazyvim", "Add the current file to Harpoon", "<leader>H", "<space>H"],
    ["lazyvim", "Open Lazygit", "<leader>gg", "<space>gg"],
    ["cp", "Receive a problem from Competitive Companion", "<leader>rp", "<space>rp"],
    ["cp", "Run all test cases", "<leader>rr", "<space>rr"],
    ["cp", "Add a new test case", "<leader>ra", "<space>ra"],
    ["cp", "In the results window: re-run all tests", "<c-r>", "ctrl-r", "ctrl+r"],
    ["cp", "In the results window: toggle the diff view", "d"],
  ];

  const qEl = document.getElementById("quizQ");
  if (qEl) {
    const input = document.getElementById("quizInput");
    const fb = document.getElementById("quizFeedback");
    const stats = document.getElementById("quizStats");
    const level = document.getElementById("quizLevel");
    let current = null, right = 0, total = 0, streak = 0, revealed = false;

    // Vim keys are case-sensitive (a vs A), but <Leader>/<C-r> and words like "Ctrl-r" are not.
    const canon = (s) => {
      s = s.trim().replace(/\s+/g, "").replace(/<[^>]+>/g, (m) => m.toLowerCase());
      return /^(ctrl|shift|space|esc)/i.test(s) ? s.toLowerCase() : s;
    };

    function pick() {
      const pool = QUIZ.filter((q) => level.value === "all" || q[0] === level.value);
      let next;
      do { next = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && next === current);
      current = next;
      revealed = false;
      qEl.textContent = current[1];
      input.value = "";
      fb.textContent = "";
      fb.className = "quiz-feedback";
      input.focus();
    }

    function check() {
      if (!current) return;
      const answers = current.slice(2);
      const given = input.value;
      const ok = answers.some((a) => canon(given) === canon(a));
      if (!revealed) total++;
      if (ok) {
        if (!revealed) { right++; streak++; }
        fb.textContent = `Correct! ${answers.length > 1 ? "Also accepted: " + answers.filter((a) => canon(a) !== canon(given)).join("  ") : ""}`;
        fb.className = "quiz-feedback ok";
        setTimeout(pick, 1100);
      } else {
        streak = 0;
        fb.textContent = `Not quite. Answer: ${answers[0]}`;
        fb.className = "quiz-feedback bad";
        revealed = true;
      }
      stats.textContent = `Score ${right}/${total} · streak ${streak}`;
    }

    document.getElementById("quizCheck").addEventListener("click", check);
    document.getElementById("quizSkip").addEventListener("click", () => {
      fb.textContent = `Answer: ${current[2]}`;
      fb.className = "quiz-feedback bad";
      revealed = true;
      setTimeout(pick, 1400);
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") check(); });
    level.addEventListener("change", pick);
    pick();
  }

  /* ---------- copy buttons on code blocks ---------- */
  document.querySelectorAll("pre:not([data-nocopy])").forEach((pre) => {
    const btn = document.createElement("button");
    btn.className = "copy-btn";
    btn.type = "button";
    btn.textContent = "Copy";
    btn.addEventListener("click", async () => {
      const text = pre.querySelector("code")?.innerText ?? pre.innerText;
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied!";
      } catch {
        btn.textContent = "Select & Ctrl+C";
      }
      setTimeout(() => (btn.textContent = "Copy"), 1500);
    });
    pre.appendChild(btn);
  });

  /* ---------- folders ---------- */
  document.querySelectorAll(".folder-name").forEach((b) =>
    b.addEventListener("click", () => b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") !== "true"))
  );

  /* ---------- tabs ---------- */
  const linkFor = (id) => links.find((a) => a.getAttribute("href") === "#" + id);
  const fileName = (id) => linkFor(id)?.textContent.trim() ?? id;
  const tabsEl = document.getElementById("tabs");
  let tabs = [];
  let activeId = null;

  function renderTabs() {
    tabsEl.replaceChildren(...tabs.map((id) => {
      const tab = document.createElement("div");
      tab.className = "tab" + (id === activeId ? " active" : "");
      const open = document.createElement("button");
      open.type = "button";
      open.textContent = fileName(id);
      open.addEventListener("click", () => show(id));
      const close = document.createElement("button");
      close.type = "button";
      close.className = "tab-close";
      close.textContent = "×";
      close.setAttribute("aria-label", "Close " + fileName(id));
      close.addEventListener("click", (e) => {
        e.stopPropagation();
        const i = tabs.indexOf(id);
        tabs.splice(i, 1);
        if (id === activeId) show(tabs[Math.min(i, tabs.length - 1)] ?? lessons[0].id);
        else renderTabs();
      });
      tab.append(open, close);
      return tab;
    }));
    const el = tabsEl.querySelector(".tab.active");
    if (el) tabsEl.scrollLeft = el.offsetLeft - 40;
  }

  /* ---------- line numbers and status line ---------- */
  const gutter = document.getElementById("gutter");
  const slScroll = document.getElementById("slScroll");
  const slPos = document.getElementById("slPos");
  let lines = [];

  function buildGutter() {
    const lesson = document.getElementById(activeId);
    if (!lesson) return;
    const base = gutter.parentElement.getBoundingClientRect().top;
    const tops = [...lesson.querySelectorAll(".eyebrow, h1, h2, h3, p, li, tr, pre:not(.logo), .callout, .card, .grammar, .quiz, .search, .lesson-footer")]
      .filter((el) => el.getClientRects().length)
      .map((el) => el.getBoundingClientRect().top - base + (el.matches("pre") ? 8 : 3))
      .sort((a, b) => a - b)
      .filter((t, i, all) => i === 0 || t - all[i - 1] > 18);
    lines = tops.map((top) => {
      const span = document.createElement("span");
      span.style.top = top + "px";
      return span;
    });
    gutter.replaceChildren(...lines);
    updatePosition();
  }

  function updatePosition() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const y = Math.max(0, scrollY);
    slScroll.textContent = y < 4 ? "Top" : y > max - 4 ? "Bot" : Math.round((y / max) * 100) + "%";
    const edge = gutter.parentElement.getBoundingClientRect().top;
    let cur = lines.findIndex((s) => edge + parseFloat(s.style.top) > 60);
    if (cur < 0) cur = lines.length - 1;
    // relative numbers, like LazyVim
    lines.forEach((s, i) => {
      s.textContent = i === cur ? i + 1 : Math.abs(i - cur);
      s.className = i === cur ? "cur" : "";
    });
    slPos.textContent = `${Math.max(cur, 0) + 1}:1`;
  }

  addEventListener("scroll", updatePosition, { passive: true });
  const resizeWatch = new ResizeObserver(() => buildGutter());
  resizeWatch.observe(gutter.parentElement);
  document.fonts?.ready.then(buildGutter);

  function onShow(id) {
    activeId = id;
    if (!tabs.includes(id)) {
      tabs.push(id);
      if (tabs.length > 5) tabs.shift();
    }
    linkFor(id)?.closest(".folder")?.querySelector(".folder-name").setAttribute("aria-expanded", "true");
    document.getElementById("slFile").textContent = fileName(id);
    renderTabs();
    buildGutter();
    // start in the answer box, but don't pop up the keyboard on phones
    if (id === "quiz" && matchMedia("(pointer: fine)").matches) {
      setTimeout(() => document.getElementById("quizInput").focus({ preventScroll: true }));
    }
  }

  /* ---------- mode ---------- */
  const slMode = document.getElementById("slMode");
  const whichkey = document.getElementById("whichkey");
  const picker = document.getElementById("picker");
  const isTyping = (el) => el?.matches?.("textarea, select, input:not([type=checkbox])");

  function updateMode() {
    const mode = !whichkey.hidden ? "MENU" : isTyping(document.activeElement) ? "INSERT" : "NORMAL";
    slMode.textContent = slMode.dataset.mode = mode;
  }
  document.addEventListener("focusin", updateMode);
  document.addEventListener("focusout", () => setTimeout(updateMode));

  /* ---------- lesson finder ---------- */
  const pickerInput = document.getElementById("pickerInput");
  const pickerList = document.getElementById("pickerList");
  let selected = 0;

  function renderPicker() {
    const q = pickerInput.value.trim().toLowerCase();
    const found = lessons.filter((l) => `${l.dataset.title} ${fileName(l.id)} ${linkFor(l.id)?.title}`.toLowerCase().includes(q));
    selected = Math.min(selected, Math.max(found.length - 1, 0));
    pickerList.replaceChildren(...found.map((l, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = i === selected ? "sel" : "";
      const name = document.createElement("span");
      name.textContent = l.dataset.title;
      const file = document.createElement("small");
      file.textContent = fileName(l.id);
      b.append(name, file);
      b.addEventListener("click", () => { closeFloats(); show(l.id); });
      return b;
    }));
    pickerList.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  }

  function closeFloats() {
    whichkey.hidden = true;
    picker.hidden = true;
    pickerInput.blur();
    updateMode();
  }

  pickerInput.addEventListener("input", () => { selected = 0; renderPicker(); });
  pickerInput.addEventListener("keydown", (e) => {
    const count = pickerList.children.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (count) selected = (selected + (e.key === "ArrowDown" ? 1 : count - 1)) % count;
      renderPicker();
    } else if (e.key === "Enter") {
      e.preventDefault();
      pickerList.children[selected]?.click();
    }
  });
  picker.addEventListener("click", (e) => { if (e.target === picker) closeFloats(); });

  /* ---------- actions and shortcuts ---------- */
  const step = (n) => {
    const next = lessons[lessons.findIndex((l) => l.id === activeId) + n];
    if (next) show(next.id);
  };
  const actions = {
    find() { picker.hidden = false; pickerInput.value = ""; selected = 0; renderPicker(); pickerInput.focus(); },
    resume() { show(store.get("nvg-resume", "setup")); },
    home() { show(lessons[0].id); },
    next() { step(1); },
    prev() { step(-1); },
    mark() { document.querySelector(".lesson.active .mark-done")?.click(); },
    quiz() { show("quiz"); },
    cheat() { show("cheatsheet"); },
    theme() { themeBtn.click(); },
    menu() { whichkey.hidden = false; },
    close() {},
  };

  function run(name) {
    const wasOpen = !whichkey.hidden;
    closeFloats();
    if (!(name === "menu" && wasOpen)) actions[name]?.();
    updateMode();
  }

  document.addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]");
    if (action) run(action.dataset.action);
    else if (!whichkey.hidden && !whichkey.contains(e.target)) closeFloats();
  });

  const menuKeys = { f: "find", d: "home", n: "next", p: "prev", m: "mark", q: "quiz", c: "cheat", t: "theme" };
  const startKeys = { f: "find", c: "resume", t: "theme" };

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeFloats();
      if (isTyping(document.activeElement)) document.activeElement.blur();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || !picker.hidden || isTyping(e.target)) return;
    if (!whichkey.hidden) {
      if (menuKeys[e.key]) { e.preventDefault(); run(menuKeys[e.key]); }
      else if (e.key === " ") { e.preventDefault(); closeFloats(); }
      return;
    }
    if (e.key === " " && !e.target.matches("button, input")) {
      e.preventDefault();
      run("menu");
      return;
    }
    if (activeId !== lessons[0].id || scrollY > innerHeight / 2) return;
    const go = document.querySelector(`.dash-menu [data-key="${CSS.escape(e.key)}"]`);
    if (startKeys[e.key]) { e.preventDefault(); run(startKeys[e.key]); }
    else if (go) { e.preventDefault(); show(go.dataset.go); }
  });

  /* ---------- start ---------- */
  history.scrollRestoration = "manual";
  const initial = location.hash.slice(1) || store.get("nvg-last", lessons[0].id);
  show(initial, false);
  renderProgress();
  addEventListener("load", () => setTimeout(() => window.scrollTo({ top: 0 })));
})();
