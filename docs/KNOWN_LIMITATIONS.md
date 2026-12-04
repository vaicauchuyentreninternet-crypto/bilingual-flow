# Known limitations and non-goals

## Translation engine

- The current release relies on Chrome's built-in `Translator` API. Chrome 138+ is a baseline, **not a guarantee** that language models can be created.
- `downloadable` is an availability hint; `Translator.create()` can still fail with `Unable to create translator for the given source and target language`.
- No Bergamot or other WASM model is bundled. There is no alternative local engine if Chrome's model fails. The small UI-label dictionary is not a general translation engine.
- Translation quality is not guaranteed for legal, medical, financial or safety-critical information.

## Website handling

- Only content rendered to accessible DOM can be analyzed. Closed Shadow DOM, canvas content, CSS pseudo-elements, images and video text are out of scope.
- Infinite scrolling, virtualized chat lists and framework-controlled editor state can invalidate an earlier DOM node.
- Script-generated content is observed *after* rendering, but some attributes, hidden nodes and inaccessible frames remain unsupported.
- Translating a visual label may not translate everything a screen reader sees; accessibility QA is incomplete.
- Site-specific flows on Twitch, Discord, Telegram, Facebook, Instagram, ChatGPT and Gemini have **not** been formally verified live across releases. Please submit sanitized fixtures with bug reports.

## Auto-send

- Triggering the site's own send action varies across native form submit, DOM events and custom editors; simulated keyboard events may be rejected.
- Enter-to-send is **off by default** and should be tested against each target site before enabling.

## Privacy and security

- The extension runs on HTTP(S) by default, including eligible iframes. It can read visible private chat text. It does not deliberately persist transcript history, but its broad read access requires user trust.
- Sensitive-field detection is heuristic and cannot eliminate all privacy risks. Disable translation on sensitive websites.
- No security audit has been performed.

## Validation status

| Test category | Current status |
| --- | --- |
| Node.js source/manifest checks | Automated |
| OfflineTranslator unit tests | Automated with mock model |
| Chromium DOM regression tests | Automated with mock model |
| Real Chrome Translator model on supported desktop | **Manual / not covered by CI** |
| Automated live-site tests on third-party services | **Not covered** |
| Accessibility and performance profiling | Incomplete |

The project's public README intentionally does not claim to be production-ready or universally reliable.
