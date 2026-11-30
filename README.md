<div align="center">

<img src=".github/assets/banner.svg" alt="Fire Fighter Robot: an Arduino robot that detects flame and sprays water" width="100%">

<br><br>

[![Live website](https://img.shields.io/badge/Live_website-open-ff6a00?style=for-the-badge&logo=githubpages&logoColor=white)](https://fapalekrushna3916.github.io/Fire_fighter_robot/)
[![Simulator](https://img.shields.io/badge/Simulator-try_it-38bdf8?style=for-the-badge&logo=arduino&logoColor=white)](https://fapalekrushna3916.github.io/Fire_fighter_robot/#simulator)
[![Build guide](https://img.shields.io/badge/Build_guide-10_steps-22c55e?style=for-the-badge)](docs/BUILD_GUIDE.md)

[![Deploy website](https://github.com/fapalekrushna3916/Fire_fighter_robot/actions/workflows/pages.yml/badge.svg)](https://github.com/fapalekrushna3916/Fire_fighter_robot/actions/workflows/pages.yml)
[![Firmware CI](https://github.com/fapalekrushna3916/Fire_fighter_robot/actions/workflows/firmware-ci.yml/badge.svg)](https://github.com/fapalekrushna3916/Fire_fighter_robot/actions/workflows/firmware-ci.yml)
![Board](https://img.shields.io/badge/board-Arduino_Uno-00979D?logo=arduino&logoColor=white)
![Firmware](https://img.shields.io/badge/firmware-C%2B%2B-00599C?logo=cplusplus&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)

**An Arduino Uno robot that spots a flame with two IR sensors, turns toward it, closes in,<br>sweeps a servo-aimed nozzle and fires a 3-second burst of water.**

<sub>Group 3 · Department of Mechanical Engineering · Sanjivani University, Kopargaon</sub>

[🌐 Website](https://fapalekrushna3916.github.io/Fire_fighter_robot/) ·
[🖼️ Poster](#poster) ·
[🎮 Simulator](https://fapalekrushna3916.github.io/Fire_fighter_robot/#simulator) ·
[🔌 Wiring](docs/WIRING.md) ·
[🛠️ Build guide](docs/BUILD_GUIDE.md) ·
[💻 Firmware](firmware/FireFighterRobot) ·
[🐞 Report a bug](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=bug_report.yml) ·
[💡 Suggest an idea](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=feature_request.yml)

</div>

---

## ✨ What's inside

| | Feature | What you can do |
|:-:|---|---|
| 🎮 | **Live firmware simulator** | Run the real `loop()` in your browser and watch the robot turn toward a flame, spray and close in. Drag flames, move the robot, turn the sensor pot or switch on sunlight noise while the pins, the code trace and the Serial Monitor update live. |
| 🔌 | **Wiring explorer** | Hover any wire to trace it, filter by signal type, or click a module to list only its pins. |
| 💻 | **Code tour** | The sketch is loaded straight from this repo, with syntax highlighting and a 16-step guided explanation. |
| 🧩 | **Parts explorer** | Search and filter every component; open a card for specs, connections and build tips. |
| 🛠️ | **Build checklist** | Ten steps from parts box to first spray, with progress saved in your browser. |
| ❓ | **Quiz & FAQ** | Eight viva-style questions plus troubleshooting answers. |
| 🌗 | **Comfort features** | Light/dark theme, mobile layout, <kbd>Ctrl</kbd> + <kbd>K</kbd> quick jump, keyboard shortcuts. |

<a name="poster"></a>

## 🖼️ Project poster

<div align="center">
  <img src="website/assets/img/poster.jpg" width="440" alt="Firefighting Robot project poster: Detect, Respond, Extinguish. An intelligent robot to fight fires and save lives. Sanjivani University Kopargaon, Department of Mechanical Engineering. Team: Vaibhav Ghare and Krushna Fapale.">
  <br>
  <sub><b>Firefighting Robot</b> · Detect · Respond · Extinguish<br>Sanjivani University, Kopargaon · Department of Mechanical Engineering</sub>
</div>

## 📸 Preview

<table>
  <tr>
    <td width="50%"><img src="docs/assets/preview-hero.png" alt="Home page: the robot's nozzle follows your cursor and sprays embers"></td>
    <td width="50%"><img src="docs/assets/preview-simulator.png" alt="Firmware simulator spraying a detected flame"></td>
  </tr>
  <tr>
    <td align="center"><sub>Interactive hero: aim the nozzle and douse the embers</sub></td>
    <td align="center"><sub>Digital twin of <code>FireFighterRobot.ino</code></sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/preview-wiring.png" alt="Wiring explorer with the A0 wire highlighted"></td>
    <td width="50%"><img src="docs/assets/preview-code.png" alt="Code viewer with the Explain tour"></td>
  </tr>
  <tr>
    <td align="center"><sub>Wiring explorer</sub></td>
    <td align="center"><sub>Code viewer + Explain tour</sub></td>
  </tr>
</table>

## ⚙️ How it works

**Detect → Move towards fire → Pump → Extinguish** (firmware v2.0)

```mermaid
flowchart TD
    A(["Power on"]) --> B["setup(): pins, Serial at 9600 baud,<br/>nozzle at 90°, motors stopped"]
    B --> C{{"loop()"}}
    C --> D["Read left (A0) and right (A1) flame sensors"]
    D --> E["Print: Left: x Right: y"]
    E --> F{"Where is the flame?"}
    F -- "Both sensors, or overshot<br/>right after a turn" --> G{"Survived the<br/>last burst?"}
    G -- "Yes" --> H["approachFire(): both wheels 300 ms"]
    G -- "No" --> I
    H --> I["sweepNozzle(): 45° → 135° → 90°"]
    I --> J["sprayWater(): pump ON for 3 s"]
    F -- "Left only" --> K["turnLeft(): pivot 80 ms"]
    F -- "Right only" --> L["turnRight(): pivot 80 ms"]
    F -- "None" --> M["Pump OFF · motors stopped · nozzle 90°"]
    J --> N["Remember: attacked? which way did it turn?<br/>delay(100 ms)"]
    K --> N
    L --> N
    M --> N
    N --> C
```

<details>
<summary><b>⏱️ Timing of one fire attack (about 4.5 s, or 4.8 s with closing in)</b></summary>

| Step | Pins | Duration |
|---|---|---|
| `approachFire()` (only if the last burst failed) | D2–D5 = 1 0 1 0, D9 + D10 HIGH | 300 ms |
| Servo to 45° | D6 | 700 ms |
| Servo to 135° | D6 | 700 ms |
| Servo back to 90° | D6 | instant |
| Pump ON | D7 → HIGH | 3000 ms |
| Pump OFF, then loop delay | D7 → LOW | 100 ms |
| **Total** | | **≈ 4.5 s (4.8 s)** |

A steering step is an 80 ms pivot plus the 100 ms loop delay, so the robot corrects its aim about five times per second. While `delay()` runs the sensors are not read, so it always finishes a burst before it looks again.
</details>

> [!NOTE]
> Two digital flame sensors tell the robot **which way** the flame is, but not **how far**. So v2.0 sprays first and only drives closer if the flame survives the burst. Set the sensors' range to roughly your spray reach (about 50 cm) for the best results. The original stationary sketch (v1.0) is in the [commit history](https://github.com/fapalekrushna3916/Fire_fighter_robot/commits/main) and the [changelog](CHANGELOG.md).

## 🧰 Hardware

| Qty | Part | Role |
|:-:|---|---|
| 1 | Arduino Uno (ATmega328P) | Main controller |
| 2 | IR flame sensor module (digital DO, active LOW) | Flame detection, left and right |
| 1 | L298N dual H-bridge driver | Drives both DC motors |
| 2 | TT geared DC motor + wheel | Drive |
| 1 | Servo motor (e.g. SG90) | Aims the water nozzle |
| 1 | Mini submersible pump (3–6 V DC) | Water delivery |
| 1 | Pump driver: logic-level MOSFET or relay module + flyback diode | Lets D7 switch the pump safely |
| 1 | Battery pack (e.g. 2 × 18650, ≈ 7.4 V) | Power |
| 1 | Water tank, silicone tube, nozzle | Water system |
| 1 | 2WD chassis with caster wheel (designed in SolidWorks) | Structure |
| – | Jumper wires | Connections |

📄 Full list: [`hardware/bill-of-materials.csv`](hardware/bill-of-materials.csv) (GitHub shows it as a searchable table).

## 🔌 Wiring

| Arduino pin | In code | Connects to |
|:-:|---|---|
| A0 | `LEFT_FLAME` | Left flame sensor DO |
| A1 | `RIGHT_FLAME` | Right flame sensor DO |
| D2 · D3 | `IN1` · `IN2` | L298N motor A direction |
| D4 · D5 | `IN3` · `IN4` | L298N motor B direction |
| D9 · D10 | `ENA` · `ENB` | L298N motor on/off (remove the jumpers) |
| D6 | `SERVO_PIN` | Servo signal |
| D7 | `PUMP_PIN` | Pump driver input |

```mermaid
flowchart LR
    BAT["🔋 Battery"] --> UNO
    BAT --> DRV
    BAT --> PD
    FL["🔥 Left flame sensor"] -- "A0" --> UNO["🧠 Arduino Uno"]
    FR["🔥 Right flame sensor"] -- "A1" --> UNO
    UNO -- "D2–D5, D9, D10" --> DRV["⚙️ L298N"] --> MOT["🛞 2 × TT motors"]
    UNO -- "D6" --> SRV["🎯 Servo + nozzle"]
    UNO -- "D7" --> PD["🔌 Pump driver"] --> PUMP["💧 Water pump"]
```

> [!WARNING]
> **Never connect the pump directly to D7.** An Arduino pin supplies about 20 mA; the pump needs far more. D7 only switches a MOSFET, transistor or relay, and every ground must be connected together.

> [!TIP]
> `Servo.h` uses Timer1, which disables PWM on D9/D10 on the Uno. That's why the sketch moves in short, timed full-power pulses instead of using speed control.

More detail, including power wiring: [`docs/WIRING.md`](docs/WIRING.md).

## 🚀 Quick start

1. **Download** this repository (green **Code** button → *Download ZIP*) or clone it:
   ```bash
   git clone https://github.com/fapalekrushna3916/Fire_fighter_robot.git
   ```
2. Open `firmware/FireFighterRobot/FireFighterRobot.ino` in the **Arduino IDE** (the Servo library is built in).
3. Select **Tools → Board → Arduino Uno** and your port, then click **Upload**.
4. Open the **Serial Monitor** at **9600 baud**. With no flame you should see `Left: 1 Right: 1`.

<details>
<summary><b>Using arduino-cli instead</b></summary>

```bash
arduino-cli core install arduino:avr
arduino-cli lib install Servo
arduino-cli compile --fqbn arduino:avr:uno firmware/FireFighterRobot
arduino-cli upload -p COM3 --fqbn arduino:avr:uno firmware/FireFighterRobot
```
Replace `COM3` with your board's port (`/dev/ttyACM0` on Linux, `/dev/cu.usbmodem…` on macOS).
</details>

<details>
<summary><b>Run the website on your computer</b></summary>

The site is plain HTML, CSS and JavaScript with no build step:

```bash
python -m http.server 8000 --directory website
```

Then open <http://localhost:8000>. Run locally like this, the code viewer fetches the firmware from GitHub.
</details>

Want to change a pin or the spray time? Edit [`config.h`](firmware/FireFighterRobot/config.h). Every setting lives there.

## 🗂️ Repository structure

```text
Fire_fighter_robot/
├── firmware/
│   └── FireFighterRobot/
│       ├── FireFighterRobot.ino   ← main sketch (open this in the Arduino IDE)
│       └── config.h               ← pins and timings
├── website/                       ← GitHub Pages site (no build step)
│   ├── index.html
│   ├── 404.html
│   └── assets/  css · js · img
├── hardware/
│   └── bill-of-materials.csv
├── docs/
│   ├── BUILD_GUIDE.md
│   ├── WIRING.md
│   └── assets/                    ← README screenshots
├── .github/
│   ├── workflows/                 ← website deploy + firmware compile check
│   ├── ISSUE_TEMPLATE/            ← bug and idea forms
│   └── assets/banner.svg
├── CONTRIBUTING.md
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CITATION.cff
└── LICENSE
```

Every push to `main` redeploys the website, and every change under `firmware/` is compiled for the Arduino Uno by GitHub Actions.

<a name="roadmap"></a>

## 🛣️ Roadmap

- [x] Flame detection with two IR sensors
- [x] Turn toward the flame and close in when out of reach (v2.0)
- [x] Servo nozzle sweep and 3-second water burst
- [x] Interactive website with a firmware simulator
- [ ] Bluetooth / Wi-Fi monitoring and manual driving
- [ ] Camera for remote visual monitoring
- [ ] Temperature, smoke and gas sensors
- [ ] Distance sensor so it stops at the ideal spraying range
- [ ] Obstacle avoidance and a room search when no flame is in view
- [ ] Mobile app with live sensor readings

Want one of these sooner? [Open an idea](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=feature_request.yml) or 👍 an existing one.

## ⚠️ Safety & limitations

> [!CAUTION]
> This is an **educational prototype**, not a firefighting device. It **drives toward flames**, so test only with a small candle in a heavy metal holder on a non-flammable surface, with an adult present, water nearby and the power switch within reach.

- Detection depends on distance and ambient light; sunlight and incandescent lamps can trigger the sensors.
- The water tank is small, and run time depends on the battery.
- With no distance sensor it may spend one burst out of reach before closing in, and a flame closer than about 13 cm sits between the two sensors' views.
- It only sees flames within roughly ±30° of where it is pointing; it does not search the room.

## 🤝 Contributing

Ideas, fixes and photos of your own build are welcome! Read [`CONTRIBUTING.md`](CONTRIBUTING.md), then use the
[bug report](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=bug_report.yml) or
[idea](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=feature_request.yml) forms, or start a thread in
[Discussions](https://github.com/fapalekrushna3916/Fire_fighter_robot/discussions).

## 👥 Team

<table>
  <tr>
    <td align="center" width="180">
      <a href="https://github.com/fapalekrushna3916">
        <img src="https://github.com/fapalekrushna3916.png?size=160" width="96" alt="Krushna Fapale"><br>
        <b>Krushna Fapale</b>
      </a><br>
      <sub>@fapalekrushna3916</sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/gharevaibhav90">
        <img src="https://github.com/gharevaibhav90.png?size=160" width="96" alt="Vaibhav Ghare"><br>
        <b>Vaibhav Ghare</b>
      </a><br>
      <sub>@gharevaibhav90</sub>
    </td>
  </tr>
</table>

FIRETECH · Group 3 · Department of Mechanical Engineering · Sanjivani University, Kopargaon

## 📜 License & credits

Released under the [MIT License](LICENSE) © 2026 Krushna Fapale & Vaibhav Ghare.<br>
Based on the original project page by Vaibhav Ghare: [gharevaibhav90/Fire-Figter--Robot-](https://github.com/gharevaibhav90/Fire-Figter--Robot-).

If this project helped you, please ⭐ star the repo. It helps others find it!
