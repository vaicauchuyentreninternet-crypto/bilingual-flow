# Changelog

Changes are documented here in a human-readable form. This project is a
**developer preview**; versions are not guarantees of browser compatibility.

## [1.9.1] - 2026-10-30

### Developer experience
- Standardized the repository for GitHub review and contribution.
- Added English/Vietnamese documentation, architecture, privacy and security notes.
- Added reproducible static checks, Node.js unit tests, portable Chromium smoke tests,
  release packaging, and CI workflow.
- Fixed the stale version label in the diagnostic report.
- Aligned the extension manifest and package metadata.

### Runtime
- Retains the v1.9 translation behavior. No new claim of live-site support.

## [1.9.0] - 2026-10-30

### Translation and DOM handling
- Added context-aware labels for common interface terms.
- Grouped eligible text content for better sentence-level translation.
- Added indexing, queueing and mutation tracking for dynamic DOM content.
- Added handling of some translatable attributes and open Shadow DOM.
- Preserved original text where safe so the user can restore it.

### Known limitations
- Uses Chrome's built-in Translator API; no Bergamot or bundled WASM engine.
- Real website support and real model execution require manual verification.
