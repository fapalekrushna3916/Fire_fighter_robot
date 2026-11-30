# 🛠️ Build guide

[← Back to README](../README.md) · [Interactive checklist on the website](https://fapalekrushna3916.github.io/Fire_fighter_robot/#build) · [Wiring guide](WIRING.md)

Ten steps from a box of parts to the first spray. Plan for **about 3½ hours**.

> [!CAUTION]
> Test only with a small candle on a non-flammable surface, with an adult present and water nearby. Never test near paper, fabric or other flammable materials.

## Progress

- [ ] 1. Gather parts & tools
- [ ] 2. Assemble the chassis
- [ ] 3. Mount the electronics
- [ ] 4. Wire the motor driver
- [ ] 5. Fit the flame sensors
- [ ] 6. Install the servo & nozzle
- [ ] 7. Build the pump circuit
- [ ] 8. Upload the firmware
- [ ] 9. Calibrate the sensors
- [ ] 10. Run a safe test

<sub>Tip: the website version of this checklist saves your progress automatically.</sub>

---

### 1. Gather parts & tools · ⏱ 15 min
Collect everything in [`hardware/bill-of-materials.csv`](../hardware/bill-of-materials.csv), plus a screwdriver set, a wire stripper, a hot-glue gun and a multimeter. Charge the batteries. A soldering iron is useful for the pump driver.

> 💡 Lay the parts out on the chassis first to plan where everything will sit.

### 2. Assemble the chassis · ⏱ 30 min
- Screw the two TT motors into their brackets.
- Push the wheels onto the motor shafts.
- Fit the caster wheel at the rear.

> 💡 Solder or crimp the motor leads before mounting; they are hard to reach later.

### 3. Mount the electronics · ⏱ 20 min
Fix the Arduino, the L298N and the battery holder with standoffs or double-sided tape.
- Arduino near the centre, with the USB port reachable.
- L298N close to the motors.
- Battery low and central for balance. Leave room at the back for the water tank.

### 4. Wire the motor driver · ⏱ 20 min
- Left motor → OUT1/OUT2, right motor → OUT3/OUT4.
- IN1–IN4 → D2–D5.
- **Remove the ENA/ENB jumpers**, then ENA → D9 and ENB → D10.
- Battery + → L298N +12V, battery − → GND, and join the L298N GND to the Arduino GND.

### 5. Fit the flame sensors · ⏱ 15 min
Mount one sensor at the front-left and one at the front-right, each angled about 15° outward.
- Left DO → A0, right DO → A1.
- VCC → 5V, GND → GND.

### 6. Install the servo & nozzle · ⏱ 20 min
- Mount the servo at the front centre and fix the nozzle to its horn.
- Signal → D6, VCC → 5 V, GND → GND.
- Route the tube so it does not pull on the horn.

> 💡 Set the servo to 90° *before* fitting the horn, so 90° points straight ahead.

### 7. Build the pump circuit · ⏱ 30 min
Put the pump in the tank, run the tube to the nozzle and switch it with a driver (see [pump driver options](WIRING.md#pump-driver-options)):
- D7 → MOSFET gate (or transistor base resistor, or relay IN).
- Flyback diode across the pump terminals.
- Pump power from the battery, all grounds common.

> 💡 Test the pump on its own first, with a tiny sketch that sets D7 HIGH for a second.

### 8. Upload the firmware · ⏱ 10 min
1. Install the [Arduino IDE](https://www.arduino.cc/en/software). The Servo library is built in.
2. Open [`firmware/FireFighterRobot/FireFighterRobot.ino`](../firmware/FireFighterRobot/FireFighterRobot.ino).
3. **Tools → Board → Arduino Uno**, then choose the port.
4. Click **Upload**.

If you changed any wiring, update [`config.h`](../firmware/FireFighterRobot/config.h) first.

### 9. Calibrate the sensors · ⏱ 15 min
- Open the Serial Monitor at **9600 baud**.
- With no flame you should see `Left: 1 Right: 1`.
- Turn each sensor's potentiometer until a candle about 50 cm away reads `0`.

> 💡 Calibrate indoors, away from sunlight and bright lamps. Try the ☀️ *Sunlight* switch in the [simulator](https://fapalekrushna3916.github.io/Fire_fighter_robot/#simulator) to see why.

### 10. Run a safe test · ⏱ 10 min
Place a small candle on a non-flammable surface in front of the robot. It should:
1. stop (motors are already stopped in v1.0),
2. sweep the nozzle 45° → 135° → 90°,
3. spray water for 3 seconds,
4. read the sensors again and repeat while the flame is still seen.

> 💡 Film the test. It is great evidence for your project report!

---

Stuck? Check the [FAQ on the website](https://fapalekrushna3916.github.io/Fire_fighter_robot/#faq) or [open an issue](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=bug_report.yml).
