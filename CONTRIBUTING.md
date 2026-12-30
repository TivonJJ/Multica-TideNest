# Contributing to TideNest

Run `npm ci` and `npm run demo` with Node.js 20.12+ and a WebGL 2 browser. Open [the local villa](http://127.0.0.1:3050/). The demo uses fictional agents and bundled speech. No live workspace or cloud credentials are needed.

- Run `npm test` before submitting a change. Use simulated snapshots for regressions and screenshots. Unit tests use the built-in Node.js test runner.
- For a UI smoke test, install Playwright and its Chromium browser, start the demo, then run `node scripts/check-home.cjs`. If Playwright is installed globally, set `NODE_PATH` to the output of `npm root -g`. Set `PORT` to match a non-default server port.
- For the full browser suite, run `npm run test:web` with Playwright and Chromium available as above. It starts a separate demo on a temporary loopback port, runs the headless checks one at a time and closes the server. Set `SHOTS` to a temporary directory to save screenshots. The render table measures submitted work for one still frame in each configuration. Use GPU profiling for frame times.
- The frontend uses ES modules, Three.js and three-vrm served locally from npm. Check both character styles when changing motion, seating or interactions.
- Keep game events local. The normal workspace connection is read-only. Use fixtures to test the separately enabled sandbox chat and task paths.
- Keep credentials, live conversations, personal workspace exports and local recordings out of Git. Document the source and license of new assets in [third-party notices](THIRD_PARTY_NOTICES.md).
- Keep [English](README.md) and [Chinese](README.zh-CN.md) instructions in sync. Include a brief reproduction and a demo screenshot for visible changes.
