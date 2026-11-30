/*
 * ==================================================================
 *  FIRE FIGHTER ROBOT - Arduino Uno firmware (v1.0)
 *  FIRETECH | Engineering Project | Group 3
 *  Krushna Fapale & Vaibhav Ghare
 * ------------------------------------------------------------------
 *  What it does
 *    1. Reads two IR flame sensors (left = A0, right = A1).
 *    2. If either sensor sees a flame:
 *         - stops both drive motors (L298N)
 *         - sweeps the nozzle servo 45 -> 135 -> 90 degrees
 *         - runs the water pump for 3 s through a driver circuit
 *    3. Otherwise: motors stopped, pump off, nozzle centred.
 *    Sensor values are printed to the Serial Monitor at 9600 baud.
 *
 *  Pins and timings are in config.h.
 *  Try the logic in your browser:
 *  https://fapalekrushna3916.github.io/Fire_fighter_robot/#simulator
 * ==================================================================
 */

#include <Servo.h>
#include "config.h"

Servo waterServo;

// Disable both H-bridge channels and release every direction input.
void stopMotors() {
  digitalWrite(ENA, LOW);
  digitalWrite(ENB, LOW);

  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, LOW);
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

  bool fireDetected =
    (leftValue == FLAME_ACTIVE ||
     rightValue == FLAME_ACTIVE);

  if (fireDetected) {
    stopMotors();
    sweepNozzle();
    sprayWater();
  } else {
    digitalWrite(PUMP_PIN, LOW);
    stopMotors();
    waterServo.write(SERVO_CENTER_DEG);
  }

  delay(LOOP_DELAY_MS);
}
