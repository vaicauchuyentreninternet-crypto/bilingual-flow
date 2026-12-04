# Test matrix and reproducibility

Tests are split by what they actually validate. An ordinary passing unit/fixture test does **not** validate the Chrome-built-in language-pack binary.

| Test | Runner | Checks | Translation is real? |
| --- | --- | --- | --- |
| `npm run check` | Node 20+ | JS syntax, Manifest V3 constraints, runtime asset completeness, prohibited remote-code refs | No |
| `npm test` | Node 20+ | Translation queue, cache, replacement, manifest checks | No — mock `Translator` |
| `tests/context_page_smoke.py` | Chromium + Playwright | Contextual `Save`, live DOM, attributes, open shadow root, restore, Vietnamese guard | No — mock engine |
| `tests/live_compose_regression.py` | Chromium + Playwright | Input, Enter-send, Shift+Enter behavior | No — mock engine |
| `tests/high_mutation_regression.py` | Chromium + Playwright | Continuous JS mutation does not indefinitely delay scanning | No — mock engine |
| Manual Chrome model check | Chrome extension setup page | `Translator.create()`, real bidirectional translation | **Yes — manual** |
| Manual website checks | Real website with permission | React/Vue rerender, Twitch chat, Facebook/IG, Google, Telegram/Discord | **Yes — manual** |

## Commands

```bash
npm run check
npm test
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run test:browser
```

Set `BF_CHROMIUM_PATH` to use a locally installed executable; otherwise the tests use system Chromium or Playwright's downloaded binary. CI runs in GitHub Actions with a pinned Playwright dependency.

## Manual verification checklist (real Chrome)

- [ ] Chrome version/OS documented (screenshot of `chrome://version` with sensitive paths hidden).
- [ ] EN → VI and VI → EN create + translate successfully in setup screen.
- [ ] Reload Google Search, try buttons and one paragraph, restore original text.
- [ ] Facebook/Instagram: read new messages, compose in Vietnamese, verify English preview.
- [ ] Twitch: landing page labels, open a real stream, new chat messages and emotes.
- [ ] ChatGPT/Gemini: stream a response and watch annotation updates.
- [ ] Telegram/Discord: chat lists, new messages, text editor and Enter behavior.
- [ ] Toggle off on a sensitive site and confirm translation stops.
- [ ] Record memory/CPU impact on an 8 GB RAM computer during heavy chat load.

If a manual check was not run, report **not tested**, not passed.
