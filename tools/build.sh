#!/usr/bin/env bash
set -euo pipefail

# A NODE_ENV inherited from the shell would otherwise ship React's development build
export NODE_ENV=production

# Read the current version from key.json
current_version=$(jq -r '.version' key.json)

# Increment patch version
new_version=$(echo "$current_version" | awk -F. -v OFS=. '{$NF++;print}')

# Update the version in key.json
jq --arg new_version "$new_version" '.version = $new_version' key.json >temp.json && mv temp.json key.json

# Only remove prior release zips; preserve build/local-chat and any other local builds
mkdir -p build
rm -f build/buddybeep-*.zip

# Chrome Web Store build (manifest.json at archive root)
pnpm exec vite build
(cd dist && zip -rv "../build/buddybeep-$new_version.zip" . -x "*.map" "*.DS_Store")

# Edge Add-ons build (strip key field cleanly and always restore)
cp key.json key.json.bak
trap 'if [ -f key.json.bak ]; then mv key.json.bak key.json; fi' EXIT
jq 'del(.key)' key.json >temp.json && mv temp.json key.json

pnpm exec vite build --mode edge
(cd dist && zip -rv "../build/buddybeep-$new_version-edge.zip" . -x "*.map" "*.DS_Store")

# Restore key.json and leave dist/ on the default Chrome build
mv key.json.bak key.json
trap - EXIT
pnpm exec vite build

echo "Created build/buddybeep-$new_version.zip and build/buddybeep-$new_version-edge.zip"
