#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
runtime="${NODE_RUNTIME:-$(command -v node)}"
license="${NODE_LICENSE:-$(dirname "$runtime")/../LICENSE}"
if [[ ! -x "$runtime" || ! -f "$license" ]] || ! grep -qi 'Node.js' "$license"; then
  echo 'Set NODE_RUNTIME to an official standalone macOS Node.js binary and NODE_LICENSE to its LICENSE.' >&2
  exit 1
fi
"$runtime" -e 'if(process.platform!=="darwin"||Number(process.versions.node.split(".")[0])<20)process.exit(1)'
if otool -L "$runtime" | tail -n +2 | grep -vE '^[[:space:]]+/(usr/lib/|System/Library/)' ; then
  echo 'The Node runtime must not depend on Homebrew or other local libraries.' >&2
  exit 1
fi
mkdir -p dist
stage=$(mktemp -d "${TMPDIR:-/tmp}/TideNest.XXXXXXXX")
app="$stage/TideNest.app"
bin="$app/Contents/MacOS"
res="$app/Contents/Resources"
site="$res/site"
mkdir -p "$bin" "$site" "$stage/TideNest.iconset"
cp desktop/macos/Info.plist "$app/Contents/"
swiftc -swift-version 5 -target "$(uname -m)-apple-macosx14.0" -O desktop/macos/{Audio,Music,Resident,main}.swift -o "$bin/TideNest"
swift desktop/macos/Icon.swift "$stage/TideNest.iconset"
iconutil -c icns -o "$res/TideNest.icns" "$stage/TideNest.iconset"
cp "$runtime" "$bin/node"
cp "$license" "$res/Node-LICENSE.txt"
# No environment, user data, examples outside public/, or private workspace files.
cp actions.mjs admin.mjs azure-speech.mjs context.mjs demo.mjs desktop-changes.mjs desktop-profile.mjs history.mjs local-desk.mjs local-workspace.mjs manage.mjs meetings.mjs readonly.mjs sandbox-cast.mjs sandbox-chat.mjs server.mjs speech-service.mjs today.mjs login.html package.json LICENSE THIRD_PARTY_NOTICES.md "$site/"
git ls-files -z -- public | while IFS= read -r -d '' file; do
  [[ -f "$file" && ! -L "$file" ]]
  case "$file" in
    *.js|*.css|*.html|*.mp3|*.vrm|*.glb|*.svg|*.png|*.txt)
      mkdir -p "$site/$(dirname "$file")"
      cp "$file" "$site/$file";;
  esac
done
# Also allow a first build before the desktop bridge is staged.
cp public/team-overview.js public/fm-mixer.js public/audio-navigation.js public/desk.js public/desktop-audio.js public/desktop-music.js public/render-loop.js "$site/public/"
for file in three/build/three.module.js three/examples/jsm three/LICENSE three/package.json @pixiv/three-vrm/lib/three-vrm.module.min.js @pixiv/three-vrm/LICENSE @pixiv/three-vrm/package.json; do
  mkdir -p "$site/node_modules/$(dirname "$file")"
  cp -R "node_modules/$file" "$site/node_modules/$file"
done
codesign --force --sign - --timestamp=none "$bin/node"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict --deep "$app"
if [[ -e dist/TideNest.app ]]; then
  mv dist/TideNest.app "$stage/previous.app"
fi
mv "$app" dist/TideNest.app
echo "Built $PWD/dist/TideNest.app"
