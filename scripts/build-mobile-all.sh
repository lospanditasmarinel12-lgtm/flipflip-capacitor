#!/usr/bin/env bash
# Build mobile (APK and IPA only)

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

PLATFORM="$1"

mkdir -p dist/release

# Build web once
echo "Building web assets..."
npm run production

if [ "$PLATFORM" = "all" ] || [ "$PLATFORM" = "android" ] || [ -z "$PLATFORM" ]; then
    echo "Building Android APK..."
    bash scripts/build-android-release.sh
fi

if [ "$PLATFORM" = "all" ] || [ "$PLATFORM" = "ios" ]; then
    echo "Building iOS IPA..."
    bash scripts/build-ios-export.sh
fi

echo "Mobile builds complete"
ls -lh dist/release/
