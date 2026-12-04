# Contributing to Bilingual Flow

Thank you for considering a contribution. This project is an **early developer
preview**; targeted, reproducible fixes are more valuable than broad rewrites.

## Local environment

- Node.js 20+ for checks and unit tests (no `npm install` required).
- Python 3.10+ and Playwright only for optional browser integration tests.
- Chrome 138+ for manual testing of the actual on-device Translator API.

```bash
npm run check
npm test
python -m pip install -r requirements-dev.txt
npm run lint
npm run format:check
python -m playwright install chromium
npm run test:browser
npm run package
```

## Pull requests

1. Open an issue or describe the specific bug/website before a large change.
2. Work on a feature branch and keep the change narrowly scoped.
3. Add a test: use Node unit tests for pure logic and Chromium fixture tests for
   DOM mutation and input/Enter flows.
4. Run checks and explain which tests are **mocked** versus **verified with a real
   Chrome model**.
5. Do not include real conversation content, passwords, or personal screenshots.
6. Explain browser versions, affected DOM selectors, and any accessibility impact.

## Code conventions

- JavaScript, HTML and CSS without a bundler.
- Keep privileged operations in the background/offscreen context. Never add a
  remote translation endpoint without an explicit privacy review.
- Prefer DOM-safe operations (`textContent`) and avoid modifying website event
  handlers or injecting translated HTML.
- New adapters for Twitch/Discord/Telegram should fail safely when selectors
  change. Site-specific selectors are not guaranteed APIs.
- Respect reduced-motion settings and keyboard navigation.

## Scope of review

Current architecture includes a large `content.js` file. A future modularization
is welcome, but functionality and test evidence matter more than a cosmetic
refactor of hundreds of lines.

See [Reviewer guide](docs/REVIEW_GUIDE.md), [Architecture](docs/ARCHITECTURE.md), [Test matrix](docs/TEST_MATRIX.md),
and [Known limitations](docs/KNOWN_LIMITATIONS.md).
