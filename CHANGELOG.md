# Changelog

## v2.0.0 · Fire seeking

The robot now **moves towards the fire**, matching the project poster (Detect → Move towards fire → Pump → Extinguish).

- **Firmware**
  - Only one sensor sees the flame → pivot toward it for `TURN_STEP_MS` (80 ms).
  - Both sensors see it, or it jumps to the other sensor right after a turn (overshoot) → the flame is straight ahead → sweep the nozzle and spray.
  - The flame survived the last burst → drive forward `APPROACH_STEP_MS` (300 ms) before spraying again.
  - New helpers `drive()`, `turnLeft()`, `turnRight()`, `approachFire()` and two settings in `config.h`.
  - Motors are switched fully on/off because `Servo.h` disables PWM on D9/D10 on the Uno.
- **Simulator**: the virtual robot now drives with differential-drive physics, leaves a path trail, and shows live motor pins (IN1–IN4, ENA/ENB) and the new `loop()` lines. Both sensors face forward, and the spray reach is 55 cm (mini pump).
- **Docs and website**: updated build steps (sensors facing forward, safer candle test), wiring notes, FAQ, quiz (10 questions) and code tour.

## v1.0.0 · First public version

- Stationary fire guard: on a flame it stops, sweeps the nozzle 45° → 135° → 90° and sprays for 3 s.
- New repository structure, interactive website with simulator, documentation, CI and issue templates.
- Project poster added.
