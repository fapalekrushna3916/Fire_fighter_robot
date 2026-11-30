/* ==========================================================================
   FIRETECH · firmware simulator ("digital twin")
   Emulates FireFighterRobot.ino line by line: same pins, same timings,
   same loop(). The physics (IR levels, spray, tank) are simplified models
   for teaching, not measurements of the real robot.
   ========================================================================== */
(function () {
  "use strict";

  const FT = window.FT || (window.FT = {});
  const canvas = document.getElementById("simCanvas");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const escapeHtml = FT.escapeHtml || ((value) => String(value));

  /* ---------- Firmware constants (mirror config.h) ---------- */
  const LOW = 0;
  const HIGH = 1;
  const FLAME_ACTIVE = LOW;
  const SERVO_CENTER_DEG = 90;
  const SERVO_SWEEP_START_DEG = 45;
  const SERVO_SWEEP_END_DEG = 135;
  const SWEEP_STEP_MS = 700;
  const PUMP_ON_MS = 3000;
  const LOOP_DELAY_MS = 100;

  /* ---------- Model constants (assumed, for teaching) ---------- */
  const WORLD = { w: 240, h: 152 };        // arena in cm (same aspect ratio as the canvas)
  const MOBILE_VIEW_W = 150;               // cm visible on narrow screens (camera follows the robot)
  const D0 = 60;                           // cm: on-axis range of a full flame at the mid pot setting
  const CONE_HALF = 30;                    // ° half-angle of each sensor's field of view
  const SENSOR_SPLAY = 10;                 // ° each sensor is turned outward
  const SPRAY_REACH = 70;                  // cm
  const SPRAY_HALF = 7;                    // ° half-angle of the water jet
  const SERVO_SPEED = 600;                 // °/s, typical micro servo
  const TANK_ML = 300;
  const PUMP_FLOW = 25;                    // ml/s
  const MAX_FLAMES = 6;

  const TRACE = [
    { id: "head", text: "void loop() {" },
    { id: "readL", text: "  int leftValue = digitalRead(LEFT_FLAME);", val: "left" },
    { id: "readR", text: "  int rightValue = digitalRead(RIGHT_FLAME);", val: "right" },
    { id: "print", text: "  Serial.print(...);  // \"Left: x Right: y\"" },
    { id: "decide", text: "  bool fireDetected =" },
    { id: "decide", text: "    (leftValue == FLAME_ACTIVE || rightValue == FLAME_ACTIVE);", val: "fire" },
    { id: "if", text: "  if (fireDetected) {" },
    { id: "stop", text: "    stopMotors();" },
    { id: "sweep", text: "    sweepNozzle();  // 45° → 135° → 90°" },
    { id: "spray", text: "    sprayWater();   // pump ON for 3 s" },
    { id: "else", text: "  } else {" },
    { id: "pumpLow", text: "    digitalWrite(PUMP_PIN, LOW);" },
    { id: "stop2", text: "    stopMotors();" },
    { id: "center", text: "    waterServo.write(SERVO_CENTER_DEG);" },
    { id: "close", text: "  }" },
    { id: "delay", text: "  delay(LOOP_DELAY_MS);  // 100 ms" },
    { id: "end", text: "}" },
  ];

  /* ---------- State ---------- */
  const robot = { x: 120, y: 112, heading: 0 };
  const view = { k: 1, ox: 0, oy: 0, w: WORLD.w, h: WORLD.h, zoomed: false };
  let flames = [];
  let chars = [];
  let smokes = [];
  let water = [];
  let nextFlameId = 1;
  let selectedFlame = null;
  let simTime = 0;
  let speed = 1;
  let playing = true;
  let inView = false;
  let sensitivity = 50;
  let sunlight = false;
  let showCones = true;
  let tankMl = TANK_ML;
  let doused = 0;
  let lastFlameToast = -10;
  let dpr = 1;
  let cssWidth = 0;
  let cssHeight = 0;
  let lastFrame = 0;
  let isLight = document.documentElement.dataset.theme === "light";

  const ambient = [0, 0];
  const liveLevel = [0, 0];
  const heat = {};
  const serialQueue = [];
  let lastStatusKey = "";

  const fw = {
    pc: "readL",
    wait: 0,
    blocking: null,
    leftValue: HIGH,
    rightValue: HIGH,
    fire: false,
    pump: false,
    servoTarget: SERVO_CENTER_DEG,
    servoAngle: SERVO_CENTER_DEG,
    opsExecuted: 0,
  };

  /* ---------- Geometry helpers ---------- */
  const rad = (deg) => (deg * Math.PI) / 180;
  const deg = (radians) => (radians * 180) / Math.PI;
  const wrapDeg = (angle) => ((((angle + 180) % 360) + 360) % 360) - 180;
  const compass = (dx, dy) => deg(Math.atan2(dx, -dy));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function localToWorld(lx, ly) {
    const t = rad(robot.heading);
    return {
      x: robot.x + lx * Math.cos(t) - ly * Math.sin(t),
      y: robot.y + lx * Math.sin(t) + ly * Math.cos(t),
    };
  }

  function worldToLocal(wx, wy) {
    const t = rad(robot.heading);
    const dx = wx - robot.x;
    const dy = wy - robot.y;
    return {
      x: dx * Math.cos(t) + dy * Math.sin(t),
      y: -dx * Math.sin(t) + dy * Math.cos(t),
    };
  }

  function sensorPose(index) {
    const point = localToWorld(index === 0 ? -7 : 7, -12);
    return { x: point.x, y: point.y, heading: robot.heading + (index === 0 ? -SENSOR_SPLAY : SENSOR_SPLAY) };
  }

  function nozzleRelative() {
    return SERVO_CENTER_DEG - fw.servoAngle;
  }

  function nozzleTip() {
    const rel = rad(nozzleRelative());
    return localToWorld(9 * Math.sin(rel), -9.5 - 9 * Math.cos(rel));
  }

  function threshold() {
    return Math.pow(4, 1 - (2 * sensitivity) / 100);
  }

  function flameRadius(flame) {
    return 3 + 7 * flame.intensity;
  }

  /* ---------- Sensors ---------- */
  function irLevel(index) {
    const sensor = sensorPose(index);
    let level = ambient[index];
    flames.forEach((flame) => {
      const dx = flame.x - sensor.x;
      const dy = flame.y - sensor.y;
      const distance = Math.hypot(dx, dy);
      const alpha = wrapDeg(compass(dx, dy) - sensor.heading);
      if (Math.abs(alpha) >= CONE_HALF) return;
      const cone = Math.cos(rad((alpha * 90) / CONE_HALF));
      level += flame.intensity * Math.pow(D0 / Math.max(distance, 6), 2) * cone;
    });
    return level;
  }

  function digitalReadSensor(index) {
    return irLevel(index) > threshold() ? LOW : HIGH;
  }

  function updateAmbient() {
    if (!sunlight) {
      ambient[0] = 0.02;
      ambient[1] = 0.02;
      return;
    }
    [0, 1].forEach((index) => {
      const a = 0.5 + 0.5 * Math.sin(simTime * 1.9 + index * 1.3);
      const b = 0.5 + 0.5 * Math.sin(simTime * 0.61 + index * 2.1);
      ambient[index] = 0.48 + 0.32 * a * b;
    });
  }

  /* ---------- Firmware emulation ---------- */
  function servoWrite(angle) {
    fw.servoTarget = angle;
  }

  function serialPrintln(text) {
    serialQueue.push({ time: simTime, text });
  }

  const PROGRAM = {
    readL: { line: "readL", run: () => { fw.leftValue = digitalReadSensor(0); return { next: "readR" }; } },
    readR: { line: "readR", run: () => { fw.rightValue = digitalReadSensor(1); return { next: "print" }; } },
    print: { line: "print", run: () => { serialPrintln(`Left: ${fw.leftValue} Right: ${fw.rightValue}`); return { next: "decide" }; } },
    decide: { line: "decide", run: () => { fw.fire = fw.leftValue === FLAME_ACTIVE || fw.rightValue === FLAME_ACTIVE; return { next: "if" }; } },
    if: { line: "if", run: () => ({ next: fw.fire ? "stop" : "else" }) },
    stop: { line: "stop", run: () => ({ next: "sweepA" }) },
    sweepA: { line: "sweep", sub: `sweepNozzle(): servo → ${SERVO_SWEEP_START_DEG}°, delay(${SWEEP_STEP_MS})`, run: () => { servoWrite(SERVO_SWEEP_START_DEG); return { next: "sweepB", wait: SWEEP_STEP_MS }; } },
    sweepB: { line: "sweep", sub: `sweepNozzle(): servo → ${SERVO_SWEEP_END_DEG}°, delay(${SWEEP_STEP_MS})`, run: () => { servoWrite(SERVO_SWEEP_END_DEG); return { next: "center", wait: SWEEP_STEP_MS }; } },
    center: { line: "sweep", sub: `sweepNozzle(): servo → ${SERVO_CENTER_DEG}°`, run: () => { servoWrite(SERVO_CENTER_DEG); return { next: "pumpOn" }; } },
    pumpOn: { line: "spray", sub: `sprayWater(): PUMP_PIN HIGH, delay(${PUMP_ON_MS})`, run: () => { fw.pump = true; return { next: "pumpOff", wait: PUMP_ON_MS }; } },
    pumpOff: { line: "spray", sub: "sprayWater(): PUMP_PIN LOW", run: () => { fw.pump = false; return { next: "loopDelay" }; } },
    else: { line: "else", run: () => ({ next: "pumpLow" }) },
    pumpLow: { line: "pumpLow", run: () => { fw.pump = false; return { next: "stop2" }; } },
    stop2: { line: "stop2", run: () => ({ next: "center2" }) },
    center2: { line: "center", run: () => { servoWrite(SERVO_CENTER_DEG); return { next: "loopDelay" }; } },
    loopDelay: { line: "delay", sub: `delay(${LOOP_DELAY_MS})`, run: () => ({ next: "readL", wait: LOOP_DELAY_MS }) },
  };

  function runFirmware(dtMs, maxOps) {
    fw.wait -= dtMs;
    let count = 0;
    while (fw.wait <= 0 && count < maxOps) {
      const op = PROGRAM[fw.pc];
      const result = op.run();
      heat[op.line] = 1;
      fw.opsExecuted += 1;
      count += 1;
      fw.pc = result.next;
      if (result.wait) {
        fw.wait += result.wait;
        fw.blocking = op;
      } else {
        fw.blocking = null;
      }
    }
    return count;
  }

  /* ---------- Physics ---------- */
  function updateServo(dt) {
    const diff = fw.servoTarget - fw.servoAngle;
    const step = SERVO_SPEED * dt;
    fw.servoAngle += clamp(diff, -step, step);
  }

  function updateWater(dt) {
    const spraying = fw.pump && tankMl > 0;
    if (fw.pump) tankMl = Math.max(0, tankMl - PUMP_FLOW * dt);

    if (spraying) {
      const tip = nozzleTip();
      const heading = robot.heading + nozzleRelative();
      const emit = Math.min(12, Math.round(60 * dt + Math.random()));
      for (let i = 0; i < emit; i += 1) {
        const angle = rad(heading + (Math.random() - 0.5) * SPRAY_HALF * 1.6);
        const speedCm = 170 + Math.random() * 40;
        water.push({
          x: tip.x,
          y: tip.y,
          vx: Math.sin(angle) * speedCm,
          vy: -Math.cos(angle) * speedCm,
          age: 0,
          life: (SPRAY_REACH / speedCm) * (0.85 + Math.random() * 0.3),
        });
      }

      flames.forEach((flame) => {
        const dx = flame.x - tip.x;
        const dy = flame.y - tip.y;
        const distance = Math.hypot(dx, dy);
        const radius = flameRadius(flame);
        const beta = Math.abs(wrapDeg(compass(dx, dy) - heading));
        const halfWidth = deg(Math.atan2(radius, Math.max(distance, 0.1)));
        if (distance <= SPRAY_REACH + radius && beta <= SPRAY_HALF + halfWidth) {
          const strength = distance < SPRAY_REACH * 0.6 ? 1 : 0.6;
          flame.intensity -= 0.5 * strength * dt;
          flame.lastHit = simTime;
          if (Math.random() < 0.5) {
            smokes.push({ x: flame.x + (Math.random() - 0.5) * radius, y: flame.y + (Math.random() - 0.5) * radius, r: 2, age: 0, life: 0.9, steam: true });
          }
        }
      });
    }

    for (let i = water.length - 1; i >= 0; i -= 1) {
      const drop = water[i];
      drop.age += dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.age > drop.life) water.splice(i, 1);
    }
    if (water.length > 600) water.splice(0, water.length - 600);
  }

  function updateFlames(dt) {
    for (let i = flames.length - 1; i >= 0; i -= 1) {
      const flame = flames[i];
      if (flame.intensity <= 0.04) {
        flames.splice(i, 1);
        if (selectedFlame === flame) selectedFlame = null;
        chars.push({ x: flame.x, y: flame.y, age: 0 });
        for (let s = 0; s < 6; s += 1) {
          smokes.push({ x: flame.x + (Math.random() - 0.5) * 6, y: flame.y + (Math.random() - 0.5) * 6, r: 3, age: 0, life: 1.6, steam: false });
        }
        doused += 1;
        $("simDoused").textContent = String(doused);
        if (FT.toast && simTime - lastFlameToast > 2) {
          lastFlameToast = simTime;
          FT.toast(flames.length ? "🔥 Flame out!" : "✅ All flames out! Click the floor to light another.", "success");
        }
        continue;
      }
      if (simTime - flame.lastHit > 1.2) {
        flame.intensity = Math.min(1, flame.intensity + 0.035 * dt);
      }
    }

    for (let i = smokes.length - 1; i >= 0; i -= 1) {
      const smoke = smokes[i];
      smoke.age += dt;
      smoke.r += (smoke.steam ? 6 : 9) * dt;
      if (smoke.age > smoke.life) smokes.splice(i, 1);
    }
    for (let i = chars.length - 1; i >= 0; i -= 1) {
      chars[i].age += dt;
      if (chars[i].age > 10) chars.splice(i, 1);
    }
  }

  function simulate(dtMs, maxOps) {
    const dt = dtMs / 1000;
    simTime += dt;
    updateAmbient();
    const ops = runFirmware(dtMs, maxOps);
    updateServo(dt);
    updateWater(dt);
    updateFlames(dt);
    return ops;
  }

  /* ---------- Rendering ---------- */
  function palette() {
    return isLight
      ? { floor: "#eef0f4", minor: "rgba(15,23,42,0.05)", major: "rgba(15,23,42,0.1)", text: "#475569", body: "#334155", char: "rgba(60,40,20,", smoke: "100,116,139", handle: "#ffffff" }
      : { floor: "#10131b", minor: "rgba(255,255,255,0.035)", major: "rgba(255,255,255,0.075)", text: "#8d95a5", body: "#262c3b", char: "rgba(0,0,0,", smoke: "203,213,225", handle: "#1b2030" };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssWidth = rect.width;
    cssHeight = rect.width * (WORLD.h / WORLD.w);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    updateView(true);
    render();
  }

  // Narrow screens show a zoomed window of the arena that follows the robot.
  function updateView(immediate) {
    view.zoomed = cssWidth > 0 && cssWidth < 600;
    view.w = view.zoomed ? MOBILE_VIEW_W : WORLD.w;
    view.k = cssWidth / view.w;
    view.h = cssHeight / view.k;
    if (!view.zoomed) {
      view.ox = 0;
      view.oy = 0;
      return;
    }
    const targetX = clamp(robot.x - view.w / 2, 0, WORLD.w - view.w);
    const targetY = clamp(robot.y - view.h * 0.7, 0, WORLD.h - view.h);
    if (immediate) {
      view.ox = targetX;
      view.oy = targetY;
    } else {
      view.ox += (targetX - view.ox) * 0.12;
      view.oy += (targetY - view.oy) * 0.12;
    }
  }

  function drawLobe(index, colors) {
    const sensor = sensorPose(index);
    const effective = threshold() - ambient[index];
    const saturated = effective <= 0.02;
    const fullRange = saturated ? 400 : Math.min(400, D0 / Math.sqrt(effective));
    const detecting = liveLevel[index] > threshold();
    ctx.beginPath();
    ctx.moveTo(sensor.x, sensor.y);
    for (let alpha = -CONE_HALF; alpha <= CONE_HALF + 0.01; alpha += 2) {
      const r = fullRange * Math.sqrt(Math.max(0, Math.cos(rad((alpha * 90) / CONE_HALF))));
      const a = rad(sensor.heading + alpha);
      ctx.lineTo(sensor.x + Math.sin(a) * r, sensor.y - Math.cos(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = saturated ? "rgba(239, 68, 68, 0.1)" : detecting ? "rgba(255, 122, 0, 0.16)" : "rgba(251, 191, 36, 0.06)";
    ctx.fill();
    ctx.setLineDash([2, 2]);
    ctx.lineWidth = 0.35;
    ctx.strokeStyle = detecting ? "rgba(255, 140, 40, 0.8)" : "rgba(251, 191, 36, 0.4)";
    ctx.stroke();
    ctx.setLineDash([]);
    return colors;
  }

  function drawFlame(flame, time) {
    const radius = flameRadius(flame);
    const flicker = 1 + 0.08 * Math.sin(time * 13 + flame.phase) + 0.05 * Math.sin(time * 23 + flame.phase * 2);
    const glow = ctx.createRadialGradient(flame.x, flame.y, 0, flame.x, flame.y, radius * 2.6 * flicker);
    glow.addColorStop(0, "rgba(255, 170, 60, 0.55)");
    glow.addColorStop(0.4, "rgba(255, 90, 0, 0.22)");
    glow.addColorStop(1, "rgba(255, 60, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(flame.x, flame.y, radius * 2.6 * flicker, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(flame.x, flame.y - radius * 0.15, 0, flame.x, flame.y, radius * flicker);
    core.addColorStop(0, "rgba(255, 255, 225, 1)");
    core.addColorStop(0.35, "rgba(255, 205, 90, 0.95)");
    core.addColorStop(0.75, "rgba(255, 105, 20, 0.9)");
    core.addColorStop(1, "rgba(220, 40, 0, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(flame.x, flame.y, radius * flicker, 0, Math.PI * 2);
    ctx.fill();

    if (flame === selectedFlame) {
      ctx.setLineDash([1.5, 1.5]);
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = isLight ? "#0f172a" : "#ffffff";
      ctx.beginPath();
      ctx.arc(flame.x, flame.y, radius + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawRobot(colors) {
    const detecting = [liveLevel[0] > threshold(), liveLevel[1] > threshold()];

    // rotation handle
    const handle = handlePos();
    const front = localToWorld(0, -12);
    ctx.setLineDash([1.5, 1.5]);
    ctx.lineWidth = 0.4;
    ctx.strokeStyle = "rgba(255, 122, 0, 0.6)";
    ctx.beginPath();
    ctx.moveTo(front.x, front.y);
    ctx.lineTo(handle.x, handle.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = colors.handle;
    ctx.strokeStyle = "#ff7a00";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(handle.x, handle.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff7a00";
    ctx.beginPath();
    ctx.arc(handle.x, handle.y, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(robot.x, robot.y);
    ctx.rotate(rad(robot.heading));

    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    roundRect(-9.5, -11, 20, 25, 3.5);
    ctx.fill();

    ctx.fillStyle = "#0b0d13";
    ctx.fillRect(-12.6, -5, 3.4, 11);
    ctx.fillRect(9.2, -5, 3.4, 11);
    ctx.fillStyle = "rgba(255, 201, 77, 0.8)";
    ctx.fillRect(-12.6, 0.2, 3.4, 0.6);
    ctx.fillRect(9.2, 0.2, 3.4, 0.6);

    roundRect(-9, -12, 18, 24, 3);
    ctx.fillStyle = colors.body;
    ctx.fill();
    ctx.lineWidth = 0.4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.stroke();

    const stripe = ctx.createLinearGradient(-9, 0, 9, 0);
    stripe.addColorStop(0, "#ff3d00");
    stripe.addColorStop(1, "#ffc94d");
    ctx.fillStyle = stripe;
    ctx.fillRect(-9, -1.8, 18, 1.5);

    ctx.fillStyle = "#0e7c86";
    ctx.fillRect(-7, -8, 7, 5.5);
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(1.5, -8, 5.5, 5.5);
    ctx.fillStyle = "#111827";
    ctx.fillRect(2.5, -7.4, 3.5, 2);

    ctx.fillStyle = "#3a4256";
    ctx.beginPath();
    ctx.arc(0, 10.6, 1.5, 0, Math.PI * 2);
    ctx.fill();

    roundRect(-6, 1.5, 12, 7.5, 1.5);
    ctx.fillStyle = "rgba(56, 189, 248, 0.15)";
    ctx.fill();
    const level = 7.5 * (tankMl / TANK_ML);
    ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
    ctx.fillRect(-5.6, 9 - level, 11.2, Math.max(0, level - 0.3));
    roundRect(-6, 1.5, 12, 7.5, 1.5);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.7)";
    ctx.lineWidth = 0.35;
    ctx.stroke();

    [0, 1].forEach((index) => {
      ctx.save();
      ctx.translate(index === 0 ? -7 : 7, -12);
      ctx.rotate(rad(index === 0 ? -SENSOR_SPLAY : SENSOR_SPLAY));
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(-1.7, -2.6, 3.4, 3.2);
      if (detecting[index]) {
        const glow = ctx.createRadialGradient(0, -2.6, 0, 0, -2.6, 5);
        glow.addColorStop(0, "rgba(255, 122, 0, 0.9)");
        glow.addColorStop(1, "rgba(255, 122, 0, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -2.6, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = detecting[index] ? "#ffc94d" : "#0b1120";
      ctx.beginPath();
      ctx.arc(0, -2.6, 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = "#2563eb";
    ctx.fillRect(-2.3, -11.2, 4.6, 3.2);
    ctx.save();
    ctx.translate(0, -9.5);
    ctx.rotate(rad(nozzleRelative()));
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -8.4);
    ctx.stroke();
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-0.95, -9.8, 1.9, 1.8);
    ctx.restore();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -9.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    if (!cssWidth) return;
    const colors = palette();
    const time = simTime;
    liveLevel[0] = irLevel(0);
    liveLevel[1] = irLevel(1);
    if (!drag || drag.type !== "robot") updateView(false);

    const k = dpr * view.k;
    ctx.setTransform(k, 0, 0, k, -view.ox * k, -view.oy * k);
    ctx.fillStyle = colors.floor;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);

    ctx.lineWidth = 0.25;
    for (let x = 0; x <= WORLD.w; x += 10) {
      ctx.strokeStyle = x % 50 === 0 ? colors.major : colors.minor;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD.h);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD.h; y += 10) {
      ctx.strokeStyle = y % 50 === 0 ? colors.major : colors.minor;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.w, y);
      ctx.stroke();
    }

    if (sunlight) {
      const sun = ctx.createRadialGradient(WORLD.w, 0, 0, WORLD.w, 0, 220);
      sun.addColorStop(0, "rgba(253, 224, 71, 0.28)");
      sun.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    }

    chars.forEach((mark) => {
      const alpha = 0.35 * (1 - mark.age / 10);
      ctx.fillStyle = `${colors.char}${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(mark.x, mark.y, 7, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    });

    if (showCones) {
      drawLobe(0, colors);
      drawLobe(1, colors);
    }

    if (fw.pump && tankMl > 0) {
      const tip = nozzleTip();
      const heading = robot.heading + nozzleRelative();
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      for (let a = -SPRAY_HALF; a <= SPRAY_HALF + 0.01; a += SPRAY_HALF) {
        const angle = rad(heading + a);
        ctx.lineTo(tip.x + Math.sin(angle) * SPRAY_REACH, tip.y - Math.cos(angle) * SPRAY_REACH);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.fill();
    }

    flames.forEach((flame) => drawFlame(flame, time));

    ctx.fillStyle = "rgba(125, 211, 252, 0.9)";
    water.forEach((drop) => {
      ctx.globalAlpha = Math.max(0, 1 - drop.age / drop.life);
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 0.85, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    drawRobot(colors);

    smokes.forEach((smoke) => {
      const alpha = (smoke.steam ? 0.35 : 0.45) * (1 - smoke.age / smoke.life);
      ctx.fillStyle = `rgba(${colors.smoke}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(smoke.x, smoke.y, smoke.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // screen-space HUD
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "600 11px 'JetBrains Mono', monospace";
    ctx.fillStyle = colors.text;
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 1.5;
    const barPx = 50 * view.k;
    const baseY = cssHeight - 14;
    ctx.beginPath();
    ctx.moveTo(12, baseY);
    ctx.lineTo(12 + barPx, baseY);
    ctx.moveTo(12, baseY - 4);
    ctx.lineTo(12, baseY + 4);
    ctx.moveTo(12 + barPx, baseY - 4);
    ctx.lineTo(12 + barPx, baseY + 4);
    ctx.stroke();
    ctx.fillText("50 cm", 12 + barPx + 8, baseY + 4);
    ctx.fillText(view.zoomed ? "TOP VIEW · camera follows robot" : "ARENA 2.4 × 1.5 m · top view", 12, 20);
    if (!playing) {
      ctx.fillStyle = "#ff9a3d";
      ctx.textAlign = "right";
      ctx.fillText("⏸ PAUSED", cssWidth - 12, 20);
      ctx.textAlign = "left";
    }
    if (sunlight) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#eab308";
      ctx.fillText("☀ sunlight: IR noise on", cssWidth - 12, playing ? 20 : 36);
      ctx.textAlign = "left";
    }
  }

  /* ---------- Panels ---------- */
  const traceEl = $("simTrace");
  const traceSub = $("simTraceSub");
  const serialEl = $("simSerial");
  const autoscroll = $("simAutoscroll");

  traceEl.innerHTML = TRACE.map((line) => {
    const text = escapeHtml(line.text).replace(/(\/\/.*)$/, '<span class="t-com">$1</span>');
    const value = line.val ? `<span class="trace-val" data-val="${line.val}"></span>` : "";
    return `<span class="trace-line" data-line="${line.id}">${text}${value}</span>`;
  }).join("");
  const traceLines = Array.from(traceEl.querySelectorAll(".trace-line"));
  const traceVals = Array.from(traceEl.querySelectorAll(".trace-val"));

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds - minutes * 60;
    return `${String(minutes).padStart(2, "0")}:${rest.toFixed(3).padStart(6, "0")}`;
  }

  function flushSerial() {
    if (!serialQueue.length) return;
    const fragment = document.createDocumentFragment();
    serialQueue.splice(0).slice(-80).forEach((entry) => {
      const line = document.createElement("div");
      line.className = `serial-line${entry.text.includes("0") ? " is-fire" : ""}`;
      line.innerHTML = `<span class="serial-time">${formatTime(entry.time)} → </span>${escapeHtml(entry.text)}`;
      fragment.appendChild(line);
    });
    serialEl.appendChild(fragment);
    while (serialEl.childElementCount > 160) serialEl.firstElementChild.remove();
    if (autoscroll.checked) serialEl.scrollTop = serialEl.scrollHeight;
  }

  function setPin(pin, text, className) {
    const element = document.querySelector(`#simPins [data-pin="${pin}"] .pin-val`);
    if (!element || element.textContent === text) return;
    element.textContent = text;
    element.className = `pin-val${className ? ` ${className}` : ""}`;
  }

  function updatePanels(realDt) {
    const thr = threshold();
    const live = [liveLevel[0] > thr ? LOW : HIGH, liveLevel[1] > thr ? LOW : HIGH];
    setPin("A0", live[0] === LOW ? "LOW 🔥" : "HIGH", live[0] === LOW ? "is-flame" : "is-high");
    setPin("A1", live[1] === LOW ? "LOW 🔥" : "HIGH", live[1] === LOW ? "is-flame" : "is-high");
    setPin("MOT", "LOW", "");
    setPin("EN", "LOW", "");
    setPin("D6", `${Math.round(fw.servoAngle)}°`, fw.servoAngle !== SERVO_CENTER_DEG ? "is-flame" : "");
    setPin("D7", fw.pump ? "HIGH 💧" : "LOW", fw.pump ? "is-water" : "");

    $("simBarL").style.width = `${Math.min(100, (liveLevel[0] / thr) * 40)}%`;
    $("simBarR").style.width = `${Math.min(100, (liveLevel[1] / thr) * 40)}%`;
    $("simThrL").style.left = "40%";
    $("simThrR").style.left = "40%";

    $("simClock").textContent = `${simTime.toFixed(1)} s`;
    $("simTankOut").textContent = `${Math.round(tankMl)} ml`;
    $("simTankBar").style.width = `${(tankMl / TANK_ML) * 100}%`;

    // status card
    let state = "monitor";
    let label = "MONITORING";
    let detail = "No flame seen. Motors stopped, nozzle centred. Sensors are read every 100 ms.";
    const blocking = fw.wait > 0 ? fw.blocking : null;
    if (!playing) {
      state = "paused";
      label = "PAUSED";
      detail = "Press Play to continue, or Step to run the next line of loop().";
    } else if (fw.pump && tankMl <= 0) {
      state = "pump";
      label = "TANK EMPTY";
      detail = "D7 is HIGH but there is no water left. Refill the tank!";
    } else if (fw.pump) {
      state = "pump";
      label = "SPRAYING";
      detail = "Pump ON for 3 s. The jet reaches about 70 cm straight ahead of the nozzle.";
    } else if (fw.fire) {
      state = "fire";
      label = "FIRE DETECTED";
      if (blocking && blocking.line === "sweep") {
        detail = `Motors stopped. Sweeping the nozzle: servo → ${fw.servoTarget}°.`;
      } else {
        detail = "Burst finished. Reading the sensors again after delay(100)…";
      }
    }
    const statusKey = `${state}|${label}|${detail}`;
    if (statusKey !== lastStatusKey) {
      lastStatusKey = statusKey;
      $("simStatusCard").dataset.state = state;
      $("simState").textContent = label;
      $("simStateDetail").textContent = detail;
    }

    // trace
    const decay = Math.exp(-realDt / 0.35);
    const currentLine = fw.wait > 0 && fw.blocking ? fw.blocking.line : PROGRAM[fw.pc].line;
    traceLines.forEach((element) => {
      const id = element.dataset.line;
      const value = heat[id] || 0;
      element.style.setProperty("--heat", value.toFixed(3));
      element.classList.toggle("is-current", id === currentLine);
    });
    Object.keys(heat).forEach((key) => {
      if (playing) heat[key] *= decay;
    });
    traceVals.forEach((element) => {
      let text = "";
      if (element.dataset.val === "left") text = `  ⇐ ${fw.leftValue}`;
      if (element.dataset.val === "right") text = `  ⇐ ${fw.rightValue}`;
      if (element.dataset.val === "fire") text = `  ⇐ ${fw.fire}`;
      if (element.textContent !== text) element.textContent = text;
    });

    let sub = playing ? "running" : "paused";
    if (fw.wait > 0 && fw.blocking && fw.blocking.sub) {
      sub = `${fw.blocking.sub} · ${Math.ceil(fw.wait)} ms left`;
    } else if (!playing) {
      sub = `next: ${PROGRAM[fw.pc].sub || PROGRAM[fw.pc].line}`;
    }
    if (traceSub.textContent !== sub) traceSub.textContent = sub;

    flushSerial();
  }

  /* ---------- Main loop ---------- */
  function frame(now) {
    if (!inView) {
      lastFrame = 0;
      return;
    }
    const realDt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;
    if (playing) {
      const simMs = realDt * 1000 * speed;
      const chunks = Math.max(1, Math.ceil(simMs / 20));
      for (let i = 0; i < chunks; i += 1) simulate(simMs / chunks, 400);
    }
    render();
    updatePanels(realDt);
    requestAnimationFrame(frame);
  }

  function startLoop() {
    if (!inView) {
      inView = true;
      lastFrame = 0;
      requestAnimationFrame(frame);
    }
  }

  /* ---------- Scene management ---------- */
  function makeFlame(x, y, intensity) {
    return {
      id: nextFlameId++,
      x: clamp(x, 6, WORLD.w - 6),
      y: clamp(y, 6, WORLD.h - 6),
      intensity: intensity === undefined ? 1 : intensity,
      lastHit: -10,
      phase: Math.random() * Math.PI * 2,
    };
  }

  function addFlame(x, y) {
    if (flames.length >= MAX_FLAMES) {
      if (FT.toast) FT.toast(`Up to ${MAX_FLAMES} flames at a time. Put one out first!`, "info");
      return null;
    }
    if (x === undefined) {
      const angle = rad(robot.heading + (Math.random() - 0.5) * 80);
      const distance = 35 + Math.random() * 55;
      x = robot.x + Math.sin(angle) * distance;
      y = robot.y - Math.cos(angle) * distance;
    }
    const flame = makeFlame(x, y, 1);
    flames.push(flame);
    selectedFlame = flame;
    if (!inView) render();
    return flame;
  }

  function resetScene() {
    robot.x = 120;
    robot.y = 112;
    robot.heading = 0;
    flames = [makeFlame(117, 72, 1), makeFlame(188, 46, 0.9)];
    selectedFlame = null;
    chars = [];
    smokes = [];
    water = [];
    simTime = 0;
    tankMl = TANK_ML;
    doused = 0;
    Object.assign(fw, {
      pc: "readL",
      wait: 0,
      blocking: null,
      leftValue: HIGH,
      rightValue: HIGH,
      fire: false,
      pump: false,
      servoTarget: SERVO_CENTER_DEG,
      servoAngle: SERVO_CENTER_DEG,
    });
    Object.keys(heat).forEach((key) => delete heat[key]);
    serialQueue.length = 0;
    serialEl.innerHTML = "";
    $("simDoused").textContent = "0";
    syncHeadingControl();
    updateView(true);
    render();
    updatePanels(0.016);
  }

  /* ---------- Controls ---------- */
  const playBtn = $("simPlay");
  const stepBtn = $("simStep");
  const headingInput = $("simHeading");
  const headingOut = $("simHeadingOut");
  const sensitivityInput = $("simSensitivity");
  const sensitivityOut = $("simSensitivityOut");

  function setPlaying(value) {
    playing = value;
    playBtn.querySelector("use").setAttribute("href", playing ? "#i-pause" : "#i-play");
    playBtn.querySelector("span").textContent = playing ? "Pause" : "Play";
    playBtn.setAttribute("aria-label", playing ? "Pause simulation" : "Run simulation");
    stepBtn.disabled = playing;
    lastStatusKey = "";
    render();
    updatePanels(0.016);
  }

  function stepOnce() {
    if (playing) return;
    for (let i = 0; i < 4000; i += 1) {
      if (simulate(16, 1) > 0) break;
    }
    render();
    updatePanels(0.016);
  }

  function syncHeadingControl() {
    const shown = Math.round(wrapDeg(robot.heading));
    headingInput.value = String(shown);
    headingOut.textContent = `${shown}°`;
  }

  function syncSensitivity() {
    const range = Math.round(D0 / Math.sqrt(threshold()));
    sensitivityOut.textContent = `≈ ${range} cm`;
  }

  playBtn.addEventListener("click", () => setPlaying(!playing));
  stepBtn.addEventListener("click", stepOnce);
  $("simReset").addEventListener("click", () => {
    resetScene();
    if (FT.toast) FT.toast("Simulation reset", "info", 1400);
  });
  $("simAddFlame").addEventListener("click", () => addFlame());
  $("simRefill").addEventListener("click", () => {
    tankMl = TANK_ML;
    if (FT.toast) FT.toast("💧 Tank refilled", "info", 1400);
  });
  $("simCones").addEventListener("change", (event) => {
    showCones = event.target.checked;
    render();
  });
  $("simSun").addEventListener("change", (event) => {
    sunlight = event.target.checked;
    if (sunlight && FT.toast) FT.toast("☀️ Sunlight adds infrared noise. Raise the sensitivity and watch for false alarms.", "fire", 3600);
    render();
  });
  $("simSpeed").addEventListener("click", (event) => {
    const button = event.target.closest("[data-speed]");
    if (!button) return;
    speed = Number(button.dataset.speed);
    document.querySelectorAll("#simSpeed button").forEach((candidate) => candidate.classList.toggle("is-active", candidate === button));
  });
  headingInput.addEventListener("input", () => {
    robot.heading = Number(headingInput.value);
    headingOut.textContent = `${headingInput.value}°`;
    render();
  });
  sensitivityInput.addEventListener("input", () => {
    sensitivity = Number(sensitivityInput.value);
    syncSensitivity();
    render();
  });
  $("simSerialClear").addEventListener("click", () => {
    serialEl.innerHTML = "";
  });

  /* ---------- Pointer interaction ---------- */
  let drag = null;

  function handlePos() {
    return { x: robot.x + Math.sin(rad(robot.heading)) * 24, y: robot.y - Math.cos(rad(robot.heading)) * 24 };
  }

  function eventToWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / view.k + view.ox,
      y: (event.clientY - rect.top) / view.k + view.oy,
    };
  }

  function hitTest(point) {
    const handle = handlePos();
    if (Math.hypot(point.x - handle.x, point.y - handle.y) < 5) return { type: "rotate" };
    for (let i = flames.length - 1; i >= 0; i -= 1) {
      const flame = flames[i];
      if (Math.hypot(point.x - flame.x, point.y - flame.y) < flameRadius(flame) + 4) return { type: "flame", flame };
    }
    const local = worldToLocal(point.x, point.y);
    if (Math.abs(local.x) < 13 && Math.abs(local.y) < 15) return { type: "robot" };
    return null;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    const point = eventToWorld(event);
    const hit = hitTest(point);
    if (hit && hit.type === "rotate") {
      drag = { type: "rotate" };
    } else if (hit && hit.type === "flame") {
      selectedFlame = hit.flame;
      drag = { type: "flame", flame: hit.flame, dx: point.x - hit.flame.x, dy: point.y - hit.flame.y };
    } else if (hit && hit.type === "robot") {
      drag = { type: "robot", dx: point.x - robot.x, dy: point.y - robot.y };
    } else {
      const flame = addFlame(point.x, point.y);
      drag = flame ? { type: "flame", flame, dx: 0, dy: 0 } : null;
    }
    if (drag) {
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    }
    render();
  });

  canvas.addEventListener("pointermove", (event) => {
    const point = eventToWorld(event);
    if (!drag) {
      const hit = hitTest(point);
      canvas.style.cursor = hit ? (hit.type === "rotate" ? "alias" : "grab") : "crosshair";
      return;
    }
    if (drag.type === "rotate") {
      robot.heading = wrapDeg(compass(point.x - robot.x, point.y - robot.y));
      syncHeadingControl();
    } else if (drag.type === "flame") {
      drag.flame.x = clamp(point.x - drag.dx, 4, WORLD.w - 4);
      drag.flame.y = clamp(point.y - drag.dy, 4, WORLD.h - 4);
    } else if (drag.type === "robot") {
      robot.x = clamp(point.x - drag.dx, 14, WORLD.w - 14);
      robot.y = clamp(point.y - drag.dy, 14, WORLD.h - 14);
    }
    if (!playing) {
      render();
      updatePanels(0.016);
    }
  });

  function endDrag(event) {
    if (!drag) return;
    drag = null;
    canvas.style.cursor = "grab";
    if (event && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  }

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener("dblclick", (event) => {
    const hit = hitTest(eventToWorld(event));
    if (hit && hit.type === "flame") {
      flames = flames.filter((flame) => flame !== hit.flame);
      if (selectedFlame === hit.flame) selectedFlame = null;
      render();
    }
  });

  canvas.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    let handled = true;
    if (key === " ") {
      setPlaying(!playing);
    } else if (key === "q") {
      robot.heading = wrapDeg(robot.heading - 5);
      syncHeadingControl();
    } else if (key === "e") {
      robot.heading = wrapDeg(robot.heading + 5);
      syncHeadingControl();
    } else if (key === "f") {
      addFlame();
    } else if ((key === "delete" || key === "backspace") && selectedFlame) {
      flames = flames.filter((flame) => flame !== selectedFlame);
      selectedFlame = null;
    } else if (key.startsWith("arrow")) {
      const step = event.shiftKey ? 10 : 2;
      const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
      const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
      const target = selectedFlame || robot;
      target.x = clamp(target.x + dx, 6, WORLD.w - 6);
      target.y = clamp(target.y + dy, 6, WORLD.h - 6);
    } else {
      handled = false;
    }
    if (handled) {
      event.preventDefault();
      render();
      updatePanels(0.016);
    }
  });

  document.addEventListener("ft:themechange", (event) => {
    isLight = event.detail.theme === "light";
    render();
  });

  /* ---------- Boot ---------- */
  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      if (visible) {
        startLoop();
      } else {
        inView = false;
      }
    }, { rootMargin: "100px" }).observe(document.getElementById("simulator"));
  } else {
    startLoop();
  }

  syncSensitivity();
  resetScene();
  resize();

  FT.sim = {
    addFlame: () => addFlame(),
    reset: resetScene,
    play: () => setPlaying(true),
    pause: () => setPlaying(false),
  };
})();
