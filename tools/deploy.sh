#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Packs the app (tools/package.sh), copies it to a Nextcloud over SSH and enables it.
# Usage: tools/deploy.sh <ssh-host> [nextcloud-dir] [occ-prefix]
#   tools/deploy.sh me@cloud.example.org www/nextcloud
# AEGISNC_SSH overrides the ssh command (e.g. "ssh -p 2222 -i key"). With occ-prefix "sudo -u www-data"
# the files are copied as the SSH user to a temporary folder and moved into place with that prefix.
set -euo pipefail

HOST=${1:-${AEGISNC_DEPLOY_HOST:-}}
if [ -z "$HOST" ]; then
	echo "Usage: $0 <ssh-host> [nextcloud-dir] [occ-prefix]" >&2
	exit 1
fi
NC_DIR=${2:-www/nextcloud}
PREFIX=${3:-}
SSH=${AEGISNC_SSH:-ssh}
APP_ID=aegisnc
ROOT=$(cd "$(dirname "$0")/.." && pwd)

# The version comes from git: uncommitted changes would be deployed under the version of the last commit,
# and browsers would keep the old scripts (Nextcloud's cache-buster is the version).
if [ -n "$(git -C "$ROOT" status --porcelain)" ] && [ "${ALLOW_DIRTY:-}" != 1 ]; then
	echo "Uncommitted changes: commit first (or ALLOW_DIRTY=1)." >&2
	exit 1
fi
# The packed app (version from git written into appinfo/info.xml), not the source tree.
(cd "$ROOT" && tools/package.sh >/dev/null)
SRC=$ROOT/build/aegisnc/

if [ -z "$PREFIX" ]; then
	rsync -rlt --delete --chmod=D755,F644 -e "$SSH" "$SRC" "$HOST:$NC_DIR/apps/$APP_ID/"
	$SSH "$HOST" "cd $NC_DIR && php -d memory_limit=512M occ app:enable $APP_ID && php -d memory_limit=512M occ app:list --enabled | grep ' $APP_ID:'"
else
	rsync -rlt --delete --chmod=D755,F644 -e "$SSH" "$SRC" "$HOST:/tmp/$APP_ID-deploy/"
	$SSH "$HOST" "$PREFIX rsync -rlt --delete /tmp/$APP_ID-deploy/ $NC_DIR/apps/$APP_ID/ && cd $NC_DIR && $PREFIX php occ app:enable $APP_ID && $PREFIX php occ app:list --enabled | grep ' $APP_ID:'"
fi
