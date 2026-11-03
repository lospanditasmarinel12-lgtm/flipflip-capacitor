#!/usr/bin/env bash
# Build Android APK release

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

echo "Building Android APK..."

# Ensure dependencies
if [ ! -d "node_modules" ]; then
    npm ci
fi

# Build web
npm run production

# Sync
npx cap sync android

# Build release
cd android
./gradlew assembleRelease
cd ..

# Copy to dist/release
mkdir -p dist/release
APK_PATH=$(find android/app/build/outputs/apk -name "*release*.apk" | head -1)
if [ -n "$APK_PATH" ] && [ -f "$APK_PATH" ]; then
    cp "$APK_PATH" dist/release/FlipFlip-Android.apk
    echo "APK copied to dist/release/FlipFlip-Android.apk"
else
    echo "ERROR: APK not found"
    exit 1
fi
