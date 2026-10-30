# Security policy

## Scope

This is a **developer-preview** browser extension. It runs content scripts on
HTTP(S) pages and can read rendered text to translate it locally. Do not deploy
it in security-critical environments without a code review and site-specific
permission policy.

## Reporting vulnerabilities

Please **do not put private data, access tokens, credentials, or detailed exploit
steps in public GitHub issues**. If the repository has private vulnerability
reporting enabled, use **Security → Report a vulnerability**. Otherwise, contact
the repository owner privately before publishing sensitive details.

Do not assume a security team or SLA exists. Maintainers should enable private
vulnerability reporting before making this repository public.

## Reporting checklist

- Impact, affected version/commit, platform and reproduction steps.
- Minimal, sanitized proof of concept; no real conversation logs or credentials.
- Suggested mitigation if available.

## User precautions

- Only install from a source you trust and have reviewed.
- Disable translation on banking, medical, account-recovery, and other sensitive
  websites if processing any visible text is undesirable.
- Do not share Chrome internal debug logs without redacting personal information.
- Auto-send is disabled by default; translation quality is not guaranteed.
