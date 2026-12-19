# AegisNC

Shows the live one-time codes of your [Aegis Authenticator](https://github.com/beemdevelopment/Aegis) vault in Nextcloud.

**This is an unofficial companion app.** It is not affiliated with, endorsed by, or supported by
Beem Development, who wrote Aegis, nor by Nextcloud GmbH. Do not report problems with it to them:
use the [issues of this repository](https://github.com/caco3/AegisNC/issues). The vault format and
its cryptography are their work; this project contains no Aegis code, reads the vault as Aegis
documents it in [docs/vault.md](https://github.com/beemdevelopment/Aegis/blob/master/docs/vault.md),
and shows the codes in a new user interface inside Nextcloud.

Aegis keeps its vault inside the phone, where no other app can read it, but it can write an
encrypted backup after every change. Let Aegis save those backups into a folder that syncs to
Nextcloud, and AegisNC shows the codes of the newest backup in your browser.

![Codes](docs/screenshots/codes.png)

## How it works

- You choose the vault file (`aegis-backup-*.json` or `aegis-export-*.json`) in the file picker; the
  choice is kept. Aegis saves every backup under a new name, so AegisNC uses the newest Aegis backup
  next to the chosen file (switch this off to stay with exactly that file). It checks for newer backups
  every 30 seconds and while the vault is open loads them without asking for the password again.
- **Share codes with your team:** the vault file can be in a folder someone shares with you. One phone
  with Aegis backs up into a shared folder, and everyone with the share sees the live codes in their
  own Nextcloud, unlocked with the vault's password. Share it read-only, and keep in mind that
  everybody with the share and the password can use those accounts.
- The vault is **decrypted in your browser** (scrypt + AES-256-GCM, as in Aegis). The server only hands
  over the encrypted file. The password, the keys and the secrets never leave the browser tab and
  are never stored; they are dropped when you lock, after a few idle minutes (configurable) or when you close the tab.
- TOTP, HOTP, Steam and mOTP codes, groups, favourites, icons, notes and search; the order of the
  Aegis app or A–Z, cards or a compact list. Click a card (or press Enter in the search field) to copy
  the code; the clipboard is emptied again after 30 seconds (can be turned off). Optionally, codes
  stay hidden until clicked.
- Read-only: add and edit entries in the Aegis app. HOTP codes are shown for the counter in the
  backup; using one in Aegis advances the counter.

| Unlock | Phone |
|---|---|
| ![Unlock](docs/screenshots/unlock.png) | ![Phone](docs/screenshots/phone.png) |

## Set up Aegis

In Aegis: *Settings → Backups → Automatically back up the vault*, and choose a folder that your
Nextcloud syncs (in Android's folder picker you can pick the Nextcloud app directly). If you set a
separate backup password, unlock AegisNC with that one.

Unencrypted exports work too, but anyone with access to your files can then read your secrets.

## Security

[SECURITY.md](SECURITY.md) covers how the vault is decrypted, what locking does, and what this
does not protect against (in short: the server never sees your secrets, but you have to trust the
code your Nextcloud delivers to the browser).

## Install

Nextcloud 33–35. Download `aegisnc-<version>.tar.gz` from the releases, unpack it into
`apps/` (or `custom_apps/`) and enable *AegisNC* under *Apps*, or `php occ app:enable aegisnc`.

### Updating

Replace the app's folder with the new version, then run the upgrade on the command line:

```sh
php occ upgrade        # in a container: ./occ upgrade, from the Nextcloud folder
```

Until then Nextcloud shows "Update required" and blocks the web interface. This is normal after any app update, since the
version in `appinfo/info.xml` differs from the installed one. If the browser upgrade is turned off in `config.php`
(message "Please use the command line updater"), `occ upgrade` is the only way. If it stays in maintenance mode afterwards:
`php occ maintenance:mode --off`.

## Todo

- [ ] Release on the Nextcloud App Store (certificate request, then the manual "App Store" workflow: [docs/APPSTORE.md](docs/APPSTORE.md)); then link it from [Install](#install) and the top of this README

## Development

This app is developed with AI assistance (Claude), reviewed and tested by the author.

```sh
npm ci && npm run build      # frontend -> js/
npm test                     # Vitest: decryption, OTP algorithms (tests/js)
composer install && vendor/bin/phpunit   # PHP unit tests (tests/Unit)
npm run lint                 # ESLint with Nextcloud's rules (npm run lint:fix)
composer cs:check && composer psalm   # PHP coding standard (composer cs:fix) and static analysis
tools/package.sh             # archive build/aegisnc-<version>.tar.gz, version from git tags (tools/version.sh)
tools/deploy.sh <ssh-host> [nextcloud-dir] [occ-prefix]
tests/integration/run.sh     # end to end in Docker: Nextcloud 35, API/security checks, browser test
NC_URL=… NC_USER=… NC_PASS=… node tests/ui/smoke.mjs   # browser test only, against your own test Nextcloud
```

Releases and the Nextcloud App Store: [docs/APPSTORE.md](docs/APPSTORE.md).

`tools/make-demo-vault.py <dir>` writes a vault with invented entries (password `Demo-Aegis-1`),
encrypted by a Python implementation that is independent of the app's JavaScript.

## Licence

AGPL-3.0-or-later, see [LICENSE](LICENSE). "Aegis" names the app this one reads the backups of.
The test vaults in `tests/fixtures/aegis_*.json` come from the Aegis repository (GPL-3.0, copyright
Beem Development); see [tests/fixtures/README.md](tests/fixtures/README.md).
