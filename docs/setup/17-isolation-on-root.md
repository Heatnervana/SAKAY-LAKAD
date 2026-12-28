# 17 — Isolation headers on every address

Done on December 21, 2026 under D42: local files only, no commit or push. It fixes an item that [stage 12](12-windows-browser-walks.md) saw: the web preview sent the cross-origin isolation headers on deeper addresses but not on `/`.

## 1. Cause

[Stage 05](05-offline-traveler-demo.md) added `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin` for SQLite on the web. They were set in `metro.config.js` through `server.enhanceMiddleware`, which wraps only Metro’s own handler.

Expo CLI 58 puts its manifest handler first in the dev server’s chain. That handler serves the page at `/` and ends the response, so Metro’s handler, and the headers, never ran. Deeper addresses fall through Metro’s handler to Expo’s fallback page and kept the headers. Expo offers no setting for dev-server headers with single-page web output.

The app was not broken by this. expo-sqlite needs `SharedArrayBuffer`, and so isolation, only for its synchronous calls, and the app uses only the async ones.

## 2. Change

`metro.config.js` now adds the two headers as each response of the dev server starts. It wraps `http.ServerResponse.prototype.writeHead` once, when the dev server calls `enhanceMiddleware`, and leaves alone a header a handler has already set. Exports and other tools that read the config do not install it. Node calls `writeHead` for every response, so `/`, pages, bundles and assets are covered alike.

## 3. Tests

New `tests/dev-server-headers.test.ts` loads the real config. In a Node test server, a handler answers `/` before Metro’s handler, as Expo’s does. Other addresses go through the config’s `enhanceMiddleware`. The test reads the headers of `/`, `/routes/demo-falls-commute` and `/index.bundle` with Node’s `http.get`, because the React Native test setup replaces `fetch`.

Before the change, only `/` failed, as in the stage 12 walk.

## 4. Verification

| Check | Result |
| --- | --- |
| `npm test` | 135 tests in 23 suites passed. |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| `curl -D -` on the preview | `/`, `/routes/demo-falls-commute` and `/saved` each sent both headers. |
| Browser pane | A page loaded at `/` reported `crossOriginIsolated` true. From it, Demo Falls directions were saved and then removed in Saved. The console showed only the dev-socket errors seen in earlier walks. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. `git status` matched the state before the check.

## 5. Still open

- The wrap depends on Node calling `writeHead` for every response, as it does today. A test now catches a change.
- This covers the local preview only. A hosted web build would need the same headers from its host; deployment is deferred (D35).
- The icon contrast item in stage 12 section 5 is unchanged.

## 6. How to rerun

In PowerShell run `npm.cmd test`. With the preview running, check `/` in Git Bash with `curl -s -D - -o /dev/null http://127.0.0.1:8081/`.
