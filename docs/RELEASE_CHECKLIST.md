# Release checklist

## Before the first public repository

- [ ] Confirm right to publish all source, icons, names and assets (MIT License is present).
- [ ] Confirm there are no secrets, session cookies, API keys, real messages or private screenshots in any file.
- [ ] Read SECURITY.md, PRIVACY.md and KNOWN_LIMITATIONS.md.
- [ ] Run `npm run check && npm test`.
- [ ] Run Chromium fixture tests if Playwright is installed.
- [ ] Verify setup flow and EN→VI / VI→EN using a **real** Chrome model on an actual machine.
- [ ] Test sensitive-site toggles; auto-send should remain off by default.
- [ ] Run `npm run package` and check the ZIP contains runtime files only.

## Repository setup

- [ ] README renders correctly on GitHub and links resolve.
- [ ] GitHub Actions is enabled and reports first successful runs.
- [ ] Enable private vulnerability reporting if public.
- [ ] Add the label `bug` for issue templates if GitHub has not created it automatically.
- [ ] Add project description and topics.
- [ ] Do not add a CI pass badge before a real successful run.

## Release status language

- Use **Developer Preview** until real browser/model and website verification is documented.
- Include tested Chrome versions/OS and known failures in release notes.
- Only call a feature `supported` after it has reproducible integration evidence.
