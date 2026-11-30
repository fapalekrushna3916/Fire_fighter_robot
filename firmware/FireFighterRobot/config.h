/*
 * config.h - pin map and tuning values for the Fire Fighter Robot
 * ------------------------------------------------------------------
 * Every pin and timing used by FireFighterRobot.ino lives here, so the
 * wiring can be changed without touching the program logic.
 */
#pragma once

// ---------- IR flame sensors (digital DO output) ----------
#define LEFT_FLAME   A0
#define RIGHT_FLAME  A1
#define FLAME_ACTIVE LOW        // most IR flame modules pull DO LOW when they see a flame

// ---------- L298N motor driver ----------
#define IN1 2                   // motor A direction
#define IN2 3
#define IN3 4                   // motor B direction
#define IN4 5
#define ENA 9                   // motor A enable/speed - remove the ENA jumper on the L298N
#define ENB 10                  // motor B enable/speed - remove the ENB jumper on the L298N

// ---------- Water system ----------
#define SERVO_PIN 6             // nozzle servo signal
#define PUMP_PIN  7             // input of a pump DRIVER (MOSFET / transistor / relay), never the pump itself

// ---------- Behaviour ----------
#define SERIAL_BAUD           9600
#define SERVO_CENTER_DEG      90    // nozzle straight ahead
#define SERVO_SWEEP_START_DEG 45    // first end of the nozzle sweep
#define SERVO_SWEEP_END_DEG   135   // second end of the nozzle sweep
#define SWEEP_STEP_MS         700   // time spent at each end of the sweep
#define PUMP_ON_MS            3000  // length of one water burst
#define LOOP_DELAY_MS         100   // pause between sensor readings
