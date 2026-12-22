# Aurora Ridge

A three-mission browser flight game. Thread glowing rings over a dusk canyon
lake, slalom snowpeaks through a crosswind snow squall, then fly a night
approach under the aurora and put her down on the lit runway.

Combo scoring for chained and dead-centre rings, fuel orbs, wind and
turbulence, a full glass cockpit (attitude ball, radar, heading/speed/altitude
tapes), chase and cockpit cameras, and a fully synthesised WebAudio
soundscape — no assets, just code.

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/z31216120-tech/aurora-ridge/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/z31216120-tech/aurora-ridge/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

## Screenshots

| Flight | Ring run |
| --- | --- |
| ![Flight over the canyon lake](screenshots/1-flight.jpg) | ![Threading a glowing ring](screenshots/2-ring.jpg) |

| Night landing | Title screen |
| --- | --- |
| ![Night approach to the lit runway](screenshots/3-landing.jpg) | ![Title screen](screenshots/4-title.jpg) |

## Missions

1. **Canyon Lake (dusk)** — thread the ring course over the lake and learn the
   combo system.
2. **Snowpeak Slalom** — weave between peaks in a crosswind snow squall;
   wind and turbulence push the aircraft off line.
3. **Aurora Approach (night)** — fly the final approach under the aurora and
   land on the lit runway. A smooth touchdown earns the biggest bonus.

## How to play

- Chain rings without missing to raise the combo multiplier.
- Fly through the centre of a ring for a PERFECT bonus.
- Grab green fuel orbs to stay airborne.
- Lower the gear before landing and grease the touchdown for the landing bonus.

### Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Pitch and bank |
| Q / E | Rudder |
| Mouse (hold) | Steer |
| Shift / Ctrl | Throttle up / down |
| 1 / 2 / 3 | Throttle presets |
| Space | Air brake |
| G | Landing gear |
| C | Chase / cockpit camera |
| P | Pause |
| H | Help |
| M | Mute |
| R | Restart |

## Run locally

Requires Node.js (the server and game are TypeScript with no build step and
no dependencies to install).

```sh
node serve.ts
# then open http://localhost:8080
```

## Project structure

```
.
├── main.ts          # entry point
├── serve.ts         # tiny static file server (no dependencies)
├── game/            # game logic: flight model, missions, HUD, audio
├── screenshots/     # README screenshots
├── LICENSE          # MIT
└── README.md
```

## Tech notes

- **No assets, just code** — terrain, sky, aurora, cockpit instruments and
  the entire soundscape are generated procedurally at runtime.
- **WebAudio synthesis** — engine, wind and ring chimes are synthesised, so
  there are no audio files to load.
- **Glass cockpit** — attitude ball, radar, and heading/speed/altitude tapes
  are drawn from the same flight state that drives the physics.

## Contributing

Bug reports, feature ideas and pull requests are welcome — see
[CONTRIBUTING.md](CONTRIBUTING.md). Release history lives in
[CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
