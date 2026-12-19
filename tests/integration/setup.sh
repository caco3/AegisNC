#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# Runs inside the Nextcloud container (as root): enables the app and creates the test users and files.
#   alice:   the user under test; demo vault (newest) and Aegis' own test vault (older) in /Vaults/Aegis
#            and a JSON file that is no vault (/Vaults/notes.json)
#   mallory: shares /Planted with alice, holding an unencrypted vault
set -eu
occ() { su -s /bin/sh www-data -c "php /var/www/html/occ $*"; }
data=$(occ config:system:get datadirectory)

occ app:disable firstrunwizard >/dev/null 2>&1 || true
occ app:enable aegisnc
for u in alice mallory; do
	su -s /bin/sh www-data -c "OC_PASS=Test-$u-2026 php /var/www/html/occ user:add --password-from-env $u" >/dev/null
	occ user:setting $u core lang en_GB
	occ user:setting $u core locale en_GB
done

mkdir -p "$data/alice/files/Vaults/Aegis" "$data/mallory/files/Planted"
cp /fixtures/aegis-backup-20261218-120000.json "$data/alice/files/Vaults/Aegis/"
cp /fixtures/aegis_encrypted.json "$data/alice/files/Vaults/Aegis/aegis-backup-20250101-090000.json"
echo '{"notes": []}' > "$data/alice/files/Vaults/notes.json"
cp /fixtures/aegis_plain.json "$data/mallory/files/Planted/aegis-export-plain-99991231-235959.json"
chown -R www-data:www-data "$data/alice" "$data/mallory"
occ files:scan alice >/dev/null
occ files:scan mallory >/dev/null
su -s /bin/sh www-data -c "php /var/www/html/occ app:list --enabled" | grep ' aegisnc:'
