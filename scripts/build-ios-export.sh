#!/usr/bin/env bash
# Build iOS IPA

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

echo "Building iOS IPA..."

# Ensure dependencies
if [ ! -d "node_modules" ]; then
    npm ci
fi

# Build web
npm run production

# Sync
npx cap sync ios

# Build archive and export
cd ios/App

# Clean
xcodebuild clean -workspace App.xcworkspace -scheme App -configuration Release

# Archive
xcodebuild archive \
    -workspace App.xcworkspace \
    -scheme App \
    -configuration Release \
    -archivePath ../../build/App.xcarchive \
    -allowProvisioningUpdates || xcodebuild archive \
    -workspace App.xcworkspace \
    -scheme App \
    -configuration Release \
    -archivePath ../../build/App.xcarchive

# Export
cd ../..
mkdir -p build dist/release

# Try different ExportOptions.plist locations
if [ -f "build/ExportOptions.plist" ]; then
    xcodebuild -exportArchive \
        -archivePath build/App.xcarchive \
        -exportPath build/ipa \
        -exportOptionsPlist build/ExportOptions.plist
elif [ -f "ios/App/ExportOptions.plist" ]; then
    xcodebuild -exportArchive \
        -archivePath build/App.xcarchive \
        -exportPath build/ipa \
        -exportOptionsPlist ios/App/ExportOptions.plist
elif [ -f "ExportOptions.plist" ]; then
    xcodebuild -exportArchive \
        -archivePath build/App.xcarchive \
        -exportPath build/ipa \
        -exportOptionsPlist ExportOptions.plist
else
    xcodebuild -exportArchive \
        -archivePath build/App.xcarchive \
        -exportPath build/ipa \
        -allowProvisioningUpdates
fi

# Find and copy IPA
IPA_PATH=$(find build/ipa -name "*.ipa" | head -1)
if [ -n "$IPA_PATH" ] && [ -f "$IPA_PATH" ]; then
    cp "$IPA_PATH" dist/release/FlipFlip-iOS.ipa
    echo "IPA copied to dist/release/FlipFlip-iOS.ipa"
else
    echo "ERROR: IPA not found"
    exit 1
fi
