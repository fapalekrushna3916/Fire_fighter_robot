/* ==========================================================================
   FIRETECH · site content
   Everything the page renders from data lives here, so text can be edited
   without touching the UI code.
   ========================================================================== */
window.FT = window.FT || {};

(function (FT) {
  "use strict";

  const owner = "fapalekrushna3916";
  const name = "Fire_fighter_robot";
  const branch = "main";
  const url = `https://github.com/${owner}/${name}`;

  FT.repo = {
    owner,
    name,
    branch,
    url,
    api: `https://api.github.com/repos/${owner}/${name}`,
    raw: `https://raw.githubusercontent.com/${owner}/${name}/${branch}/`,
    newIssue: (template, title, fields) => {
      const params = new URLSearchParams({ template });
      if (title) params.set("title", title);
      Object.entries(fields || {}).forEach(([key, value]) => params.set(key, value));
      return `${url}/issues/new?${params.toString()}`;
    },
  };

  /* ---------- Parts ---------- */
  FT.parts = [
    {
      id: "arduino",
      name: "Arduino Uno",
      icon: "🧠",
      qty: "×1",
      category: "control",
      summary: "The brain. Reads both flame sensors and drives the motor driver, the servo and the pump driver.",
      tags: ["ATmega328P", "5 V logic", "C++"],
      specs: [
        ["Microcontroller", "ATmega328P @ 16 MHz"],
        ["Logic level", "5 V"],
        ["Recommended input", "7–12 V (VIN or barrel jack)"],
        ["Digital I/O", "14 pins (6 with PWM)"],
        ["Analog inputs", "6 (A0–A5)"],
        ["Flash memory", "32 KB"],
      ],
      pins: ["A0 · left flame", "A1 · right flame", "D2–D5 · IN1–IN4", "D9 D10 · ENA ENB", "D6 · servo", "D7 · pump driver"],
      tip: "Keep the Serial Monitor open at 9600 baud while you test: it prints both sensor values about ten times per second.",
    },
    {
      id: "flame",
      name: "IR Flame Sensors",
      icon: "🔥",
      qty: "×2",
      category: "sensing",
      summary: "Detect the infrared light of a flame. Both face forward from the front corners, so together they tell the robot whether the flame is left, right or straight ahead.",
      tags: ["760–1100 nm", "DO active LOW", "adjustable"],
      specs: [
        ["Detects", "Infrared light, about 760–1100 nm"],
        ["Detection angle", "About 60°"],
        ["Output", "Digital DO: LOW when a flame is seen"],
        ["Sensitivity", "On-board potentiometer"],
        ["Supply", "3.3–5 V"],
      ],
      pins: ["Left DO → A0", "Right DO → A1", "VCC → 5V", "GND → GND"],
      tip: "Set the range to roughly the spray reach (about 50 cm). Too sensitive and sunlight will trigger it, and the robot will chase false alarms.",
    },
    {
      id: "l298n",
      name: "L298N Motor Driver",
      icon: "🎛️",
      qty: "×1",
      category: "control",
      summary: "A dual H-bridge that lets the 5 V Arduino control two DC motors that need far more current than a pin can give.",
      tags: ["dual H-bridge", "2 A / channel", "ENA · ENB"],
      specs: [
        ["Channels", "2, one per motor"],
        ["Motor supply", "5–35 V"],
        ["Current", "Up to 2 A per channel"],
        ["Logic inputs", "IN1–IN4, ENA, ENB (5 V)"],
        ["On-board regulator", "5 V out when the supply is 12 V or less"],
      ],
      pins: ["IN1–IN4 ← D2–D5", "ENA ← D9", "ENB ← D10", "+12V ← battery", "OUT1/2 → left motor", "OUT3/4 → right motor"],
      tip: "Remove the ENA and ENB jumpers so D9 and D10 can switch each motor. Servo.h blocks PWM on those pins, so the sketch moves in short full-power pulses.",
    },
    {
      id: "motors",
      name: "TT Geared DC Motors",
      icon: "🛞",
      qty: "×2",
      category: "actuation",
      summary: "Two yellow TT gear motors pivot the robot toward a flame in 80 ms pulses and drive it closer in 300 ms pulses when a burst falls short.",
      tags: ["3–6 V DC", "1:48 gearbox"],
      specs: [
        ["Voltage", "3–6 V DC"],
        ["Gearbox", "1:48 (typical)"],
        ["Driven by", "L298N OUT1–OUT4"],
      ],
      pins: ["Left motor → OUT1/OUT2", "Right motor → OUT3/OUT4"],
      tip: "If the robot turns away from the flame, or a wheel spins backwards when it should drive forward, swap that motor's two wires on the L298N terminal.",
    },
    {
      id: "servo",
      name: "Servo Motor",
      icon: "🎯",
      qty: "×1",
      category: "actuation",
      summary: "Aims the water nozzle. On fire it sweeps to 45°, then 135°, then returns to 90° (straight ahead).",
      tags: ["0–180°", "50 Hz PWM", "e.g. SG90"],
      specs: [
        ["Example", "SG90 micro servo"],
        ["Range", "0–180°"],
        ["Signal", "PWM, 50 Hz (1–2 ms pulse)"],
        ["Supply", "4.8–6 V"],
        ["Library", "Servo.h"],
      ],
      pins: ["Signal ← D6", "VCC → 5 V", "GND → GND"],
      tip: "A moving servo draws current spikes. If the Arduino resets, power the servo from a separate 5 V supply with a shared ground.",
    },
    {
      id: "pumpdriver",
      name: "Pump Driver",
      icon: "🔌",
      qty: "×1",
      category: "control",
      summary: "Lets the Arduino switch the pump safely. D7 only drives the gate, base or relay input; the pump current comes from the battery.",
      tags: ["MOSFET / relay", "flyback diode"],
      specs: [
        ["Options", "Logic-level N-MOSFET, NPN transistor or 5 V relay module"],
        ["Control", "D7 HIGH = pump ON"],
        ["Protection", "Flyback diode (e.g. 1N4007) across the pump"],
        ["Why", "An Arduino pin gives about 20 mA; the pump needs far more"],
      ],
      pins: ["IN / gate ← D7", "V+ ← battery", "OUT → pump", "GND → common ground"],
      tip: "With a MOSFET, add a 10 kΩ pull-down from gate to GND so the pump stays off while the Arduino boots.",
    },
    {
      id: "pump",
      name: "Mini Water Pump",
      icon: "💧",
      qty: "×1",
      category: "water",
      summary: "A small submersible DC pump pushes water from the tank through a tube to the nozzle, 3 seconds per burst.",
      tags: ["3–6 V DC", "submersible"],
      specs: [
        ["Type", "Submersible DC pump"],
        ["Voltage", "3–6 V DC (typical)"],
        ["Burst length", "3 s (PUMP_ON_MS)"],
        ["Switched by", "Pump driver on D7"],
      ],
      pins: ["+ → pump driver output", "− → common ground"],
      tip: "Keep the pump fully under water. Running it dry for long can damage it.",
    },
    {
      id: "tank",
      name: "Tank, Tube & Nozzle",
      icon: "🚰",
      qty: "×1",
      category: "water",
      summary: "A small water container, a silicone tube and a narrow nozzle mounted on the servo horn.",
      tags: ["silicone tube", "servo-mounted"],
      specs: [
        ["Tank", "Small plastic bottle or box"],
        ["Tube", "Silicone, sized to the pump outlet"],
        ["Nozzle", "Narrow tip fixed to the servo horn"],
      ],
      pins: [],
      tip: "A narrower nozzle tip gives a longer, more focused jet.",
    },
    {
      id: "battery",
      name: "Battery Pack",
      icon: "🔋",
      qty: "×1",
      category: "power",
      summary: "Powers everything: the Arduino, the motor driver and the pump driver.",
      tags: ["e.g. 2 × 18650", "≈ 7.4 V"],
      specs: [
        ["Example", "2 × 18650 Li-ion in series (≈ 7.4 V)"],
        ["Feeds", "Arduino VIN, L298N +12V, pump driver"],
        ["Add", "An on/off switch in the + lead"],
      ],
      pins: ["+ → VIN, L298N +12V, pump driver", "− → common GND"],
      tip: "Charge Li-ion cells only with a proper charger and never short the terminals.",
    },
    {
      id: "chassis",
      name: "Robot Chassis",
      icon: "🛠️",
      qty: "×1",
      category: "power",
      summary: "The base plate that carries the motors, wheels, caster, electronics and water tank.",
      tags: ["2WD", "caster wheel", "SolidWorks"],
      specs: [
        ["Layout", "2 driven wheels + 1 caster"],
        ["Carries", "Arduino, L298N, battery, tank, sensors, servo"],
        ["Designed in", "SolidWorks"],
      ],
      pins: [],
      tip: "Keep the water tank low and central so the robot cannot tip, and keep the electronics away from splashes.",
    },
    {
      id: "wires",
      name: "Jumper Wires",
      icon: "🧵",
      qty: "set",
      category: "power",
      summary: "Male–male and male–female jumpers connect the modules to the Arduino.",
      tags: ["M–M", "M–F"],
      specs: [
        ["Types", "Male–male, male–female"],
        ["Power leads", "Use thicker wire for motors and pump"],
      ],
      pins: [],
      tip: "Colour-code: red for +, black for GND and one colour per signal type. It makes debugging much easier.",
    },
  ];

  FT.categories = {
    control: "Control",
    sensing: "Sensing",
    actuation: "Motion",
    water: "Water",
    power: "Power & build",
  };

  /* ---------- Pin map ---------- */
  FT.pins = [
    { pin: "A0", code: "LEFT_FLAME", to: "Left flame sensor · DO", type: "sense", comps: ["arduino", "flame-left"], note: "Reads LOW when a flame is seen" },
    { pin: "A1", code: "RIGHT_FLAME", to: "Right flame sensor · DO", type: "sense", comps: ["arduino", "flame-right"], note: "Reads LOW when a flame is seen" },
    { pin: "D2", code: "IN1", to: "L298N IN1", type: "dir", comps: ["arduino", "l298n"], note: "Motor A (left) direction" },
    { pin: "D3", code: "IN2", to: "L298N IN2", type: "dir", comps: ["arduino", "l298n"], note: "Motor A (left) direction" },
    { pin: "D4", code: "IN3", to: "L298N IN3", type: "dir", comps: ["arduino", "l298n"], note: "Motor B (right) direction" },
    { pin: "D5", code: "IN4", to: "L298N IN4", type: "dir", comps: ["arduino", "l298n"], note: "Motor B (right) direction" },
    { pin: "D9", code: "ENA", to: "L298N ENA", type: "pwm", comps: ["arduino", "l298n"], note: "Left motor on/off. Remove the jumper" },
    { pin: "D10", code: "ENB", to: "L298N ENB", type: "pwm", comps: ["arduino", "l298n"], note: "Right motor on/off. Remove the jumper" },
    { pin: "D6", code: "SERVO_PIN", to: "Servo signal", type: "servo", comps: ["arduino", "servo"], note: "Sweeps 45° → 135° → 90°" },
    { pin: "D7", code: "PUMP_PIN", to: "Pump driver input", type: "pump", comps: ["arduino", "pumpdriver"], note: "HIGH = pump on. Never the pump itself" },
    { pin: "VIN", code: "–", to: "Battery +", type: "power", comps: ["arduino", "battery"], note: "7–12 V into the Arduino" },
    { pin: "+12V", wires: ["VS"], code: "–", to: "L298N motor supply ← battery +", type: "power", comps: ["l298n", "battery"], note: "Motor power" },
    { pin: "OUT1–4", wires: ["OUT12", "OUT34"], code: "–", to: "L298N outputs → motors", type: "power", comps: ["l298n", "motors"], note: "OUT1/2 left, OUT3/4 right" },
    { pin: "Pump V+", wires: ["PUMPV"], code: "–", to: "Pump driver supply ← battery +", type: "power", comps: ["pumpdriver", "battery"], note: "Switched by the driver" },
    { pin: "Pump out", wires: ["PUMPOUT"], code: "–", to: "Pump driver → pump", type: "pump", comps: ["pumpdriver", "pump"], note: "Flyback diode across the pump" },
    { pin: "5V", wires: [], code: "–", to: "Sensor VCC (servo if lightly loaded)", type: "power", comps: ["arduino", "flame-left", "flame-right", "servo"], note: "Not drawn in the diagram" },
    { pin: "GND", wires: [], code: "–", to: "Every module's GND", type: "power", comps: ["arduino", "flame-left", "flame-right", "l298n", "servo", "pumpdriver", "battery", "motors", "pump"], note: "Common ground, not drawn" },
  ];

  FT.wireTypes = {
    sense: "Flame input",
    dir: "Motor direction",
    pwm: "Motor enable",
    servo: "Servo",
    pump: "Pump",
    power: "Power",
  };

  FT.componentNames = {
    arduino: "Arduino Uno",
    "flame-left": "Left flame sensor",
    "flame-right": "Right flame sensor",
    l298n: "L298N motor driver",
    motors: "TT DC motors",
    servo: "Servo + nozzle",
    pumpdriver: "Pump driver",
    pump: "Water pump",
    battery: "Battery pack",
  };

  /* ---------- How it works ---------- */
  FT.steps = [
    {
      node: "power",
      links: ["power-arduino"],
      title: "Power supply",
      text: "The battery pack powers the Arduino, the L298N motor driver and the pump driver.",
      code: "battery → VIN · L298N · pump driver",
    },
    {
      node: "sensors",
      links: ["sensors-arduino"],
      title: "Fire detection",
      text: "Two forward-facing IR flame sensors watch the front-left and front-right. Each pulls its output LOW when it sees a flame.",
      code: "digitalRead(LEFT_FLAME) == LOW",
    },
    {
      node: "arduino",
      links: ["sensors-arduino"],
      title: "Signal processing",
      text: "Every loop the Arduino reads A0 and A1, prints both values and works out where the flame is: left, right, straight ahead or nowhere.",
      code: "leftSees · rightSees · fireAhead",
    },
    {
      node: "motors",
      links: ["arduino-motors"],
      title: "Move towards the fire",
      text: "Flame on one side? The robot pivots toward it in 80 ms steps. Straight ahead but survived a burst? Both wheels run 300 ms to close in.",
      code: "turnLeft() · turnRight() · approachFire()",
    },
    {
      node: "servo",
      links: ["arduino-servo"],
      title: "Servo sweep",
      text: "The servo swings the nozzle to 45°, then 135° (700 ms each) and returns to 90°, straight ahead.",
      code: "sweepNozzle();",
    },
    {
      node: "pump",
      links: ["arduino-pump"],
      title: "Water spray",
      text: "D7 switches the pump driver ON for 3 seconds. If the flame is still there on the next loop, the robot closes in and sprays again.",
      code: "sprayWater();",
    },
  ];

  /* ---------- Build guide ---------- */
  FT.build = [
    {
      title: "Gather parts & tools",
      time: "15 min",
      text: "Collect everything on the parts list plus a screwdriver set, wire stripper, hot-glue gun and a multimeter.",
      list: ["Check hardware/bill-of-materials.csv in the repo", "Charge the batteries", "Optional: a soldering iron for the pump driver"],
      tip: "Lay the parts out on the chassis first to plan where everything will sit.",
    },
    {
      title: "Assemble the chassis",
      time: "30 min",
      text: "Mount both TT motors and wheels, then the caster wheel at the back.",
      list: ["Screw the motors into their brackets", "Push the wheels onto the motor shafts", "Fit the caster at the rear"],
      tip: "Solder or crimp the motor leads before mounting; they are hard to reach later.",
    },
    {
      title: "Mount the electronics",
      time: "20 min",
      text: "Fix the Arduino, the L298N and the battery holder to the chassis with standoffs or double-sided tape.",
      list: ["Arduino near the centre with the USB port reachable", "L298N close to the motors", "Battery low and central for balance"],
      tip: "Leave space at the back for the water tank.",
    },
    {
      title: "Wire the motor driver",
      time: "20 min",
      text: "Connect the motors and the control lines to the L298N.",
      list: ["Left motor → OUT1/OUT2, right motor → OUT3/OUT4", "IN1–IN4 → D2–D5", "Remove the ENA/ENB jumpers, then ENA → D9 and ENB → D10", "Battery + → L298N +12V, battery − → GND"],
      tip: "Join the L298N GND to the Arduino GND. Later, if the robot turns away from a flame, swap that motor's two wires.",
    },
    {
      title: "Fit the flame sensors",
      time: "15 min",
      text: "Mount one sensor at the front-left and one at the front-right corner, both facing straight ahead (about 14 cm apart).",
      list: ["Left DO → A0, right DO → A1", "VCC → 5V, GND → GND"],
      tip: "Facing forward gives a wide zone where both sensors see a flame straight ahead, which is how the robot knows it is aimed.",
    },
    {
      title: "Install the servo & nozzle",
      time: "20 min",
      text: "Mount the servo at the front centre and fix the nozzle to its horn.",
      list: ["Signal → D6", "VCC → 5 V, GND → GND", "Route the tube so it does not pull on the horn"],
      tip: "Set the servo to 90° before fitting the horn, so 90° points straight ahead.",
    },
    {
      title: "Build the pump circuit",
      time: "30 min",
      text: "Put the pump in the tank, run the tube to the nozzle and switch it with a driver, never straight from D7.",
      list: ["D7 → MOSFET gate (or transistor base resistor, or relay IN)", "Flyback diode across the pump terminals", "Pump power from the battery, all grounds common"],
      tip: "Test the pump on its own first with a tiny sketch that sets D7 HIGH.",
    },
    {
      title: "Upload the firmware",
      time: "10 min",
      text: "Flash FireFighterRobot.ino from the firmware folder.",
      list: ["Install the Arduino IDE (the Servo library is built in)", "Open firmware/FireFighterRobot/FireFighterRobot.ino", "Tools → Board → Arduino Uno, then pick the port", "Click Upload"],
      tip: "If you changed any wiring, update config.h first.",
    },
    {
      title: "Calibrate the sensors",
      time: "15 min",
      text: "Tune each sensor's potentiometer while watching the Serial Monitor.",
      list: ["Open the Serial Monitor at 9600 baud", "With no flame you should see Left: 1 Right: 1", "Adjust until a candle about 50 cm away reads 0, roughly your spray reach"],
      tip: "Calibrate indoors, away from sunlight and bright lamps.",
    },
    {
      title: "Run a safe test",
      time: "10 min",
      text: "Put a small candle in a heavy metal holder on a non-flammable surface, slightly to one side of the robot, and watch it respond.",
      list: ["It pivots toward the candle, sweeps the nozzle and sprays for 3 s", "If the flame survives, it drives a little closer and sprays again", "Keep water, an adult and the power switch within reach", "Never test near paper, fabric or other flammable materials"],
      tip: "Film the test. It is great evidence for your project report!",
    },
  ];

  /* ---------- Impact ---------- */
  FT.applications = [
    { icon: "🏭", title: "Industrial areas", text: "Research into robotic fire monitoring around machinery and plants." },
    { icon: "🏢", title: "Buildings", text: "A starting point for indoor fire-response robots." },
    { icon: "📦", title: "Warehouses", text: "Watching fire-risk zones in storage facilities." },
    { icon: "🧪", title: "Laboratories", text: "Demonstrating sensors and automatic control in the lab." },
    { icon: "🎓", title: "Education", text: "A hands-on way to learn Arduino, robotics and embedded systems." },
    { icon: "🚨", title: "Emergency robotics", text: "A foundation for more advanced emergency-response robots." },
  ];

  FT.pros = [
    ["Automatic detection", "senses flame with electronic sensors, no operator needed."],
    ["Robotic assistance", "shows how robots can work in risky places."],
    ["Low cost", "built from common educational components."],
    ["Educational value", "combines mechanical design, electronics and programming."],
    ["Expandable", "easy to add sensors, wireless control and navigation."],
    ["Simple operation", "switch it on and it starts watching."],
  ];

  FT.cons = [
    ["Light sensitive", "detection depends on distance and ambient light; sunlight can trigger it."],
    ["Small tank", "limited water per run."],
    ["Battery life", "operating time depends on battery capacity."],
    ["Demo only", "built for education, not real emergencies."],
    ["No distance sensor", "it can't measure how far the flame is, so it sprays first and closes in if the burst falls short."],
    ["Blind spot", "a flame closer than about 13 cm sits between the two sensors' views."],
  ];

  FT.roadmap = [
    { icon: "📡", title: "Wireless control", text: "Bluetooth or Wi-Fi monitoring and manual driving." },
    { icon: "📷", title: "Camera integration", text: "Live video for remote visual monitoring." },
    { icon: "🌡️", title: "Advanced sensors", text: "Temperature, smoke and gas sensors for earlier warning." },
    { icon: "🧭", title: "Smart navigation", text: "Obstacle avoidance and a room search when no flame is in view." },
    { icon: "💧", title: "Better water system", text: "A bigger tank, a stronger pump and a distance sensor to spray from the ideal range." },
    { icon: "📱", title: "Remote monitoring", text: "Sensor readings and robot status in a mobile app." },
  ];

  /* ---------- Quiz ---------- */
  FT.quiz = [
    {
      q: "Which Arduino pin switches the pump driver?",
      options: ["D6", "D7", "D9", "A0"],
      answer: 1,
      explain: "PUMP_PIN is 7. D6 is the servo signal, D9 is ENA and A0 is the left flame sensor.",
    },
    {
      q: "What does #define FLAME_ACTIVE LOW tell the code?",
      options: ["The flame sensors are switched off", "A sensor output goes LOW when it sees a flame", "The pump runs at low speed", "The servo starts at 0°"],
      answer: 1,
      explain: "Most IR flame modules are active LOW: DO idles HIGH (1) and drops LOW (0) when a flame is detected.",
    },
    {
      q: "Which module lets the Arduino control the two DC motors?",
      options: ["Servo motor", "Pump driver", "L298N motor driver", "Flame sensor"],
      answer: 2,
      explain: "The L298N is a dual H-bridge: IN1–IN4 set the direction and ENA/ENB enable each motor.",
    },
    {
      q: "Why must the pump never be wired straight to an Arduino pin?",
      options: ["The pin switches too slowly", "A pin supplies only about 20 mA, far less than the pump needs", "The pump needs an analog pin", "It would reverse the servo"],
      answer: 1,
      explain: "I/O pins are rated about 20 mA (40 mA absolute maximum). The pump draws far more, so D7 drives a MOSFET, transistor or relay instead.",
    },
    {
      q: "What does the nozzle servo do when fire is detected?",
      options: ["Spins continuously", "Sweeps 45° → 135° → back to 90°", "Stays at 0°", "Tracks the flame with a camera"],
      answer: 1,
      explain: "sweepNozzle() writes 45°, waits 700 ms, writes 135°, waits 700 ms, then returns to 90°.",
    },
    {
      q: "How long does one water burst last?",
      options: ["0.7 s", "1 s", "3 s", "10 s"],
      answer: 2,
      explain: "PUMP_ON_MS is 3000, so sprayWater() holds D7 HIGH for 3 seconds.",
    },
    {
      q: "At what baud rate should you open the Serial Monitor?",
      options: ["4800", "9600", "57600", "115200"],
      answer: 1,
      explain: "Serial.begin(SERIAL_BAUD) uses 9600 baud, so the Serial Monitor must match.",
    },
    {
      q: "Which pins drive the motor enable inputs?",
      options: ["D2 and D3", "D9 and D10", "A0 and A1", "D6 and D7"],
      answer: 1,
      explain: "ENA is on D9 and ENB on D10. Remove the L298N jumpers so the Arduino can switch each motor on and off.",
    },
    {
      q: "Only the RIGHT flame sensor reads LOW. What does the robot do next?",
      options: ["Sprays water straight away", "Pivots right for 80 ms, then reads the sensors again", "Reverses away from the flame", "Waits until both sensors agree"],
      answer: 1,
      explain: "One sensor means the flame is off to that side, so turnRight() pivots the robot toward it for TURN_STEP_MS (80 ms) before the next reading.",
    },
    {
      q: "When does the robot drive forward toward the flame?",
      options: ["Every time it sees a flame", "Only when the flame survived the previous burst", "Only when the tank is empty", "Never: it always stays still"],
      answer: 1,
      explain: "It sprays first. If the flame is still straight ahead on the next loop (attackedLastLoop is true), it was out of reach, so approachFire() closes in for 300 ms.",
    },
  ];

  /* ---------- Code tour ---------- */
  FT.firmwareFiles = {
    ino: { label: "FireFighterRobot.ino", path: "firmware/FireFighterRobot/FireFighterRobot.ino", sitePath: "firmware/FireFighterRobot.ino" },
    config: { label: "config.h", path: "firmware/FireFighterRobot/config.h", sitePath: "firmware/config.h" },
  };

  FT.annotations = [
    { file: "ino", match: "#include <Servo.h>", title: "Servo library", body: "Servo.h generates the 50 Hz pulses a hobby servo needs, so a single call such as write(90) sets the nozzle angle." },
    { file: "ino", match: "#include \"config.h\"", title: "One place for settings", body: "Every pin number and timing lives in config.h. Rewire the robot or change the spray time there without touching the logic." },
    { file: "ino", match: "bool attackedLastLoop", title: "The robot's memory", body: "Two variables survive between loops: whether it just sprayed at a flame ahead, and which way it last turned. They let it notice a failed burst and an overshoot." },
    { file: "ino", match: "void stopMotors()", title: "Stop both motors", body: "Pulling ENA/ENB LOW disables both H-bridge channels, and clearing IN1–IN4 releases the direction inputs, so the wheels stop." },
    { file: "ino", match: "void drive(", title: "One helper for every move", body: "Sets each wheel's direction pins, switches the enable pins on, waits, then stops. 1 = forward, 0 = off, -1 = backward." },
    { file: "ino", match: "void turnLeft()", title: "Pivot toward the flame", body: "Left wheel back, right wheel forward: the robot spins on the spot without creeping closer. turnRight() is the mirror image." },
    { file: "ino", match: "void approachFire()", title: "Close in", body: "Both wheels forward for APPROACH_STEP_MS (300 ms), about 12 cm on a typical TT-motor chassis." },
    { file: "ino", match: "void sweepNozzle()", title: "Sweep the nozzle", body: "The servo goes to 45°, waits 700 ms, swings to 135°, waits again and returns to 90°, covering the area in front of the robot." },
    { file: "ino", match: "void sprayWater()", title: "One water burst", body: "D7 goes HIGH for PUMP_ON_MS (3 s). It drives a MOSFET, transistor or relay, never the pump directly." },
    { file: "ino", match: "Serial.begin(SERIAL_BAUD)", title: "Talk to the PC", body: "Opens the serial port at 9600 baud so you can watch the sensor values in the Serial Monitor." },
    { file: "ino", match: "waterServo.attach(SERVO_PIN)", title: "Safe start-up", body: "The servo is attached to D6 and centred, the pump starts LOW and the motors are stopped, so the robot always powers up safely." },
    { file: "ino", match: "int leftValue = digitalRead(LEFT_FLAME)", title: "Read the eyes", body: "Each sensor gives a digital 1 (no flame) or 0 (flame). A0 and A1 are used here as ordinary digital inputs." },
    { file: "ino", match: "bool overshot =", title: "Where is the flame?", body: "Both sensors seeing it means straight ahead. So does an overshoot: if the flame jumps to the other sensor right after a turn, the robot just turned past it." },
    { file: "ino", match: "if (fireAhead)", title: "Fight the fire", body: "Close in only if the last burst failed, then sweep and spray. While delay() runs the sensors are not read, so one attack takes about 4.5 s, or 4.8 s when it closes in first." },
    { file: "ino", match: "} else if (leftSees)", title: "Steer", body: "Only one sensor sees the flame, so it is off to that side. The robot pivots toward it and checks again on the next loop." },
    { file: "ino", match: "} else {", title: "Wait safely", body: "No flame: pump off, motors stopped, nozzle centred. The robot waits until a flame comes into view." },
    { file: "ino", match: "delay(LOOP_DELAY_MS)", title: "Loop timing", body: "A 100 ms pause before the next reading, so the sensors are checked about ten times per second while idle." },
    { file: "config", match: "#define FLAME_ACTIVE", title: "Active LOW sensors", body: "The flame modules pull DO LOW when they see a flame. If yours are active HIGH, change this one line." },
    { file: "config", match: "#define ENA", title: "Enable pins", body: "ENA and ENB switch each motor on or off. Servo.h uses Timer1, which disables PWM on D9/D10, so every move is a timed full-power pulse." },
    { file: "config", match: "#define PUMP_PIN", title: "Pump driver pin", body: "D7 only switches the driver. Use a logic-level MOSFET or a relay module, with a flyback diode across the pump." },
    { file: "config", match: "#define TURN_STEP_MS", title: "Tune the seeking", body: "Pulse lengths for turning and closing in. Longer pulses move faster but aim less precisely; tune them for your motors and battery." },
    { file: "config", match: "#define PUMP_ON_MS", title: "Tune the response", body: "Sweep angles, sweep time, spray time and loop delay are all here. Change them and re-upload." },
  ];

  /* ---------- Command palette ---------- */
  FT.palette = [
    { icon: "🧭", label: "Overview", href: "#overview" },
    { icon: "🖼️", label: "Project poster", href: "#poster" },
    { icon: "🧩", label: "Parts", href: "#components" },
    { icon: "🔁", label: "How it works", href: "#how" },
    { icon: "🎮", label: "Simulator", href: "#simulator" },
    { icon: "🔌", label: "Wiring", href: "#wiring" },
    { icon: "💻", label: "Code", href: "#code" },
    { icon: "🛠️", label: "Build guide", href: "#build" },
    { icon: "🚀", label: "Impact & roadmap", href: "#impact" },
    { icon: "❓", label: "Quiz", href: "#quiz" },
    { icon: "💬", label: "FAQ", href: "#faq" },
    { icon: "👥", label: "Team", href: "#team" },
    { icon: "🌓", label: "Toggle light / dark theme", action: "theme", hint: "action" },
    { icon: "📋", label: "Copy the Arduino code", action: "copy-code", hint: "action" },
    { icon: "🔥", label: "Add a flame to the simulator", action: "sim-flame", hint: "action" },
    { icon: "🐙", label: "Open the GitHub repository", url, hint: "github" },
    { icon: "🐞", label: "Report a bug", url: `${url}/issues/new?template=bug_report.yml`, hint: "github" },
    { icon: "💡", label: "Suggest a feature", url: `${url}/issues/new?template=feature_request.yml`, hint: "github" },
  ];
})(window.FT);
