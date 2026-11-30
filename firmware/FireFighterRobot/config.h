/*
 * config.h - pin map and tuning values for the Fire Fighter Robot (v2.0)
 * ------------------------------------------------------------------
 * Every pin and timing used by FireFighterRobot.ino lives here, so the
 * wiring and the behaviour can be tuned without touching the logic.
 */
#pragma once

// ---------- IR flame sensors (digital DO output, both facing forward) ----------
#define LEFT_FLAME   A0
#define RIGHT_FLAME  A1
#define FLAME_ACTIVE LOW        // most IR flame modules pull DO LOW when they see a flame

// ---------- L298N motor driver ----------
#define IN1 2                   // left motor direction
#define IN2 3
#define IN3 4                   // right motor direction
#define IN4 5
#define ENA 9                   // left motor on/off  - remove the ENA jumper on the L298N
#define ENB 10                  // right motor on/off - remove the ENB jumper on the L298N
// Servo.h uses Timer1, which disables PWM on D9/D10 on the Uno. The motors
// are therefore switched fully on or off, and every move is a timed pulse.

// ---------- Water system ----------
#define SERVO_PIN 6             // nozzle servo signal
#define PUMP_PIN  7             // input of a pump DRIVER (MOSFET / transistor / relay), never the pump itself

// ---------- Fire seeking ----------
#define TURN_STEP_MS          80    // pivot this long toward a flame seen by one sensor
#define APPROACH_STEP_MS      300   // both wheels run this long to close in when a flame survives a burst

// ---------- Water attack ----------
#define SERVO_CENTER_DEG      90    // nozzle straight ahead
#define SERVO_SWEEP_START_DEG 45    // first end of the nozzle sweep
#define SERVO_SWEEP_END_DEG   135   // second end of the nozzle sweep
#define SWEEP_STEP_MS         700   // time spent at each end of the sweep
#define PUMP_ON_MS            3000  // length of one water burst

// ---------- General ----------
#define SERIAL_BAUD           9600
#define LOOP_DELAY_MS         100   // pause between sensor readings
