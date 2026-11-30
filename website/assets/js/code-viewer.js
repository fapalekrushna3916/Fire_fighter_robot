/* ==========================================================================
   FIRETECH · firmware code viewer
   Loads the real sketch from the deployed site (copied from /firmware by the
   Pages workflow) or from GitHub, highlights it and runs the Explain tour.
   ========================================================================== */
(function () {
  "use strict";

  const FT = window.FT || (window.FT = {});
  const view = document.getElementById("codeView");
  if (!view || !FT.firmwareFiles) return;

  const files = FT.firmwareFiles;
  const notes = FT.annotations || [];
  const escapeHtml = FT.escapeHtml || ((value) => String(value));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cache = {};
  const tabs = Array.from(document.querySelectorAll(".code-tab"));
  const githubLink = document.getElementById("codeGithub");
  const copyButton = document.getElementById("codeCopy");
  const downloadButton = document.getElementById("codeDownload");
  const wrapButton = document.getElementById("codeWrap");
  const explainTitle = document.getElementById("explainTitle");
  const explainBody = document.getElementById("explainBody");
  const explainCount = document.getElementById("explainCount");
  const explainPrev = document.getElementById("explainPrev");
  const explainNext = document.getElementById("explainNext");

  let current = "ino";
  let tourIndex = -1;
  let loadedOnce = false;

  /* ---------- Highlighting ---------- */
  const KEYWORDS = new Set([
    "void", "int", "bool", "if", "else", "return", "for", "while", "do", "switch", "case", "break",
    "continue", "const", "unsigned", "long", "float", "double", "char", "byte", "static", "true",
    "false", "struct", "class", "sizeof",
  ]);
  const TYPES = new Set(["Servo", "String", "uint8_t", "uint16_t", "uint32_t"]);
  const ARDUINO = new Set([
    "pinMode", "digitalWrite", "digitalRead", "analogWrite", "analogRead", "delay", "millis", "Serial",
    "HIGH", "LOW", "INPUT", "OUTPUT", "INPUT_PULLUP", "A0", "A1", "A2", "A3", "A4", "A5",
    "begin", "print", "println", "attach", "write", "setup", "loop",
  ]);
  const TOKEN = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(^[ \t]*#[ \t]*\w+)|(<[\w./]+\.h>)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm;

  const wrap = (className, text) =>
    text.split("\n").map((part) => `<span class="${className}">${escapeHtml(part)}</span>`).join("\n");

  function highlight(source) {
    let html = "";
    let last = 0;
    let match;
    TOKEN.lastIndex = 0;
    while ((match = TOKEN.exec(source))) {
      html += escapeHtml(source.slice(last, match.index));
      const [token, comment, string, directive, header, number, word] = match;
      if (comment) {
        html += wrap("t-com", token);
      } else if (string || header) {
        html += wrap("t-str", token);
      } else if (directive) {
        html += wrap("t-pre", token);
      } else if (number) {
        html += wrap("t-num", token);
      } else if (word) {
        const callsFunction = /^\s*\(/.test(source.slice(TOKEN.lastIndex, TOKEN.lastIndex + 8));
        if (KEYWORDS.has(word)) html += wrap("t-kw", word);
        else if (TYPES.has(word)) html += wrap("t-type", word);
        else if (ARDUINO.has(word)) html += wrap("t-ard", word);
        else if (/^[A-Z][A-Z0-9_]+$/.test(word)) html += wrap("t-mac", word);
        else if (callsFunction) html += wrap("t-fn", word);
        else html += escapeHtml(word);
      }
      last = TOKEN.lastIndex;
    }
    return html + escapeHtml(source.slice(last));
  }

  /* ---------- Loading ---------- */
  async function loadFile(key) {
    if (cache[key]) return cache[key];
    const file = files[key];
    const urls = [file.sitePath, `${FT.repo.raw}${file.path}`];
    for (const url of urls) {
      try {
        const response = await fetch(url, { cache: "no-cache" });
        if (response.ok) {
          const text = (await response.text()).replace(/\r\n/g, "\n");
          if (text.trim()) {
            cache[key] = text;
            return text;
          }
        }
      } catch (error) {
        /* try the next source */
      }
    }
    throw new Error(`Could not load ${file.label}`);
  }

  function noteLines(key, source) {
    const lines = source.split("\n");
    const map = new Map();
    notes.forEach((note, index) => {
      if (note.file !== key) return;
      const lineIndex = lines.findIndex((line) => line.includes(note.match));
      if (lineIndex >= 0) {
        note.line = lineIndex;
        map.set(lineIndex, index);
      }
    });
    return map;
  }

  function renderFile(key) {
    const source = cache[key];
    const lines = highlight(source).split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    const annotated = noteLines(key, source);
    view.innerHTML = lines.map((line, index) => {
      const noteIndex = annotated.get(index);
      const noteAttr = noteIndex === undefined ? "" : ` data-note="${noteIndex}" title="Click the line number to explain"`;
      return `<div class="cl${noteIndex === undefined ? "" : " has-note"}" data-line="${index + 1}"${noteAttr}><span class="ln">${index + 1}</span><span class="lc">${line || " "}</span></div>`;
    }).join("");
  }

  async function showFile(key) {
    current = key;
    loadedOnce = true;
    tabs.forEach((tab) => {
      const active = tab.dataset.file === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    const file = files[key];
    const githubUrl = `${FT.repo.url}/blob/${FT.repo.branch}/${file.path}`;
    githubLink.href = githubUrl;
    if (!cache[key]) {
      view.innerHTML = `<p class="code-loading">Loading ${escapeHtml(file.label)}…</p>`;
    }
    try {
      await loadFile(key);
      if (current === key) renderFile(key);
    } catch (error) {
      if (current === key) {
        view.innerHTML = `<p class="code-loading">Couldn't load ${escapeHtml(file.label)} right now. <a href="${githubUrl}" target="_blank" rel="noopener" style="color:#ff9a3d">View it on GitHub →</a></p>`;
      }
    }
  }

  /* ---------- Toolbar ---------- */
  FT.copyFirmware = async function () {
    const file = files[current];
    let text = cache[current];
    if (!text) {
      try {
        text = await loadFile(current);
      } catch (error) {
        text = null;
      }
    }
    if (!text) {
      FT.toast && FT.toast("The code is still loading. Try again in a moment.", "info");
      return;
    }
    const copied = FT.copyText ? await FT.copyText(text) : false;
    if (FT.toast) {
      FT.toast(copied ? `📋 ${file.label} copied to the clipboard` : "Couldn't copy automatically. Select the code and copy it.", copied ? "success" : "info");
    }
    if (copied) {
      const label = copyButton.querySelector("span");
      label.textContent = "Copied!";
      window.setTimeout(() => {
        label.textContent = "Copy";
      }, 1600);
    }
  };

  copyButton.addEventListener("click", FT.copyFirmware);

  downloadButton.addEventListener("click", async () => {
    const file = files[current];
    try {
      const text = await loadFile(current);
      const blob = new Blob([text], { type: "text/plain" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = file.label;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      FT.toast && FT.toast(`⬇️ ${file.label} downloaded`, "success", 1800);
    } catch (error) {
      FT.toast && FT.toast("Download unavailable offline. Use the GitHub link instead.", "info");
    }
  });

  wrapButton.addEventListener("click", () => {
    const wrapped = view.classList.toggle("is-wrapped");
    wrapButton.setAttribute("aria-pressed", String(wrapped));
  });

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => showFile(tab.dataset.file));
  });

  /* ---------- Explain tour ---------- */
  function scrollLineIntoView(lineElement) {
    const top = lineElement.offsetTop - view.clientHeight / 2 + lineElement.offsetHeight / 2;
    view.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? "auto" : "smooth" });
  }

  async function showNote(index) {
    tourIndex = index;
    const note = notes[index];
    explainTitle.textContent = note.title;
    explainBody.textContent = note.body;
    explainCount.textContent = `${index + 1} / ${notes.length}`;
    explainPrev.disabled = index <= 0;
    explainNext.textContent = index >= notes.length - 1 ? "Finish ✓" : "Next →";
    if (current !== note.file || !cache[note.file]) {
      await showFile(note.file);
    }
    view.querySelectorAll(".cl.is-highlight").forEach((line) => line.classList.remove("is-highlight"));
    const lineElement = view.querySelector(`.cl[data-note="${index}"]`);
    if (lineElement) {
      lineElement.classList.add("is-highlight");
      scrollLineIntoView(lineElement);
    }
  }

  function finishTour() {
    tourIndex = -1;
    view.querySelectorAll(".cl.is-highlight").forEach((line) => line.classList.remove("is-highlight"));
    explainTitle.textContent = "Tour complete 🎉";
    explainBody.textContent = "You've seen every important line. Now try changing PUMP_ON_MS in config.h, or test your knowledge in the quiz below.";
    explainCount.textContent = `${notes.length} / ${notes.length}`;
    explainPrev.disabled = true;
    explainNext.textContent = "Restart tour ↺";
  }

  explainNext.addEventListener("click", () => {
    if (tourIndex >= notes.length - 1) {
      finishTour();
    } else {
      showNote(tourIndex + 1);
    }
  });
  explainPrev.addEventListener("click", () => {
    if (tourIndex > 0) showNote(tourIndex - 1);
  });

  view.addEventListener("click", (event) => {
    const number = event.target.closest(".ln");
    const line = event.target.closest(".cl[data-note]");
    if (number && line) showNote(Number(line.dataset.note));
  });

  explainCount.textContent = `0 / ${notes.length}`;

  /* ---------- Lazy start ---------- */
  const section = document.getElementById("code");
  if ("IntersectionObserver" in window && section) {
    new IntersectionObserver((entries, observer) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        if (!loadedOnce) showFile("ino");
        observer.disconnect();
      }
    }, { rootMargin: "500px" }).observe(section);
  } else {
    showFile("ino");
  }
})();
