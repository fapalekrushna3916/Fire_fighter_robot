/*
 * ==================================================================
 *  FIRE FIGHTER ROBOT - Arduino Uno firmware (v2.0, fire seeking)
 *  FIRETECH | Group 3 | Department of Mechanical Engineering
 *  Sanjivani University, Kopargaon
 *  Krushna Fapale & Vaibhav Ghare
 * ------------------------------------------------------------------
 *  Detect -> Move towards fire -> Pump -> Extinguish
 *    1. Reads two forward-facing IR flame sensors (left A0, right A1).
 *    2. Only one sensor sees the flame: pivot toward that side for
 *       TURN_STEP_MS (one wheel forward, one backward).
 *    3. Both sensors see it - or it jumped to the other sensor right
 *       after a turn, so the robot just turned past it - the flame is
 *       straight ahead:
 *         - sweep the nozzle 45 -> 135 -> 90 degrees
 *         - run the pump for 3 s through a driver circuit
 *       If the flame survives the burst, the next loop first drives
 *       forward for APPROACH_STEP_MS to close in, then sprays again.
 *    4. No flame: motors stopped, pump off, nozzle centred.
 *    Sensor values are printed to the Serial Monitor at 9600 baud.
 *
 *  Two digital sensors give direction but not distance, so set their
 *  range (potentiometer) close to the spray reach, about 50 cm.
 *  Pins and timings are in config.h. The stationary v1.0 sketch is
 *  in the git history.
 *  Try the logic in your browser:
 *  https://fapalekrushna3916.github.io/Fire_fighter_robot/#simulator
 * ==================================================================
 */

#include <Servo.h>
#include "config.h"

Servo waterServo;

// True when the previous loop sprayed at a flame straight ahead.
// If that flame is still there, the robot was too far away: close in.
bool attackedLastLoop = false;

// Direction of the previous loop's turn: -1 = left, 1 = right, 0 = none.
int lastTurn = 0;

// Disable both H-bridge channels and release every direction input.
void stopMotors() {
  digitalWrite(ENA, LOW);
  digitalWrite(ENB, LOW);

  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, LOW);
}

// Run the wheels for `ms` milliseconds, then stop.
// leftDir / rightDir: 1 = forward, 0 = off, -1 = backward.
void drive(int leftDir, int rightDir, unsigned long ms) {
  digitalWrite(IN1, leftDir > 0 ? HIGH : LOW);
  digitalWrite(IN2, leftDir < 0 ? HIGH : LOW);
  digitalWrite(IN3, rightDir > 0 ? HIGH : LOW);
  digitalWrite(IN4, rightDir < 0 ? HIGH : LOW);
  digitalWrite(ENA, leftDir != 0 ? HIGH : LOW);
  digitalWrite(ENB, rightDir != 0 ? HIGH : LOW);
  delay(ms);
  stopMotors();
}

// Flame on the left: pivot left on the spot (left wheel back, right forward).
void turnLeft() {
  drive(-1, 1, TURN_STEP_MS);
}

// Flame on the right: pivot right on the spot (left wheel forward, right back).
void turnRight() {
  drive(1, -1, TURN_STEP_MS);
}

// Flame straight ahead but out of reach: both wheels run to close in.
void approachFire() {
  drive(1, 1, APPROACH_STEP_MS);
}

// Sweep the nozzle across the fire zone, then point it straight ahead.
void sweepNozzle() {
  waterServo.write(SERVO_SWEEP_START_DEG);
  delay(SWEEP_STEP_MS);

  waterServo.write(SERVO_SWEEP_END_DEG);
  delay(SWEEP_STEP_MS);

  waterServo.write(SERVO_CENTER_DEG);
}

// One water burst. PUMP_PIN switches a MOSFET / transistor / relay
// driver - never connect the pump directly to an Arduino pin.
void sprayWater() {
  digitalWrite(PUMP_PIN, HIGH);
  delay(PUMP_ON_MS);
  digitalWrite(PUMP_PIN, LOW);
}

void setup() {
  Serial.begin(SERIAL_BAUD);

  pinMode(LEFT_FLAME, INPUT);
  pinMode(RIGHT_FLAME, INPUT);

  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);

  pinMode(ENA, OUTPUT);
  pinMode(ENB, OUTPUT);

  pinMode(PUMP_PIN, OUTPUT);
  digitalWrite(PUMP_PIN, LOW);

  waterServo.attach(SERVO_PIN);
  waterServo.write(SERVO_CENTER_DEG);

  stopMotors();
}

void loop() {
  int leftValue = digitalRead(LEFT_FLAME);
  int rightValue = digitalRead(RIGHT_FLAME);

  Serial.print("Left: ");
  Serial.print(leftValue);
  Serial.print(" Right: ");
  Serial.println(rightValue);

  bool leftSees = (leftValue == FLAME_ACTIVE);
  bool rightSees = (rightValue == FLAME_ACTIVE);

  // Straight ahead if both sensors see it, or if the flame jumped to the
  // other sensor right after a turn (the robot turned past it).
  bool overshot = (leftSees && lastTurn == 1) ||
                  (rightSees && lastTurn == -1);
  bool fireAhead = (leftSees && rightSees) || overshot;
  int turn = 0;

  if (fireAhead) {
    // If the flame survived the last burst, it is out of reach: close in.
    if (attackedLastLoop) {
      approachFire();
    }
    sweepNozzle();
    sprayWater();
  } else if (leftSees) {
    turnLeft();
    turn = -1;
  } else if (rightSees) {
    turnRight();
    turn = 1;
  } else {
    // No flame: wait safely.
    digitalWrite(PUMP_PIN, LOW);
    stopMotors();
    waterServo.write(SERVO_CENTER_DEG);
  }

  attackedLastLoop = fireAhead;
  lastTurn = turn;
  delay(LOOP_DELAY_MS);
}
