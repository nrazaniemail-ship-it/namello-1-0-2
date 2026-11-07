# Namello 1.0.1 — Settings redesign notes

Changes applied to the supplied source:
- Fresh installs now default to English (`en`, LTR); a previously saved language choice remains respected.
- Replaced the expandable language card with compact `En` / `Fa` controls beside the Settings heading.
- Added a clickable Contact support email (`mailto:namellotradingjournal@gmail.com`).
- Added a bilingual, expandable Privacy Policy tailored to Namello's journal, local storage, optional backup/sync, third-party integrations, and trading-risk disclaimer.
- Replaced the editable About screen with static capability information and placed the About section at the end of Settings.
- Removed About from the navigation lists; a legacy route points users to Settings.
- Rebuilt `dist/` from the modified `index.html`.

Validation performed:
- `node --check` passed for the inline application script.
- `npm run build` equivalent (`node scripts/build-web.mjs`) passed.
- `npm test` passed: 120 tests, 0 failures.

Note: the privacy text is a product-oriented draft, not legal advice. Please have it reviewed for the jurisdictions in which Namello is distributed before treating it as a legally complete policy.
