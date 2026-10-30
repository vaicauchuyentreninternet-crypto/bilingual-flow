# Privacy & data processing

## Data the extension can access

Bilingual Flow injects content scripts into HTTP(S) pages, including eligible
iframes. When enabled, it can inspect rendered text, input values in supported
text editors, selected text, and DOM attributes needed for translation.
The project currently **enables translation by default** on ordinary HTTP(S)
websites. This is a broad permission model and a deliberate review item.

Sensitive inputs such as password/OTP/payment-like fields have exclusions, but
DOM heuristics cannot guarantee that every sensitive field or private text is
identified correctly. Disable the extension on websites containing information
you do not want a browser extension to process.

## Where text goes

- Translation requests are routed via Chrome extension messaging to an
  extension-origin offscreen document, or to a page-local Chrome Translator
  instance as fallback.
- The extension source contains **no custom analytics endpoint, translation
  cloud API, account system, or external upload destination**.
- Chrome's built-in Translator API may require a **one-time download of language
  packs** managed by Chrome. Those downloads are not performed by this repo's
  JavaScript code. Translation availability depends on the browser.
- This repo does **not** bundle a separate local WASM/AI translation model.

## Stored data

The extension stores per-site toggle settings and display preferences in
`chrome.storage.local`. Its in-memory translation engine caches recent requests
for performance. The project does not deliberately persist conversation
histories, though translated text remains in the website DOM while visible.

## External sources

The websites themselves can of course make their own network requests; the
extension does not control the website's privacy practices.

## For contributors

Never commit session logs, screenshots with usernames/messages, passwords, or
browser profiles. Use synthetic text in test fixtures.
