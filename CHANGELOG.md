# Changelog

All notable changes to AegisNC. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## 0.2.1 – 2026-12-22

### Changed
- One countdown wheel next to the search box for the rotation time most codes share (normally 30 seconds), like in the Aegis app, instead of a wheel on every entry. Entries with another period (e.g. 60 s) keep their own wheel, with the period as tooltip.
- The settings window shows the real version (it showed "AegisNC 0.0.0", the placeholder of the repository): the build takes it from git.
- The apps menu shows the full name AegisNC instead of "Aegis".
- The hint in the settings window matches the current behaviour: you choose a backup file, newer backups in the same folder are used automatically.
- README: how to update the app (`occ upgrade`, "Update required" in the browser).

## 0.2.0 – 2026-12-19

### Changed
- You choose the vault **file** in the file picker instead of a folder; the choice is kept. "Search my
  files" is gone: AegisNC never picks a vault by itself. A new switch (on by default) uses newer Aegis
  backups next to the chosen file. Existing settings keep working (newest backup in the old folder).
- Style checks in CI: ESLint, php-cs-fixer and Psalm with Nextcloud's rules.

### Added
- The clipboard is emptied 30 seconds after copying a code (setting, on by default). Browsers only allow
  this while the AegisNC tab is active; otherwise it happens as soon as you come back.
- Sort A–Z (favourites stay first) and a compact one-line list; both are remembered per user.
- Team vaults: the vault file may be in a folder someone shares with you.
- End-to-end tests in Docker (Nextcloud 35): API and security checks plus the browser test, also in GitHub CI.

## 0.1.3 – 2026-12-19

### Added
- Uninstalling the app deletes its per-user settings (App Store requirement). Vault files are never touched.
- docs/APPSTORE.md: how to publish on the Nextcloud App Store.

## 0.1.2 – 2026-12-19

### Fixed

- English users whose browser prefers German no longer get the German texts (Nextcloud fell back to the
  browser language because the app had no British English file).

## 0.1.1 – 2026-12-19

### Security
Hardening after an audit:

- Only the user's own files count as vaults: files in folders shared by others are ignored, so a
  planted backup cannot replace your codes. Time stamps far in the future are not believed.
- Planted files with expensive key-derivation parameters are rejected instead of freezing the tab
  (N ≤ 2^20, r ≤ 16, p ≤ 4, ≤ 256 MiB, ≤ 4 password slots); nonce and tag lengths are checked.
- An unencrypted backup never replaces an open encrypted vault without unlocking again.
- Leaving the page locks the vault (also against the back button / back-forward cache).
- Locking also clears a typed password; a typed but unused password is cleared after the idle time.
- Decryptions that finish after a lock are discarded.
- The password manager is no longer invited to store the vault password.
- Notes are not shown in the tooltip while codes are hidden.
- The vault file is passed to the browser byte for byte; clear message on non-https pages.

## 0.1.0 – 2026-12-19

### Added

- First version: shows the codes of the newest Aegis backup or export in a chosen folder (or found by
  searching your files), decrypted in the browser.
- TOTP, HOTP, Steam and mOTP; groups, favourites, icons, notes, search, click to copy.
- Follows new backups while unlocked; locks after idle minutes; optional hidden codes.
- German translation (informal and formal).
