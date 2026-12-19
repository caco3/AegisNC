#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Prints the version of the checked-out commit, taken from git (never set by hand):
#   VERSION  for appinfo/info.xml: the last tag vX.Y.Z, plus "-<commits since>" after it
#            (Nextcloud orders 0.1.4 < 0.1.4-3 < 0.1.4-10 < 0.1.5)
#   BUILD    for file names: X.Y.Z on a tag, else X.Y.Z+<commits>-<hash>; "-dirty" with uncommitted changes
# Without any tag yet: 0.0.0 and the number of all commits. Use: eval "$(tools/version.sh)"
set -euo pipefail
cd "$(dirname "$0")/.."
git rev-parse --git-dir >/dev/null 2>&1 || { echo "tools/version.sh: not a git checkout" >&2; exit 1; }
HASH=$(git rev-parse --short=8 HEAD)
if DESC=$(git describe --tags --match 'v[0-9]*.[0-9]*.[0-9]*' --long --abbrev=8 2>/dev/null); then
	[[ $DESC =~ ^v([0-9]+\.[0-9]+\.[0-9]+)-([0-9]+)-g[0-9a-f]+$ ]] || { echo "tools/version.sh: unexpected tag: $DESC" >&2; exit 1; }
	TAG=${BASH_REMATCH[1]}
	COUNT=${BASH_REMATCH[2]}
else
	TAG=0.0.0
	COUNT=$(git rev-list --count HEAD)
fi
if [ "$COUNT" = 0 ]; then
	VERSION=$TAG
	BUILD=$TAG
else
	VERSION=$TAG-$COUNT
	BUILD=$TAG+$COUNT-$HASH
fi
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
	BUILD=$BUILD-dirty
fi
echo "VERSION=$VERSION"
echo "BUILD=$BUILD"
echo "HASH=$HASH"
