# Tests

| What | Command | Covers |
|---|---|---|
| JavaScript | `npm test` | vault decryption (Aegis' official test vault, demo vault v3, wrong password, other master key, plain export), db v1–v3 normalisation, icon types, Aegis issue #95 password bytes, HOTP (RFC 4226), TOTP SHA1/256/512 (RFC 6238), Steam, mOTP (Aegis' vectors) |
| PHP | `vendor/bin/phpunit` | vault file names, newest-file choice, path normalisation, idle-time limits |
| Browser | `NC_URL=… NC_USER=… NC_PASS=… node tests/ui/smoke.mjs` | set-up screen, "Search my files", wrong/right password, codes equal to `src/otp.js`, favourites first, unsupported types, groups, search, copy, new backup while unlocked, lock, hidden codes, back button after leaving the page, phone layout, no browser errors; writes the README screenshots |

The browser test needs a Nextcloud with the app enabled and the demo vault
(`tests/fixtures/aegis-backup-20261218-120000.json`) somewhere in the user's files. It changes that
user's AegisNC settings and uploads one more backup file (`aegis-backup-20261219-080000.json`) next to it.

Security check by hand (not automated, needs a second user): let another user share a folder with
an unencrypted `aegis-export-plain-99991231-235959.json` with the test user. "Search my files" and
`GET /api/status` must keep using the test user's own backup, and choosing the shared folder must
report that no backup is there.
