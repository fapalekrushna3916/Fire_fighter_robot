# Contributing to Fire Fighter Robot

Thanks for helping! Every kind of contribution is welcome: bug reports, ideas, code, documentation, and photos of your own build.

## Ways to help

| I want to… | Do this |
|---|---|
| Report something broken | Open a [bug report](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=bug_report.yml) |
| Suggest an upgrade | Open an [idea](https://github.com/fapalekrushna3916/Fire_fighter_robot/issues/new?template=feature_request.yml), or 👍 an existing one |
| Ask a question / show my robot | Start a [discussion](https://github.com/fapalekrushna3916/Fire_fighter_robot/discussions) |
| Change code or docs | Fork → branch → pull request (see below) |

## Project layout

- `firmware/FireFighterRobot/`: the Arduino sketch. Pins and timings are in `config.h`.
- `website/`: the GitHub Pages site (plain HTML/CSS/JS, no build step).
  - Page text and data (parts, pins, quiz, build steps) live in `website/assets/js/data.js`.
  - The firmware simulator is `website/assets/js/simulator.js`. Its constants mirror `config.h`.
- `docs/`: build and wiring guides. `hardware/`: bill of materials.

## Working on the firmware

```bash
arduino-cli core install arduino:avr
arduino-cli lib install Servo
arduino-cli compile --fqbn arduino:avr:uno firmware/FireFighterRobot
```

Or open the sketch in the Arduino IDE and click ✔ **Verify**. Every push that touches `firmware/` is compiled by the **Firmware CI** workflow.

If you change a pin or a timing in `config.h`, please update `docs/WIRING.md` and the matching values in `website/assets/js/data.js` and `simulator.js`.

## Working on the website

```bash
python -m http.server 8000 --directory website
```

Open <http://localhost:8000> and test on a desktop and a phone-sized window, in both the light and dark themes. Pushing to `main` deploys the site automatically through the **Deploy website** workflow.

## Pull request flow

1. Fork the repository and create a branch: `git checkout -b feature/smart-aiming`.
2. Make your change and keep commits focused, e.g. `firmware: aim nozzle at triggering sensor`.
3. Push and open a pull request. The template has a short checklist.

## Code style

- Two-space indentation, UTF-8, LF line endings (see `.editorconfig`).
- Arduino: constants in `config.h`, small named functions, comments that explain *why*.
- JavaScript: plain ES2020, no frameworks, `const`/`let`, descriptive names.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Thank you! 🔥
