# 🔌 Wiring guide

[← Back to README](../README.md) · [Interactive wiring explorer](https://fapalekrushna3916.github.io/Fire_fighter_robot/#wiring) · [Build guide](BUILD_GUIDE.md)

All pin numbers come from [`firmware/FireFighterRobot/config.h`](../firmware/FireFighterRobot/config.h). If you rewire the robot, change them there.

## Signal connections

| Arduino pin | Macro in `config.h` | Connects to | Type | Notes |
|:-:|---|---|---|---|
| A0 | `LEFT_FLAME` | Left flame sensor **DO** (front-left, facing forward) | Digital input | Reads LOW when a flame is seen |
| A1 | `RIGHT_FLAME` | Right flame sensor **DO** (front-right, facing forward) | Digital input | Reads LOW when a flame is seen |
| D2 | `IN1` | L298N IN1 | Output | Motor A (left) direction |
| D3 | `IN2` | L298N IN2 | Output | Motor A (left) direction |
| D4 | `IN3` | L298N IN3 | Output | Motor B (right) direction |
| D5 | `IN4` | L298N IN4 | Output | Motor B (right) direction |
| D9 | `ENA` | L298N ENA | Output | Left motor on/off: **remove the ENA jumper** |
| D10 | `ENB` | L298N ENB | Output | Right motor on/off: **remove the ENB jumper** |
| D6 | `SERVO_PIN` | Servo signal wire (orange/yellow) | PWM | Sweeps 45° → 135° → 90° |
| D7 | `PUMP_PIN` | Pump driver input (MOSFET gate, transistor base resistor or relay IN) | Output | HIGH = pump ON |

> [!NOTE]
> **Why no speed control?** On the Arduino Uno, the Servo library uses Timer1, which disables PWM on D9 and D10. The firmware therefore switches each motor fully on or off, and every move is a timed pulse: an 80 ms pivot (`TURN_STEP_MS`) or a 300 ms approach (`APPROACH_STEP_MS`).

### Motor directions used by the firmware

| Move | IN1 IN2 (left) | IN3 IN4 (right) | ENA · ENB |
|---|---|---|---|
| Approach (forward) | 1 0 | 1 0 | 1 · 1 |
| Pivot left | 0 1 | 1 0 | 1 · 1 |
| Pivot right | 1 0 | 0 1 | 1 · 1 |
| Stop | 0 0 | 0 0 | 0 · 0 |

If the robot turns away from a flame or drives backwards, swap that motor's two wires on its L298N terminal.

## Power and ground

| From | To | Notes |
|---|---|---|
| Battery + (through a switch) | Arduino **VIN** | 7–12 V recommended for VIN |
| Battery + | L298N **+12V** (motor supply) | Motor power |
| Battery + | Pump driver supply | The driver switches this to the pump |
| L298N OUT1 / OUT2 | Left motor | Swap the two wires if it turns the wrong way |
| L298N OUT3 / OUT4 | Right motor | Swap the two wires if it turns the wrong way |
| Arduino **5V** | Flame sensor VCC (both) | Servo too, if lightly loaded |
| Every **GND** | One common ground | Battery, Arduino, L298N, sensors, servo, pump driver |

> [!WARNING]
> **Do not power the pump from D7.** An Arduino I/O pin is rated about 20 mA (40 mA absolute maximum); a pump draws hundreds of mA. Use a driver and put a **flyback diode** (e.g. 1N4007) across the pump terminals, with the stripe toward +.

> [!TIP]
> If the Arduino resets or the servo jitters when the pump starts, give the servo its own 5 V supply (or a buck converter), add a large capacitor such as 470 µF near the servo, and keep the grounds common.

## Block diagram

```mermaid
flowchart LR
    BAT["🔋 Battery pack"] -->|VIN| UNO["🧠 Arduino Uno"]
    BAT -->|+12V| DRV["⚙️ L298N"]
    BAT -->|V+| PD["🔌 Pump driver"]
    FL["🔥 Left flame sensor"] -->|DO → A0| UNO
    FR["🔥 Right flame sensor"] -->|DO → A1| UNO
    UNO -->|"D2–D5 (IN1–IN4)"| DRV
    UNO -->|"D9, D10 (ENA, ENB)"| DRV
    DRV -->|OUT1/2| ML["🛞 Left motor"]
    DRV -->|OUT3/4| MR["🛞 Right motor"]
    UNO -->|D6| SRV["🎯 Servo + nozzle"]
    UNO -->|D7| PD
    PD --> PUMP["💧 Water pump"]
```

## Pump driver options

<details>
<summary><b>Option A: logic-level N-channel MOSFET (recommended)</b></summary>

- D7 → 220 Ω resistor → MOSFET **gate**
- 10 kΩ from **gate** to GND, so the pump stays off while the Arduino boots
- MOSFET **source** → GND
- MOSFET **drain** → pump −
- Pump + → battery +
- Flyback diode across the pump (cathode/stripe to pump +)

Choose a logic-level part that fully turns on at 5 V on the gate (check "R<sub>DS(on)</sub> at V<sub>GS</sub> = 4.5 V" in the datasheet).
</details>

<details>
<summary><b>Option B: 5 V relay module</b></summary>

- Module **VCC** → 5V, **GND** → GND, **IN** → D7
- Relay **COM** → battery +, **NO** → pump +, pump − → GND

Some relay modules are active LOW (they switch on when IN is LOW). If yours is, the pump would run while the sketch expects it off. Either pick an active-HIGH module or invert the `digitalWrite` logic in the sketch.
</details>

## Flame sensor polarity check

1. Upload the sketch and open the Serial Monitor at **9600 baud**.
2. With no flame you should see `Left: 1 Right: 1`.
3. Bring a lit candle about 30–50 cm in front of one sensor: that side should change to `0`.
4. If your module reads `1` with a flame instead, set `#define FLAME_ACTIVE HIGH` in `config.h`.
