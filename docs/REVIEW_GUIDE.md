# Reviewer guide

This document helps external developers evaluate the project without inflated claims.

## First 10 minutes

```bash
npm run check
npm test
```

Expected: passing manifest/source checks and deterministic translator-queue unit tests (using a mocked Chrome translator).

Optional DOM integration checks:

```bash
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run test:browser
```

Expected: context-sensitive UI translations, dynamic DOM updates, open shadow roots, Enter/Shift+Enter behaviors and restore. The translation output in these tests comes from a **fake engine**; it is intentionally deterministic.

## Files to inspect first

| Entry | Role | Review concern |
| --- | --- | --- |
| `manifest.json` | MV3 permissions and injection | Broad HTTP(S) match scope; review least privilege |
| `background.js` | Message routing, request validation | Validate origin/length, offscreen lifecycle |
| `translator.js` | Queue, cache, model interface | Abort and stale-result handling |
| `content.js` | Page reading, DOM observers, input integration | Large monolithic module; DOM mutation performance |
| `popup.js`, `setup.js` | Site settings and model diagnostics | Accessibility, safe defaults, privacy language |
| `docs/TEST_MATRIX.md` | Evidence boundary | Distinguish mock tests from live browser verification |

## Suggested contributions

1. Refactor `content.js` behind stable interfaces while retaining fixture coverage.
2. Add a test harness with **real** Chrome Translator models, using browser versions and OS variants that can be reproduced.
3. Improve language identification for short UI text without translating existing Vietnamese.
4. Narrow host permissions and add explicit consent for sensitive sites.
5. Expand accessible rendering: aria semantics, keyboard flows, reduced-motion compliance, screen readers.
6. Add sanitized fixtures for Twitch, Telegram Web and Discord without violating user privacy or site terms.

## Non-goals for this release

- Universal guarantee for every website.
- Real-time audio/video subtitle translation.
- Bundled offline WASM/Bergamot model.
- Real Chrome language-pack download in CI.

When reviewing bugs, please cite one of: **source/manifest**, **mocked DOM integration**, **real Chrome model**, or **real third-party website**. Avoid conflating those evidence levels.
