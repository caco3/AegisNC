# Security

## Design

- The server never decrypts anything. `GET /api/vault` returns the encrypted vault file as it is
  stored in the user's files (`Cache-Control: no-store`); everything else is file names and settings.
- AegisNC never searches: it uses only the vault file the user chose in the file picker, or, with
  "Use newer Aegis backups" on, a newer Aegis backup in the same folder. That file may be in a
  folder someone shares with the user (a team vault). Anyone who can write to that folder can put a
  newer backup there or change the file, so share vault folders read-only, or turn the switch off.
  File time stamps more than a day in the future are not believed.
- A planted vault cannot reveal anything: the password is only used in the browser, and a vault
  that does not belong to it simply fails to open.
- The browser derives the key with scrypt (the vault's own N, r, p, within limits that keep a planted
  file from freezing the tab), unwraps the master key with AES-256-GCM and imports it as a
  non-extractable WebCrypto key. Password byte buffers, derived key and raw master key are zeroed
  after use; JavaScript strings (the typed password, the secrets of the entries) cannot be wiped and
  stay in memory until garbage-collected.
- Decrypted entries live only in the page's memory. Locking (button, idle timeout, leaving the
  page, back-forward cache) drops the key, the entries, the decoded secrets and a typed password.
  Nothing is written to localStorage, IndexedDB or cookies; the vault password field asks browsers not to save it.
- An unencrypted file never replaces an open encrypted vault without unlocking again.
- Settings stored per user: path of the chosen vault file, "use newer backups", idle minutes,
  "hide codes", clipboard clearing, sort order, compact list.

## What this protects against, and what not

AegisNC keeps your secrets away from the server's **storage**: the server holds and sends only the
encrypted file, and your password, the keys and the codes never travel to it. Someone who reads the
server's files, database, backups or logs gets nothing readable.

It cannot protect you from the server's **code**. The page that decrypts your vault is a Nextcloud
page, and all of its JavaScript is delivered by your Nextcloud server: AegisNC itself, Nextcloud core
and the scripts of other installed apps, all running in the same page. If any of that code is
malicious, it can read the codes on the screen or the password while you type it, and send them
away. Code like that can come from:

- whoever controls the server: its admin, the hosting provider, or an attacker who broke in;
- a malicious or compromised Nextcloud app;
- a cross-site scripting (XSS) bug in another app that lets someone inject a script.

This is true for every encryption tool that runs in a web page (for example the web versions of
password managers). The Aegis app on your phone does not have this weakness, because its code is not
downloaded from a server each time.

What helps: use a Nextcloud whose admin you trust (ideally yourself), keep Nextcloud and its apps
up to date, install only apps you trust, keep the idle lock short, and lock the vault when you are done.

## Other limits

- With unencrypted exports the secrets are readable by anyone with access to the files.
- Copied codes stay in the clipboard (and the clipboard history of the operating system); they expire
  after their period. Setting the idle lock to 0 turns the idle lock off.
- Decryption needs a secure page (https:// or localhost).

## Reporting

Please report vulnerabilities privately via GitHub's *Report a vulnerability* (Security tab) of
https://github.com/caco3/AegisNC.
