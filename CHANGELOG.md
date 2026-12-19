# Changelog

All notable changes to AegisNC. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
