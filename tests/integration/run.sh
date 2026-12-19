#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# End-to-end tests: packs the app, starts Nextcloud 35 in Docker with it, creates the test users
# and files (setup.sh), then runs the API/security checks (api.mjs) and the browser test
# (../ui/smoke.mjs, needs Chrome or Chromium; CHROME=/path overrides /usr/bin/google-chrome).
# KEEP=1 leaves the container running (http://localhost:8091, alice / Test-alice-2026);
# SKIP_PACKAGE=1 uses the existing build/aegisnc.
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
COMPOSE=(docker compose -f "$HERE/docker-compose.yml")
export AEGISNC_IT_PORT=${AEGISNC_IT_PORT:-8091}
RESULTS=$HERE/results
rm -rf "$RESULTS" && mkdir -p "$RESULTS"

if [ "${SKIP_PACKAGE:-0}" != 1 ]; then
	(cd "$ROOT" && tools/package.sh) || exit 1
fi
"${COMPOSE[@]}" down -v --remove-orphans >/dev/null 2>&1
"${COMPOSE[@]}" up -d --wait || { "${COMPOSE[@]}" logs --tail 100; exit 1; }
"${COMPOSE[@]}" exec -T nextcloud sh /setup.sh || { "${COMPOSE[@]}" logs --tail 100; exit 1; }

STATUS=0
echo "## API and security" | tee "$RESULTS/results.md"
node "$HERE/api.mjs" 2>&1 | tee -a "$RESULTS/results.md"
[ "${PIPESTATUS[0]}" -eq 0 ] || STATUS=1
echo "## Browser" | tee -a "$RESULTS/results.md"
NC_URL=http://localhost:$AEGISNC_IT_PORT NC_USER=alice NC_PASS=Test-alice-2026 SHOTS="$RESULTS/screenshots" \
	node "$ROOT/tests/ui/smoke.mjs" 2>&1 | tee -a "$RESULTS/results.md"
[ "${PIPESTATUS[0]}" -eq 0 ] || STATUS=1

if [ $STATUS -ne 0 ]; then
	"${COMPOSE[@]}" logs --no-color > "$RESULTS/containers.log" 2>&1
	"${COMPOSE[@]}" exec -T -u www-data nextcloud sh -c 'cat data/nextcloud.log 2>/dev/null' > "$RESULTS/nextcloud.log" 2>&1
fi
if [ "${KEEP:-0}" != 1 ]; then
	"${COMPOSE[@]}" down -v >/dev/null 2>&1
fi
exit $STATUS
