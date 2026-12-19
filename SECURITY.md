# Security

## Design

- The server never decrypts anything. `GET /api/vault` returns the encrypted vault file as it is
  stored in the user's files (`Cache-Control: no-store`); everything else is file names and settings.
- The browser derives the key with scrypt (the vault's own N, r, p), unwraps the master key with
  AES-256-GCM and imports it as a non-extractable WebCrypto key. Password bytes, derived key and
  raw master key are zeroed after use.
- Decrypted entries live only in the page's memory. Locking (button, idle timeout, leaving the
  page) drops the key, the entries and the decoded secrets. Nothing is written to localStorage,
  IndexedDB or cookies.
- Settings stored per user: folder path, idle minutes, "hide codes" switch.

## Limits

- Anyone who can run JavaScript in your Nextcloud session (a malicious app or admin, XSS in
  another app) could read codes while the vault is unlocked. Lock it when you leave.
- With unencrypted exports the secrets are readable by anyone with access to the files.

## Reporting

Please report vulnerabilities privately via GitHub's *Report a vulnerability* (Security tab) of
https://github.com/caco3/AegisNC.
