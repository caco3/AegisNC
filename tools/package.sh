#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Builds the frontend and packs the app as build/aegisnc-<name>.tar.gz (App Store layout: aegisnc/...).
# The version comes from git (tools/version.sh) and is written into the packed appinfo/info.xml;
# the one in the repository stays 0.0.0. Prints the path of the archive.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
VERSION=$(tools/version.sh)
NAME=$(tools/version.sh --name)
[ "${SKIP_BUILD:-}" = 1 ] || npm run build --silent >&2
rm -rf build/aegisnc && mkdir -p build/aegisnc
rsync -a \
	--exclude '.git*' --exclude '.github' --exclude 'build' --exclude 'node_modules' --exclude 'vendor' --exclude 'src' \
	--exclude 'tests' --exclude 'tools' --exclude 'docs' --exclude '*.md' --exclude 'package*.json' --exclude 'composer.*' \
	--exclude 'phpunit.xml' --exclude '.phpunit*' --exclude '.php-cs-fixer*' --exclude 'psalm.xml' --exclude 'eslint.config.mjs' --exclude '*.map' --exclude 'vite.config.js' --exclude 'vitest.config.js' \
	./ build/aegisnc/
cp README.md CHANGELOG.md SECURITY.md LICENSE build/aegisnc/
sed -i "s|<version>[^<]*</version>|<version>$VERSION</version>|" build/aegisnc/appinfo/info.xml
grep -q "<version>$VERSION</version>" build/aegisnc/appinfo/info.xml || { echo "version not written to info.xml" >&2; exit 1; }
# The settings window shows the version baked into the bundle (vite.config.js).
[ "${SKIP_BUILD:-}" = 1 ] || grep -q "\"$VERSION\"" build/aegisnc/js/aegisnc-main.mjs || { echo "version not in the built bundle" >&2; exit 1; }
rm -f build/aegisnc-*.tar.gz
tar -czf "build/aegisnc-$NAME.tar.gz" -C build aegisnc
echo "build/aegisnc-$NAME.tar.gz"
