# Tests

| What | Command | Covers |
|---|---|---|
| JavaScript | `npm test` | vault decryption (Aegis' official test vault, demo vault v3, wrong password, other master key, plain export), db v1–v3 normalisation, icon types, Aegis issue #95 password bytes, HOTP (RFC 4226), TOTP SHA1/256/512 (RFC 6238), Steam, mOTP (Aegis' vectors), clipboard clearing, shared rotation time for the countdown wheel |
| PHP | `vendor/bin/phpunit` | vault file names, newest-file order, chosen file with and without following newer backups, path normalisation, setting limits |
| End to end | `tests/integration/run.sh` | everything below, in Docker (Nextcloud 35 with the packed app); also runs in GitHub CI |
| API and security | `tests/integration/api.mjs` (started by `run.sh`) | login required, nothing chosen = no vault, no search endpoint, chosen file kept, newer backup followed or not, a vault in a folder another user shares can be chosen, no-vault JSON / folders / missing files / `..` paths refused without changing the choice, vault bytes unchanged and not cacheable, setting limits and defaults, settings per user |
| Browser | `NC_URL=… NC_USER=… NC_PASS=… node tests/ui/smoke.mjs` | CSRF token required, set-up screen, choosing the file in the file picker, wrong/right password, codes equal to `src/otp.js`, one shared countdown wheel and own wheels only for other periods, favourites first, unsupported types, groups, search, copy, clipboard cleared after 30 s, new backup while unlocked, A–Z sorting and compact list (remembered), lock, hidden codes, back button after leaving the page, settings dialog, phone layout, no browser errors |

## End to end

`tests/integration/run.sh` packs the app, starts `nextcloud:35-apache` (SQLite) on
http://localhost:8091 and runs `setup.sh` in it: users `alice` and `mallory`, the demo vaults in
alice's `/Vaults/Aegis`, an unencrypted vault in mallory's `/Planted`. `api.mjs` shares `/Planted` with
alice, then both test scripts run. Results, screenshots and (on failure) the logs land in
`tests/integration/results/`.

- Needs Docker, Node and Chrome or Chromium (`CHROME=/path/to/chrome`, default `/usr/bin/google-chrome`).
- `KEEP=1` leaves the container running (log in as `alice` / `Test-alice-2026`);
  `SKIP_PACKAGE=1` reuses `build/aegisnc`; `AEGISNC_IT_PORT` changes the port.

## Browser test against another Nextcloud

The browser test needs the app enabled and the demo vault
(`tests/fixtures/aegis-backup-20261218-120000.json`) somewhere in the user's files. It changes that
user's AegisNC settings and uploads one more backup file (`aegis-backup-20261219-080000.json`) next to
it. Without `SHOTS` it writes the README screenshots to `docs/screenshots`.
