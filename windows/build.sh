#!/usr/bin/env bash
# Fabrique out/Weazel-Studio-Setup.exe. Besoin de : python3, node, unzip, curl, nsis (Linux).
set -euo pipefail
cd "$(dirname "$0")"
ELECTRON=45.8.2; SHA=995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3
ZIP="electron-v$ELECTRON-win32-x64.zip"
[ -f "$ZIP" ] || curl -fsSL -o "$ZIP" "https://github.com/electron/electron/releases/download/v$ELECTRON/$ZIP"
echo "$SHA  $ZIP" | sha256sum -c -
npm ci --silent
python3 build_web.py
VERSION=$(node -p "JSON.parse(require('fs').readFileSync('app/package.json')).version")
rm -rf out; mkdir -p out/app; unzip -q "$ZIP" -d out/app
rm -f out/app/resources/default_app.asar out/app/version
find out/app/locales -type f ! -name fr.pak ! -name en-US.pak -delete
mv out/app/electron.exe "out/app/Weazel Studio.exe"; mv out/app/LICENSE out/app/LICENSE.electron.txt
cp -r app out/app/resources/app; for f in ../licences/*.txt; do cp "$f" "out/app/LICENSE.$(basename "$f")"; done
node res.mjs
makensis -V2 -DVERSION="$VERSION" setup.nsi
ls -la out/*.exe
