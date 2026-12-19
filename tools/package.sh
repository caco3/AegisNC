#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Builds the frontend and packs the app as build/aegisnc-<version>.tar.gz (App Store layout: aegisnc/...).
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"
VERSION=$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' appinfo/info.xml | head -1)
[ "${SKIP_BUILD:-}" = 1 ] || npm run build --silent
rm -rf build/aegisnc && mkdir -p build/aegisnc
rsync -a \
	--exclude '.git*' --exclude '.github' --exclude 'build' --exclude 'node_modules' --exclude 'vendor' --exclude 'src' \
	--exclude 'tests' --exclude 'tools' --exclude 'docs' --exclude '*.md' --exclude 'package*.json' --exclude 'composer.*' \
	--exclude 'phpunit.xml' --exclude '.phpunit*' --exclude '.php-cs-fixer*' --exclude 'psalm.xml' --exclude 'eslint.config.mjs' --exclude '*.map' --exclude 'vite.config.js' --exclude 'vitest.config.js' \
	./ build/aegisnc/
cp README.md CHANGELOG.md SECURITY.md LICENSE build/aegisnc/
tar -czf "build/aegisnc-$VERSION.tar.gz" -C build aegisnc
echo "build/aegisnc-$VERSION.tar.gz"
