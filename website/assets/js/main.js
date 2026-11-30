/* ==========================================================================
   FIRETECH · main UI
   Theme, navigation, tabs, parts explorer, stepper, wiring explorer,
   build checklist, impact, quiz, command palette and small helpers.
   ========================================================================== */
(function () {
  "use strict";

  const FT = window.FT || (window.FT = {});
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scrollBehavior = reducedMotion ? "auto" : "smooth";

  FT.reducedMotion = reducedMotion;
  document.documentElement.classList.add("js");

  /* ---------- Helpers ---------- */
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[char]);
  FT.escapeHtml = escapeHtml;

  FT.store = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
      } catch (error) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (error) {
        /* storage may be disabled */
      }
    },
  };

  const toastRegion = $("#toastRegion");
  FT.toast = function (message, type = "info", timeout = 2600) {
    if (!toastRegion) return;
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.setAttribute("role", "status");
    toast.textContent = message;
    toastRegion.appendChild(toast);
    while (toastRegion.children.length > 3) {
      toastRegion.firstElementChild.remove();
    }
    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 320);
    }, timeout);
  };

  FT.copyText = async function (text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      /* fall back below */
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }
    area.remove();
    return copied;
  };

  FT.scrollToId = function (id) {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: scrollBehavior, block: "start" });
    }
  };

  /* ---------- Theme ---------- */
  const themeMeta = $('meta[name="theme-color"]');

  function applyThemeMeta(theme) {
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "light" ? "#fbf8f4" : "#0a0b10");
    }
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ft-theme", theme);
    } catch (error) {
      /* ignore */
    }
    applyThemeMeta(theme);
    document.dispatchEvent(new CustomEvent("ft:themechange", { detail: { theme } }));
  }

  FT.toggleTheme = function () {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    setTheme(next);
    FT.toast(next === "light" ? "☀️ Light theme" : "🌙 Dark theme", "info", 1400);
  };

  applyThemeMeta(document.documentElement.dataset.theme);
  $("#themeToggle")?.addEventListener("click", FT.toggleTheme);

  /* ---------- Mobile navigation ---------- */
  const navToggle = $("#navToggle");
  const navLinks = $("#navLinks");

  function setNavOpen(open) {
    navLinks.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    navToggle.querySelector("use").setAttribute("href", open ? "#i-close" : "#i-menu");
  }

  navToggle?.addEventListener("click", () => setNavOpen(!navLinks.classList.contains("is-open")));
  navLinks?.addEventListener("click", (event) => {
    if (event.target.closest("a")) setNavOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (navLinks.classList.contains("is-open") && !event.target.closest("#navLinks, #navToggle")) {
      setNavOpen(false);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navLinks.classList.contains("is-open")) {
      setNavOpen(false);
      navToggle.focus();
    }
  });

  /* ---------- Scroll progress & back to top ---------- */
  const progressBar = $("#scrollProgress");
  const backToTop = $("#backToTop");
  let scrollQueued = false;

  function updateScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? window.scrollY / max : 0;
    progressBar.style.setProperty("--progress", ratio.toFixed(4));
    backToTop.classList.toggle("is-visible", window.scrollY > 900);
    scrollQueued = false;
  }

  window.addEventListener("scroll", () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(updateScroll);
    }
  }, { passive: true });
  updateScroll();

  backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: scrollBehavior }));

  /* ---------- Scrollspy ---------- */
  const navAnchors = $$("#navLinks a");
  const linkById = new Map(navAnchors.map((anchor) => [anchor.getAttribute("href").slice(1), anchor]));

  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const link = linkById.get(entry.target.id);
        navAnchors.forEach((anchor) => anchor.classList.toggle("is-active", anchor === link));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach((section) => spy.observe(section));
  }

  /* ---------- Reveal on scroll ---------- */
  const revealItems = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !reducedMotion) {
    const revealer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 });
    revealItems.forEach((item) => revealer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  /* ---------- Hero counters ---------- */
  if (!reducedMotion) {
    $$("[data-count]").forEach((element) => {
      const target = Number(element.dataset.count);
      const start = performance.now();
      const duration = 1300;
      element.textContent = "0";
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        element.textContent = String(Math.round(target * eased));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- Tabs ---------- */
  $$("[data-tabs]").forEach((container) => {
    const tabs = $$('[role="tab"]', container);

    function select(tab, moveFocus) {
      tabs.forEach((candidate) => {
        const selected = candidate === tab;
        candidate.setAttribute("aria-selected", String(selected));
        candidate.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(candidate.getAttribute("aria-controls"));
        if (panel) panel.hidden = !selected;
      });
      if (moveFocus) tab.focus();
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => select(tab, false));
      tab.addEventListener("keydown", (event) => {
        let next = null;
        if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
        if (event.key === "ArrowLeft") next = tabs[(index - 1 + tabs.length) % tabs.length];
        if (event.key === "Home") next = tabs[0];
        if (event.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          event.preventDefault();
          select(next, true);
        }
      });
    });
  });

  /* ---------- Spotlight cards ---------- */
  document.addEventListener("pointermove", (event) => {
    const card = event.target.closest && event.target.closest("[data-spotlight]");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    card.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }, { passive: true });

  /* ---------- Parts explorer ---------- */
  const partsGrid = $("#partsGrid");
  const partSearch = $("#partSearch");
  const partCount = $("#partCount");
  const partModal = $("#partModal");
  const partModalBody = $("#partModalBody");
  const partWiring = {
    arduino: ["arduino"],
    flame: ["flame-left", "flame-right"],
    l298n: ["l298n"],
    motors: ["motors"],
    servo: ["servo"],
    pumpdriver: ["pumpdriver"],
    pump: ["pump"],
    tank: ["pump"],
    battery: ["battery"],
  };
  let partFilter = "all";

  function partMatches(part, query) {
    if (partFilter !== "all" && part.category !== partFilter) return false;
    if (!query) return true;
    const haystack = [part.name, part.summary, part.tags.join(" "), part.specs.flat().join(" "), part.pins.join(" ")]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  }

  function renderParts() {
    const query = partSearch.value.trim().toLowerCase();
    const parts = FT.parts.filter((part) => partMatches(part, query));
    partsGrid.innerHTML = parts.length
      ? parts.map((part, index) => `
        <article class="card part-card" data-spotlight style="animation-delay:${index * 40}ms">
          <span class="part-qty">${escapeHtml(part.qty)}</span>
          <div class="part-icon" aria-hidden="true">${part.icon}</div>
          <h3><button class="part-open" type="button" data-part="${part.id}">${escapeHtml(part.name)}</button></h3>
          <p>${escapeHtml(part.summary)}</p>
          <div class="part-tags">${part.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
          <span class="part-more" aria-hidden="true">Specs, pins &amp; tips →</span>
        </article>`).join("")
      : `<p class="empty-state">No parts match “${escapeHtml(query)}”. Try another word or pick “All”.</p>`;
    partCount.textContent = `Showing ${parts.length} of ${FT.parts.length} parts`;
  }

  function openPart(id) {
    const part = FT.parts.find((candidate) => candidate.id === id);
    if (!part) return;
    const wiring = partWiring[part.id];
    partModalBody.innerHTML = `
      <div class="modal-head">
        <div class="part-icon" aria-hidden="true">${part.icon}</div>
        <div>
          <h2 id="partModalTitle">${escapeHtml(part.name)}</h2>
          <p>${escapeHtml(FT.categories[part.category] || "")} · qty ${escapeHtml(part.qty)}</p>
        </div>
      </div>
      <div>
        <p>${escapeHtml(part.summary)}</p>
        <h3>Specs</h3>
        <table class="spec-table"><tbody>
          ${part.specs.map(([key, value]) => `<tr><th scope="row">${escapeHtml(key)}</th><td>${escapeHtml(value)}</td></tr>`).join("")}
        </tbody></table>
        ${part.pins.length ? `<h3>Connections</h3><ul class="modal-pins">${part.pins.map((pin) => `<li>${escapeHtml(pin)}</li>`).join("")}</ul>` : ""}
        <h3>Build tip</h3>
        <p class="build-tip">💡 ${escapeHtml(part.tip)}</p>
        <div class="modal-actions">
          ${wiring ? `<button class="btn btn-small btn-primary" type="button" data-goto-wiring="${wiring.join(",")}">Show in wiring diagram</button>` : ""}
          <button class="btn btn-small btn-secondary" type="button" data-close>Close</button>
        </div>
      </div>`;
    if (typeof partModal.showModal === "function") {
      partModal.showModal();
    } else {
      partModal.setAttribute("open", "");
    }
  }

  $("#partFilters").addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    partFilter = chip.dataset.filter;
    $$("#partFilters .chip").forEach((candidate) => {
      const active = candidate === chip;
      candidate.classList.toggle("is-active", active);
      candidate.setAttribute("aria-pressed", String(active));
    });
    renderParts();
  });
  partSearch.addEventListener("input", renderParts);
  partsGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-part]");
    if (button) openPart(button.dataset.part);
  });
  partModal.addEventListener("click", (event) => {
    if (event.target === partModal || event.target.closest("[data-close]")) {
      partModal.close();
      return;
    }
    const goto = event.target.closest("[data-goto-wiring]");
    if (goto) {
      partModal.close();
      FT.focusWiring(goto.dataset.gotoWiring.split(","));
      FT.scrollToId("wiring");
    }
  });
  renderParts();

  /* ---------- How it works ---------- */
  const stepList = $("#stepList");
  const flowDiagram = $("#flowDiagram");
  const stepPlay = $("#stepPlay");
  const stepProgress = $("#stepProgress");
  const STEP_MS = 4200;
  let stepIndex = 0;
  let stepStart = performance.now();
  let stepPlaying = false;
  let stepAutoStarted = false;

  stepList.innerHTML = FT.steps.map((step, index) => `
    <li class="step-item" data-step="${index}">
      <button type="button">
        <span class="step-num">0${index + 1}</span>
        <span class="step-body">
          <strong class="step-title">${escapeHtml(step.title)}</strong>
          <span class="step-text">${escapeHtml(step.text)}</span>
          <span class="step-code">${escapeHtml(step.code)}</span>
        </span>
      </button>
    </li>`).join("");

  function renderStepProgress(fraction) {
    const total = FT.steps.length;
    stepProgress.style.width = `${((stepIndex + fraction) / total) * 100}%`;
  }

  function setStep(index) {
    stepIndex = (index + FT.steps.length) % FT.steps.length;
    const step = FT.steps[stepIndex];
    $$(".step-item", stepList).forEach((item, itemIndex) => {
      const active = itemIndex === stepIndex;
      item.classList.toggle("is-active", active);
      item.querySelector("button").setAttribute("aria-current", active ? "step" : "false");
    });
    $$(".flow-node", flowDiagram).forEach((node) => node.classList.toggle("is-active", node.dataset.node === step.node));
    $$(".flow-link", flowDiagram).forEach((link) => link.classList.toggle("is-active", step.links.includes(link.dataset.link)));
    stepStart = performance.now();
    renderStepProgress(stepPlaying ? 0 : 1);
  }

  function stepLoop(now) {
    if (!stepPlaying) return;
    const fraction = (now - stepStart) / STEP_MS;
    if (fraction >= 1) {
      setStep(stepIndex + 1);
    } else {
      renderStepProgress(fraction);
    }
    requestAnimationFrame(stepLoop);
  }

  function setStepPlaying(playing) {
    stepPlaying = playing;
    stepPlay.querySelector("use").setAttribute("href", playing ? "#i-pause" : "#i-play");
    stepPlay.querySelector("span").textContent = playing ? "Pause" : "Play";
    if (playing) {
      stepStart = performance.now();
      requestAnimationFrame(stepLoop);
    } else {
      renderStepProgress(1);
    }
  }

  stepPlay.addEventListener("click", () => setStepPlaying(!stepPlaying));
  $("#stepPrev").addEventListener("click", () => setStep(stepIndex - 1));
  $("#stepNext").addEventListener("click", () => setStep(stepIndex + 1));
  stepList.addEventListener("click", (event) => {
    const item = event.target.closest(".step-item");
    if (item) setStep(Number(item.dataset.step));
  });

  const nodeToStep = (node) => FT.steps.findIndex((step) => step.node === node);
  flowDiagram.addEventListener("click", (event) => {
    const node = event.target.closest(".flow-node");
    if (node) setStep(nodeToStep(node.dataset.node));
  });
  flowDiagram.addEventListener("keydown", (event) => {
    const node = event.target.closest(".flow-node");
    if (node && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      setStep(nodeToStep(node.dataset.node));
    }
  });

  setStep(0);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !stepAutoStarted && !reducedMotion) {
          stepAutoStarted = true;
          setStepPlaying(true);
        } else if (!entry.isIntersecting && stepPlaying) {
          setStepPlaying(false);
        }
      });
    }, { threshold: 0.3 }).observe($("#how"));
  }

  /* ---------- Wiring explorer ---------- */
  const wiringSvg = $("#wiringSvg");
  const wiresGroup = $(".wires", wiringSvg);
  const wireEls = $$(".wire", wiringSvg);
  const compEls = $$(".w-comp", wiringSvg);
  const pinRows = $("#pinRows");
  const pinSearch = $("#pinSearch");
  const wiringInfo = $("#wiringInfo");
  const defaultInfo = wiringInfo.innerHTML;
  let legendType = "all";
  let compFilter = null;
  let pinnedWire = null;

  wireEls.forEach((wire) => {
    const hit = wire.querySelector("path").cloneNode();
    hit.classList.add("hit");
    wire.appendChild(hit);
  });

  pinRows.innerHTML = FT.pins.map((row, index) => {
    const wires = row.wires || [row.pin];
    const code = row.code === "–" ? "–" : `<code>${escapeHtml(row.code)}</code>`;
    return `
      <tr data-row="${index}" data-wires="${wires.join(" ")}" data-type="${row.type}" tabindex="0">
        <td>${escapeHtml(row.pin)}</td>
        <td>${code}</td>
        <td>${escapeHtml(row.to)}</td>
        <td><span class="type-badge" style="--c:var(--w-${row.type})"><i></i>${escapeHtml(FT.wireTypes[row.type])}</span></td>
        <td>${escapeHtml(row.note)}</td>
      </tr>`;
  }).join("");
  const rowEls = $$("tr", pinRows);

  function rowWires(rowEl) {
    return rowEl.dataset.wires ? rowEl.dataset.wires.split(" ").filter(Boolean) : [];
  }

  function describeRow(row) {
    const code = row.code === "–" ? "" : ` · <code>${escapeHtml(row.code)}</code>`;
    return `<b>${escapeHtml(row.pin)}</b>${code} → ${escapeHtml(row.to)}. ${escapeHtml(row.note)}.`;
  }

  function highlight(keys, sourceRow) {
    const wanted = new Set(keys);
    let any = false;
    wireEls.forEach((wire) => {
      const active = wanted.has(wire.dataset.pin);
      wire.classList.toggle("is-active", active);
      any = any || active;
    });
    wiresGroup.classList.toggle("has-focus", any);
    rowEls.forEach((rowEl) => {
      const active = sourceRow ? rowEl === sourceRow : rowWires(rowEl).some((key) => wanted.has(key));
      rowEl.classList.toggle("is-active", active && keys.length > 0);
    });
  }

  function clearHighlight() {
    if (pinnedWire) return;
    if (compFilter) {
      highlightComponentWires();
      return;
    }
    highlight([]);
    wiringInfo.innerHTML = defaultInfo;
  }

  function highlightComponentWires() {
    const keys = rowEls.filter((rowEl) => !rowEl.hidden).flatMap(rowWires);
    highlight(keys);
  }

  function applyPinFilters() {
    const query = pinSearch.value.trim().toLowerCase();
    rowEls.forEach((rowEl, index) => {
      const row = FT.pins[index];
      const typeOk = legendType === "all" || row.type === legendType;
      const compOk = !compFilter || row.comps.some((comp) => compFilter.includes(comp));
      const text = [row.pin, row.code, row.to, row.note, FT.wireTypes[row.type]].join(" ").toLowerCase();
      rowEl.hidden = !(typeOk && compOk && (!query || text.includes(query)));
    });
    wireEls.forEach((wire) => {
      wire.classList.toggle("is-hidden", legendType !== "all" && wire.dataset.type !== legendType);
    });
    compEls.forEach((comp) => comp.classList.toggle("is-active", Boolean(compFilter && compFilter.includes(comp.dataset.comp))));
  }

  FT.focusWiring = function (comps) {
    compFilter = comps && comps.length ? comps : null;
    pinnedWire = null;
    pinSearch.value = "";
    applyPinFilters();
    if (compFilter) {
      highlightComponentWires();
      const names = compFilter.map((comp) => FT.componentNames[comp] || comp).join(" & ");
      const count = rowEls.filter((rowEl) => !rowEl.hidden).length;
      wiringInfo.innerHTML = `Showing <b>${count} connections</b> for <b>${escapeHtml(names)}</b>. <button class="link-btn" type="button" data-wiring-clear>Show all</button>`;
    } else {
      highlight([]);
      wiringInfo.innerHTML = defaultInfo;
    }
  };

  function wireRow(key) {
    return rowEls.find((rowEl) => rowWires(rowEl).includes(key));
  }

  wireEls.forEach((wire) => {
    wire.addEventListener("mouseenter", () => {
      if (pinnedWire) return;
      const rowEl = wireRow(wire.dataset.pin);
      highlight([wire.dataset.pin]);
      if (rowEl) wiringInfo.innerHTML = describeRow(FT.pins[Number(rowEl.dataset.row)]);
    });
    wire.addEventListener("mouseleave", clearHighlight);
    wire.addEventListener("click", (event) => {
      event.stopPropagation();
      const key = wire.dataset.pin;
      pinnedWire = pinnedWire === key ? null : key;
      if (pinnedWire) {
        highlight([key]);
        const rowEl = wireRow(key);
        if (rowEl) {
          wiringInfo.innerHTML = `${describeRow(FT.pins[Number(rowEl.dataset.row)])} <span class="pin-desc">(pinned, click again to release)</span>`;
        }
      } else {
        clearHighlight();
      }
    });
  });

  rowEls.forEach((rowEl) => {
    const activate = () => {
      if (pinnedWire) return;
      highlight(rowWires(rowEl), rowEl);
      wiringInfo.innerHTML = describeRow(FT.pins[Number(rowEl.dataset.row)]);
    };
    rowEl.addEventListener("mouseenter", activate);
    rowEl.addEventListener("focus", activate);
    rowEl.addEventListener("mouseleave", clearHighlight);
    rowEl.addEventListener("blur", clearHighlight);
  });

  compEls.forEach((comp) => {
    const select = () => {
      const same = compFilter && compFilter.length === 1 && compFilter[0] === comp.dataset.comp;
      FT.focusWiring(same ? null : [comp.dataset.comp]);
    };
    comp.addEventListener("click", (event) => {
      event.stopPropagation();
      select();
    });
    comp.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
  });

  wiringSvg.addEventListener("click", () => {
    if (pinnedWire) {
      pinnedWire = null;
      clearHighlight();
    }
  });

  $("#wireLegend").addEventListener("click", (event) => {
    const chip = event.target.closest(".legend-chip");
    if (!chip) return;
    legendType = chip.dataset.type;
    $$("#wireLegend .legend-chip").forEach((candidate) => {
      const active = candidate === chip;
      candidate.classList.toggle("is-active", active);
      candidate.setAttribute("aria-pressed", String(active));
    });
    applyPinFilters();
  });

  pinSearch.addEventListener("input", applyPinFilters);
  $("#pinClear").addEventListener("click", () => {
    legendType = "all";
    $$("#wireLegend .legend-chip").forEach((chip) => {
      const active = chip.dataset.type === "all";
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
    FT.focusWiring(null);
  });
  wiringInfo.addEventListener("click", (event) => {
    if (event.target.closest("[data-wiring-clear]")) FT.focusWiring(null);
  });
  applyPinFilters();

  /* ---------- Build checklist ---------- */
  const buildList = $("#buildList");
  const buildRing = $("#buildRing");
  const buildPercent = $("#buildPercent");
  const buildText = $("#buildProgressText");
  const buildDone = new Set(FT.store.get("ft-build", []));

  buildList.innerHTML = FT.build.map((step, index) => {
    const done = buildDone.has(index);
    const number = String(index + 1).padStart(2, "0");
    return `
      <li class="build-item${done ? " is-done" : ""}" data-index="${index}">
        <div class="build-row">
          <label class="build-check">
            <input type="checkbox" ${done ? "checked" : ""} aria-label="Step ${index + 1} done: ${escapeHtml(step.title)}">
            <span class="check-ui"><svg aria-hidden="true"><use href="#i-check"/></svg></span>
          </label>
          <button class="build-toggle" type="button" aria-expanded="false" aria-controls="build-detail-${index}">
            <span class="build-num">${number}</span>
            <span class="build-title">${escapeHtml(step.title)}</span>
            <span class="build-time">⏱ ${escapeHtml(step.time)}</span>
            <svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg>
          </button>
        </div>
        <div class="build-detail" id="build-detail-${index}" hidden>
          <p>${escapeHtml(step.text)}</p>
          <ul>${step.list.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          <p class="build-tip">💡 ${escapeHtml(step.tip)}</p>
        </div>
      </li>`;
  }).join("");

  function setBuildOpen(item, open) {
    const toggle = $(".build-toggle", item);
    toggle.setAttribute("aria-expanded", String(open));
    $(".build-detail", item).hidden = !open;
  }

  function updateBuildProgress() {
    const total = FT.build.length;
    const percent = Math.round((buildDone.size / total) * 100);
    buildRing.style.setProperty("--p", String(percent));
    buildPercent.textContent = `${percent}%`;
    buildText.textContent = buildDone.size === total
      ? "All steps done. Time for a safe test! 🎉"
      : `${buildDone.size} of ${total} steps done`;
  }

  buildList.addEventListener("change", (event) => {
    const input = event.target.closest('input[type="checkbox"]');
    if (!input) return;
    const item = input.closest(".build-item");
    const index = Number(item.dataset.index);
    if (input.checked) {
      buildDone.add(index);
    } else {
      buildDone.delete(index);
    }
    item.classList.toggle("is-done", input.checked);
    FT.store.set("ft-build", Array.from(buildDone));
    updateBuildProgress();
    if (input.checked) {
      setBuildOpen(item, false);
      const nextItem = $$(".build-item", buildList).find((candidate) => !buildDone.has(Number(candidate.dataset.index)));
      if (nextItem) setBuildOpen(nextItem, true);
      if (buildDone.size === FT.build.length) {
        FT.toast("🎉 Build complete! Run your safe candle test.", "success", 3200);
      }
    }
  });

  buildList.addEventListener("click", (event) => {
    const toggle = event.target.closest(".build-toggle");
    if (!toggle) return;
    const item = toggle.closest(".build-item");
    setBuildOpen(item, toggle.getAttribute("aria-expanded") !== "true");
  });

  $("#buildReset").addEventListener("click", () => {
    buildDone.clear();
    FT.store.set("ft-build", []);
    $$(".build-item", buildList).forEach((item, index) => {
      item.classList.remove("is-done");
      $('input[type="checkbox"]', item).checked = false;
      setBuildOpen(item, index === 0);
    });
    updateBuildProgress();
    FT.toast("Build progress reset", "info", 1600);
  });

  const firstOpen = $$(".build-item", buildList).find((item) => !buildDone.has(Number(item.dataset.index)));
  if (firstOpen) setBuildOpen(firstOpen, true);
  updateBuildProgress();

  /* ---------- Impact ---------- */
  $("#appsGrid").innerHTML = FT.applications.map((app) => `
    <article class="card app-card" data-spotlight>
      <div class="app-icon" aria-hidden="true">${app.icon}</div>
      <h3>${escapeHtml(app.title)}</h3>
      <p>${escapeHtml(app.text)}</p>
    </article>`).join("");

  $("#prosList").innerHTML = FT.pros.map(([title, text]) => `<li><span aria-hidden="true">✅</span><span><b>${escapeHtml(title)}</b>: ${escapeHtml(text)}</span></li>`).join("");
  $("#consList").innerHTML = FT.cons.map(([title, text]) => `<li><span aria-hidden="true">⚠️</span><span><b>${escapeHtml(title)}</b>: ${escapeHtml(text)}</span></li>`).join("");

  $("#roadmapList").innerHTML = FT.roadmap.map((item) => {
    const link = FT.repo.newIssue("feature_request.yml", `[Idea]: ${item.title}`, { idea: item.text });
    return `
      <li class="card road-item" data-spotlight>
        <div class="road-top"><span class="road-icon" aria-hidden="true">${item.icon}</span><span class="road-status">planned</span></div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.text)}</p>
        <a class="road-link" href="${link}" target="_blank" rel="noopener">👍 Back this idea on GitHub →</a>
      </li>`;
  }).join("");

  $$(".team-card").forEach((card) => card.setAttribute("data-spotlight", ""));
  $$(".avatar img").forEach((img) => {
    img.addEventListener("error", () => img.parentElement.classList.add("is-fallback"));
  });

  /* ---------- Poster lightbox ---------- */
  const posterModal = $("#posterModal");

  function openPoster() {
    if (!posterModal) return;
    if (typeof posterModal.showModal === "function") {
      posterModal.showModal();
    } else {
      posterModal.setAttribute("open", "");
    }
  }

  FT.openPoster = openPoster;
  $("#posterOpen")?.addEventListener("click", openPoster);
  $("#posterView")?.addEventListener("click", openPoster);
  posterModal?.addEventListener("click", (event) => {
    if (event.target === posterModal || event.target.closest("[data-close]")) {
      posterModal.close();
    }
  });

  /* ---------- Quiz ---------- */
  const quizCard = $("#quizCard");
  let quiz = null;

  function quizDots() {
    return FT.quiz.map((_, index) => {
      let state = "";
      if (quiz.results[index] === true) state = "is-correct";
      else if (quiz.results[index] === false) state = "is-wrong";
      else if (index === quiz.index) state = "is-current";
      return `<i class="${state}"></i>`;
    }).join("");
  }

  function renderQuestion() {
    const question = FT.quiz[quiz.index];
    quizCard.innerHTML = `
      <div class="quiz-top">
        <span>Question ${quiz.index + 1} / ${FT.quiz.length}</span>
        <span class="quiz-dots" aria-hidden="true">${quizDots()}</span>
        <span>Score ${quiz.score}</span>
      </div>
      <h3 class="quiz-q">${escapeHtml(question.q)}</h3>
      <div class="quiz-options" role="group" aria-label="Answers">
        ${question.options.map((option, index) => `
          <button class="quiz-opt" type="button" data-option="${index}">
            <span class="quiz-key">${"ABCD"[index]}</span><span>${escapeHtml(option)}</span>
          </button>`).join("")}
      </div>
      <div class="quiz-feedback-slot"></div>
      <div class="quiz-actions"></div>`;
  }

  function answerQuestion(choice) {
    if (!quiz || quiz.answered) return;
    const question = FT.quiz[quiz.index];
    const correct = choice === question.answer;
    quiz.answered = true;
    quiz.results[quiz.index] = correct;
    if (correct) quiz.score += 1;

    $$(".quiz-opt", quizCard).forEach((button, index) => {
      button.disabled = true;
      if (index === question.answer) button.classList.add("is-correct");
      if (index === choice && !correct) button.classList.add("is-wrong");
    });
    $(".quiz-dots", quizCard).innerHTML = quizDots();
    $(".quiz-top span:last-child", quizCard).textContent = `Score ${quiz.score}`;
    $(".quiz-feedback-slot", quizCard).innerHTML = `
      <div class="quiz-feedback">
        <b class="${correct ? "good" : "bad"}">${correct ? "✅ Correct!" : "❌ Not quite."}</b> ${escapeHtml(question.explain)}
      </div>`;
    const last = quiz.index === FT.quiz.length - 1;
    $(".quiz-actions", quizCard).innerHTML = `<button class="btn btn-small btn-primary" type="button" data-quiz-next>${last ? "See my score" : "Next question →"}</button>`;
    $("[data-quiz-next]", quizCard).focus({ preventScroll: true });
  }

  function renderQuizResult() {
    const total = FT.quiz.length;
    const best = Math.max(FT.store.get("ft-quiz-best", 0), quiz.score);
    FT.store.set("ft-quiz-best", best);
    let grade = "💧 Keep exploring the simulator and the wiring, then try again.";
    if (quiz.score === total) grade = "🏆 Perfect! You know this robot inside out.";
    else if (quiz.score >= total * 0.75) grade = "🔥 Great job. You're viva-ready.";
    else if (quiz.score >= total / 2) grade = "👍 Good start. Take the code tour and try again.";
    quizCard.innerHTML = `
      <div class="quiz-result">
        <p class="eyebrow">Your score</p>
        <p class="quiz-score"><span class="grad-text">${quiz.score}</span> / ${total}</p>
        <p class="quiz-grade">${grade}</p>
        <p class="quiz-best">Best in this browser: ${best} / ${total}</p>
        <div class="quiz-actions">
          <button class="btn btn-primary" type="button" data-quiz-restart>Try again</button>
          <button class="btn btn-secondary" type="button" data-quiz-share>Copy my result</button>
        </div>
      </div>`;
    if (quiz.score === total) FT.toast("🏆 Perfect score!", "success");
  }

  function startQuiz() {
    quiz = { index: 0, score: 0, results: [], answered: false };
    renderQuestion();
  }

  quizCard.addEventListener("click", async (event) => {
    const option = event.target.closest("[data-option]");
    if (option) {
      answerQuestion(Number(option.dataset.option));
      return;
    }
    if (event.target.closest("[data-quiz-next]")) {
      if (quiz.index === FT.quiz.length - 1) {
        renderQuizResult();
      } else {
        quiz.index += 1;
        quiz.answered = false;
        renderQuestion();
      }
      return;
    }
    if (event.target.closest("[data-quiz-restart]")) {
      startQuiz();
      return;
    }
    if (event.target.closest("[data-quiz-share]")) {
      const pageUrl = `${location.origin}${location.pathname}#quiz`;
      const copied = await FT.copyText(`I scored ${quiz.score}/${FT.quiz.length} on the Fire Fighter Robot quiz 🔥 ${pageUrl}`);
      FT.toast(copied ? "📋 Result copied, share it!" : "Could not copy automatically", copied ? "success" : "info");
    }
  });

  quizCard.addEventListener("keydown", (event) => {
    if (!quiz || quiz.answered || event.target.closest("input")) return;
    const keyMap = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 };
    const choice = keyMap[event.key.toLowerCase()];
    if (choice !== undefined && choice < FT.quiz[quiz.index].options.length) {
      answerQuestion(choice);
    }
  });

  startQuiz();

  /* ---------- Command palette ---------- */
  const palette = $("#palette");
  const paletteInput = $("#paletteInput");
  const paletteList = $("#paletteList");
  let paletteItems = [];
  let paletteIndex = 0;

  function renderPalette() {
    const query = paletteInput.value.trim().toLowerCase();
    paletteItems = FT.palette.filter((item) => !query || item.label.toLowerCase().includes(query));
    paletteIndex = Math.min(paletteIndex, Math.max(0, paletteItems.length - 1));
    paletteList.innerHTML = paletteItems.length
      ? paletteItems.map((item, index) => `
        <li class="palette-item" role="option" id="pal-${index}" data-index="${index}" aria-selected="${index === paletteIndex}">
          <span class="pi-icon" aria-hidden="true">${item.icon}</span>
          <span>${escapeHtml(item.label)}</span>
          <span class="pi-hint">${escapeHtml(item.hint || "section")}</span>
        </li>`).join("")
      : `<li class="palette-empty">No matches for “${escapeHtml(query)}”</li>`;
    if (paletteItems.length) {
      paletteInput.setAttribute("aria-activedescendant", `pal-${paletteIndex}`);
      const selected = $(`#pal-${paletteIndex}`, paletteList);
      if (selected) selected.scrollIntoView({ block: "nearest" });
    } else {
      paletteInput.removeAttribute("aria-activedescendant");
    }
  }

  function openPalette() {
    paletteInput.value = "";
    paletteIndex = 0;
    renderPalette();
    if (typeof palette.showModal === "function") {
      palette.showModal();
    } else {
      palette.setAttribute("open", "");
    }
    paletteInput.focus();
  }

  function runPaletteItem(item) {
    palette.close();
    if (item.href) {
      FT.scrollToId(item.href.slice(1));
    } else if (item.url) {
      window.open(item.url, "_blank", "noopener");
    } else if (item.action === "theme") {
      FT.toggleTheme();
    } else if (item.action === "copy-code" && FT.copyFirmware) {
      FT.copyFirmware();
    } else if (item.action === "sim-flame" && FT.sim) {
      FT.scrollToId("simulator");
      FT.sim.addFlame();
    }
  }

  paletteInput.addEventListener("input", () => {
    paletteIndex = 0;
    renderPalette();
  });
  paletteInput.addEventListener("keydown", (event) => {
    if (!paletteItems.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      paletteIndex = (paletteIndex + 1) % paletteItems.length;
      renderPalette();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      paletteIndex = (paletteIndex - 1 + paletteItems.length) % paletteItems.length;
      renderPalette();
    } else if (event.key === "Enter") {
      event.preventDefault();
      runPaletteItem(paletteItems[paletteIndex]);
    }
  });
  paletteList.addEventListener("click", (event) => {
    const item = event.target.closest("[data-index]");
    if (item) runPaletteItem(paletteItems[Number(item.dataset.index)]);
  });
  paletteList.addEventListener("mousemove", (event) => {
    const item = event.target.closest("[data-index]");
    if (item && Number(item.dataset.index) !== paletteIndex) {
      paletteIndex = Number(item.dataset.index);
      $$(".palette-item", paletteList).forEach((li) => li.setAttribute("aria-selected", String(li === item)));
    }
  });
  palette.addEventListener("click", (event) => {
    if (event.target === palette) palette.close();
  });
  $("#paletteOpen").addEventListener("click", openPalette);

  document.addEventListener("keydown", (event) => {
    const typing = event.target.closest && event.target.closest("input, textarea, select, [contenteditable='true']");
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (palette.open) {
        palette.close();
      } else {
        openPalette();
      }
    } else if (event.key === "/" && !typing && !palette.open) {
      event.preventDefault();
      openPalette();
    }
  });

  /* ---------- Live repository stats ---------- */
  const statsTarget = $(".repo-stats");
  let statsLoaded = false;

  function loadRepoStats() {
    if (statsLoaded) return;
    statsLoaded = true;
    fetch(FT.repo.api, { headers: { Accept: "application/vnd.github+json" } })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data) => {
        $("#ghStars").textContent = data.stargazers_count;
        $("#ghForks").textContent = data.forks_count;
        $("#ghIssues").textContent = data.open_issues_count;
      })
      .catch(() => {
        /* offline or rate-limited: keep the placeholders */
      });
  }

  if (statsTarget && "IntersectionObserver" in window) {
    new IntersectionObserver((entries, observer) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        loadRepoStats();
        observer.disconnect();
      }
    }, { rootMargin: "300px" }).observe(statsTarget);
  } else {
    loadRepoStats();
  }
})();
