/* ==========================================================================
   FIRETECH · interactive hero
   Rising embers + a robot whose servo nozzle follows the pointer.
   Click / hold (or tap) to spray water and douse the embers.
   ========================================================================== */
(function () {
  "use strict";

  const FT = window.FT || (window.FT = {});
  const hero = document.getElementById("home");
  const canvas = document.getElementById("heroCanvas");
  if (!hero || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const counterEl = document.getElementById("heroCounter");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const embers = [];
  const drops = [];
  const puffs = [];
  const pointer = { x: 0, y: 0, active: false, down: false, lastMove: -1e9 };
  const robot = { x: 0, y: 0, s: 1 };

  let width = 0;
  let height = 0;
  let emberTarget = 60;
  let aim = -Math.PI * 0.8;
  let tank = 1;
  let doused = 0;
  let sprayCarry = 0;
  let running = false;
  let inView = true;
  let lastTime = 0;
  let emptyWarned = false;
  let isLight = document.documentElement.dataset.theme === "light";

  const PIVOT = { x: -40, y: -118 };
  const NOZZLE_LENGTH = 64;

  /* ---------- Setup ---------- */
  function resize() {
    const rect = hero.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (width >= 980) {
      robot.s = Math.max(0.85, Math.min(1.35, height / 640));
      robot.x = width * 0.77;
      robot.y = height * 0.74;
    } else {
      robot.s = width < 520 ? 0.62 : 0.78;
      robot.x = width * (width < 520 ? 0.5 : 0.56);
      robot.y = height - 92;
    }

    emberTarget = Math.round(Math.min(120, Math.max(36, (width * height) / 13000)));
    if (embers.length > emberTarget) embers.length = emberTarget;
    if (reducedMotion) {
      seedEmbers();
      draw(performance.now());
    }
  }

  function makeEmber(anywhere) {
    return {
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : height + 10 + Math.random() * 40,
      vx: (Math.random() - 0.5) * 18,
      vy: -(28 + Math.random() * 70),
      size: 0.9 + Math.random() * 2.2,
      hue: 14 + Math.random() * 30,
      age: anywhere ? Math.random() * 3 : 0,
      life: 4 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      freq: 0.8 + Math.random() * 1.6,
    };
  }

  function seedEmbers() {
    while (embers.length < emberTarget) embers.push(makeEmber(true));
  }

  function pivotPos() {
    return { x: robot.x + PIVOT.x * robot.s, y: robot.y + PIVOT.y * robot.s };
  }

  function nozzleTip() {
    const pivot = pivotPos();
    const length = NOZZLE_LENGTH * robot.s;
    return { x: pivot.x + Math.cos(aim) * length, y: pivot.y + Math.sin(aim) * length };
  }

  /* ---------- Simulation ---------- */
  function spawnDrop() {
    const tip = nozzleTip();
    const spread = (Math.random() - 0.5) * 0.09;
    const speed = (800 + Math.random() * 200) * Math.max(0.75, robot.s);
    drops.push({
      x: tip.x,
      y: tip.y,
      px: tip.x,
      py: tip.y,
      vx: Math.cos(aim + spread) * speed,
      vy: Math.sin(aim + spread) * speed,
      age: 0,
      r: 1.6 + Math.random() * 1.6,
    });
    if (drops.length > 420) drops.shift();
  }

  function douse(ember) {
    puffs.push({ x: ember.x, y: ember.y, r: 4, age: 0, life: 0.7 });
    Object.assign(ember, makeEmber(false));
    doused += 1;
    if (counterEl) counterEl.textContent = String(doused);
    if (FT.toast && (doused === 25 || doused === 100 || doused === 250)) {
      const messages = {
        25: "🔥 25 embers doused, nice aim!",
        100: "🧯 100 embers! Fire-crew material.",
        250: "🏆 250 embers. The robot salutes you.",
      };
      FT.toast(messages[doused], "fire");
    }
  }

  function update(dt, now) {
    while (embers.length < emberTarget) embers.push(makeEmber(false));

    embers.forEach((ember) => {
      ember.age += dt;
      ember.x += (ember.vx + Math.sin(ember.age * ember.freq + ember.phase) * 12) * dt;
      ember.y += ember.vy * dt;
      if (ember.y < -20 || ember.age > ember.life) Object.assign(ember, makeEmber(false));
    });

    let target;
    if (pointer.active && now - pointer.lastMove < 4000) {
      const pivot = pivotPos();
      target = Math.atan2(pointer.y - pivot.y, pointer.x - pivot.x);
      if (target > 0) target = target > Math.PI / 2 ? -Math.PI : 0;
    } else {
      target = -Math.PI * 0.74 + Math.sin(now / 1100) * 0.5;
    }
    const maxStep = 5.5 * dt;
    aim += Math.max(-maxStep, Math.min(maxStep, target - aim));

    if (pointer.down && tank > 0.02) {
      sprayCarry += dt * 70;
      while (sprayCarry >= 1) {
        sprayCarry -= 1;
        spawnDrop();
      }
      tank = Math.max(0, tank - dt * 0.085);
      if (tank <= 0.02 && !emptyWarned && FT.toast) {
        emptyWarned = true;
        FT.toast("💧 Tank empty! Let go for a moment to refill.", "info");
      }
    } else {
      tank = Math.min(1, tank + dt * (pointer.down ? 0.01 : 0.06));
      if (tank > 0.5) emptyWarned = false;
    }

    const gravity = 1300 * Math.max(0.75, robot.s);
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i];
      drop.px = drop.x;
      drop.py = drop.y;
      drop.vy += gravity * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.age += dt;
      let hit = false;
      for (let j = 0; j < embers.length; j += 1) {
        const ember = embers[j];
        const dx = ember.x - drop.x;
        const dy = ember.y - drop.y;
        const reach = 12 + ember.size * 2;
        if (dx * dx + dy * dy < reach * reach) {
          douse(ember);
          hit = true;
          break;
        }
      }
      if (hit || drop.age > 2 || drop.y > height + 20 || drop.x < -20 || drop.x > width + 20) {
        drops.splice(i, 1);
      }
    }

    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const puff = puffs[i];
      puff.age += dt;
      puff.r += 26 * dt;
      puff.y -= 22 * dt;
      if (puff.age > puff.life) puffs.splice(i, 1);
    }
  }

  /* ---------- Drawing ---------- */
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function sensorHeat() {
    const fx = robot.x - 96 * robot.s;
    const fy = robot.y - 76 * robot.s;
    let best = Infinity;
    embers.forEach((ember) => {
      const d = Math.hypot(ember.x - fx, ember.y - fy);
      if (ember.x < fx + 20 && d < best) best = d;
    });
    return Math.max(0, 1 - best / (190 * robot.s));
  }

  function drawRobot(now) {
    const heat = sensorHeat();
    ctx.save();
    ctx.translate(robot.x, robot.y);
    ctx.scale(robot.s, robot.s);

    ctx.fillStyle = isLight ? "rgba(90, 45, 0, 0.16)" : "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 118, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // antenna
    ctx.strokeStyle = "#4b5568";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(80, -100);
    ctx.lineTo(80, -150);
    ctx.stroke();
    const blink = Math.sin(now / 260) > 0.2;
    ctx.fillStyle = blink ? "#22c55e" : "#14532d";
    ctx.beginPath();
    ctx.arc(80, -153, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // water tank
    roundRect(12, -154, 60, 54, 9);
    ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
    ctx.fill();
    ctx.save();
    ctx.clip();
    const level = 48 * tank;
    const waveY = -102 - level;
    ctx.fillStyle = "rgba(56, 189, 248, 0.6)";
    ctx.beginPath();
    ctx.moveTo(12, -100);
    for (let x = 12; x <= 72; x += 4) {
      ctx.lineTo(x, waveY + Math.sin(now / 300 + x / 7) * 1.6);
    }
    ctx.lineTo(72, -100);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    roundRect(12, -154, 60, 54, 9);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // hose
    ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, -112);
    ctx.quadraticCurveTo(-12, -146, PIVOT.x + 6, PIVOT.y - 4);
    ctx.stroke();

    // body
    const bodyGradient = ctx.createLinearGradient(0, -100, 0, -28);
    bodyGradient.addColorStop(0, "#2c3346");
    bodyGradient.addColorStop(1, "#141824");
    roundRect(-88, -100, 176, 72, 16);
    ctx.fillStyle = bodyGradient;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const stripe = ctx.createLinearGradient(-88, 0, 88, 0);
    stripe.addColorStop(0, "#ff3d00");
    stripe.addColorStop(0.55, "#ff7a00");
    stripe.addColorStop(1, "#ffc94d");
    ctx.fillStyle = stripe;
    ctx.fillRect(-88, -66, 176, 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(-88, -100, 176, 14);
    ctx.restore();
    roundRect(-88, -100, 176, 72, 16);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.fillText("FT-01", -18, -76);

    // sensor board with two IR "eyes"
    roundRect(-102, -92, 16, 34, 4);
    ctx.fillStyle = "#1d4ed8";
    ctx.fill();
    [-84, -66].forEach((eyeY) => {
      if (heat > 0.05) {
        const glow = ctx.createRadialGradient(-97, eyeY, 0, -97, eyeY, 22);
        glow.addColorStop(0, `rgba(255, 122, 0, ${0.75 * heat})`);
        glow.addColorStop(1, "rgba(255, 122, 0, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(-97, eyeY, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = heat > 0.35 ? "#ffb347" : "#0b1120";
      ctx.beginPath();
      ctx.arc(-97, eyeY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // wheels
    [-54, 54].forEach((wheelX) => {
      ctx.fillStyle = "#0b0d13";
      ctx.beginPath();
      ctx.arc(wheelX, -28, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffc94d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wheelX, -28, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#3a4256";
      ctx.beginPath();
      ctx.arc(wheelX, -28, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // servo + nozzle
    roundRect(-62, -118, 44, 20, 4);
    ctx.fillStyle = "#2563eb";
    ctx.fill();
    ctx.save();
    ctx.translate(PIVOT.x, PIVOT.y);
    ctx.rotate(aim);
    const metal = ctx.createLinearGradient(0, -6, 0, 6);
    metal.addColorStop(0, "#e2e8f0");
    metal.addColorStop(1, "#64748b");
    roundRect(-6, -6, NOZZLE_LENGTH + 2, 12, 6);
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(NOZZLE_LENGTH - 8, -7, 10, 14);
    ctx.restore();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function draw(now) {
    ctx.clearRect(0, 0, width, height);

    ctx.globalCompositeOperation = isLight ? "source-over" : "lighter";
    embers.forEach((ember) => {
      const fade = Math.min(1, ember.age * 2) * Math.max(0, 1 - ember.age / ember.life);
      const flicker = 0.6 + 0.4 * Math.sin(now / 120 + ember.phase);
      const alpha = fade * flicker;
      ctx.fillStyle = `hsla(${ember.hue}, 100%, ${isLight ? 50 : 60}%, ${alpha * 0.18})`;
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, ember.size * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsla(${ember.hue + 12}, 100%, ${isLight ? 52 : 70}%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, ember.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";

    puffs.forEach((puff) => {
      const alpha = 0.35 * (1 - puff.age / puff.life);
      ctx.fillStyle = isLight ? `rgba(100, 116, 139, ${alpha})` : `rgba(226, 232, 240, ${alpha})`;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.lineCap = "round";
    drops.forEach((drop) => {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = drop.r;
      ctx.beginPath();
      ctx.moveTo(drop.px, drop.py);
      ctx.lineTo(drop.x, drop.y);
      ctx.stroke();
      ctx.fillStyle = "rgba(186, 230, 253, 0.95)";
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, drop.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    });

    drawRobot(now);
  }

  /* ---------- Loop ---------- */
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt, now);
    draw(now);
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || reducedMotion || !inView || document.hidden) return;
    running = true;
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
  }

  /* ---------- Input ---------- */
  function toLocal(event) {
    const rect = hero.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  hero.addEventListener("pointermove", (event) => {
    const point = toLocal(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = true;
    pointer.lastMove = performance.now();
  });

  hero.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest("a, button, input, label, .pill")) return;
    const point = toLocal(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = true;
    pointer.down = true;
    pointer.lastMove = performance.now();
    if (event.pointerType === "mouse") event.preventDefault();
    if (reducedMotion) {
      aim = Math.min(0, Math.max(-Math.PI, Math.atan2(point.y - pivotPos().y, point.x - pivotPos().x)));
      draw(performance.now());
    }
  });

  window.addEventListener("pointerup", () => {
    pointer.down = false;
  });
  hero.addEventListener("pointercancel", () => {
    pointer.down = false;
  });
  hero.addEventListener("pointerleave", () => {
    pointer.down = false;
    pointer.active = false;
  });

  document.addEventListener("ft:themechange", (event) => {
    isLight = event.detail.theme === "light";
    if (reducedMotion) draw(performance.now());
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) {
        start();
      } else {
        stop();
      }
    }).observe(hero);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(hero);
  } else {
    window.addEventListener("resize", resize);
  }

  resize();
  seedEmbers();
  if (reducedMotion) {
    draw(performance.now());
  } else {
    start();
  }
})();
