# Security

## Design

- The server never decrypts anything. `GET /api/vault` returns the encrypted vault file as it is
  stored in the user's files (`Cache-Control: no-store`); everything else is file names and settings.
- Only the user's own files are used (not files in folders others share with them), and file
  time stamps more than a day in the future are ignored, so a planted file cannot take over.
- The browser derives the key with scrypt (the vault's own N, r, p, within limits that keep a planted
  file from freezing the tab), unwraps the master key with AES-256-GCM and imports it as a
  non-extractable WebCrypto key. Password byte buffers, derived key and raw master key are zeroed
  after use; JavaScript strings (the typed password, the secrets of the entries) cannot be wiped and
  stay in memory until garbage-collected.
- Decrypted entries live only in the page's memory. Locking (button, idle timeout, leaving the
  page, back-forward cache) drops the key, the entries, the decoded secrets and a typed password.
  Nothing is written to localStorage, IndexedDB or cookies; the vault password field asks browsers not to save it.
- An unencrypted file never replaces an open encrypted vault without unlocking again.
- Settings stored per user: folder path, idle minutes, "hide codes" switch.

## Limits

- Anyone who can run JavaScript in your Nextcloud session (a malicious app or admin, XSS in
  another app) could read codes while the vault is unlocked. Lock it when you leave.
- With unencrypted exports the secrets are readable by anyone with access to the files.
- Copied codes stay in the clipboard (and the clipboard history of the operating system); they expire
  after their period. Setting the idle lock to 0 turns the idle lock off.
- Decryption needs a secure page (https:// or localhost).

## Reporting

Please report vulnerabilities privately via GitHub's *Report a vulnerability* (Security tab) of
https://github.com/caco3/AegisNC.
