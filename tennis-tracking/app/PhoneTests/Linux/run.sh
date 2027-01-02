#!/bin/bash
# Checks app/Phone and app/Shared without Xcode: parses every file, then type-checks and tests the parts that do not draw or capture.
# The Apple modules those parts mention are replaced by Stubs/. Usage: run.sh [build folder]
set -eu
[ "$(uname)" = Linux ] || { echo "Trên Mac hãy chạy test trong Xcode (Cmd-U)."; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd)
APP=$(cd "$HERE/../.." && pwd)
OUT=${1:-${TMPDIR:-/tmp}/tennis-phone-tests}
SOURCES="$OUT/Sources/PhoneLogic"
rm -rf "$OUT/Sources" "$OUT/Tests"
mkdir -p "$SOURCES" "$OUT/Tests/PhoneLogicTests"

find "$APP/Phone" "$APP/Shared" "$APP/PhoneTests" -name '*.swift' -print0 | xargs -0 swiftc -parse -swift-version 5
echo "parse: ok"

# Files without Apple frameworks, plus those whose frameworks have a stub.
grep -rLE '^(@preconcurrency )?import (SwiftUI|UIKit|AVFoundation|Charts|Vision|CoreML|CoreMotion|CoreImage|HealthKit|Security|Network)$' --include='*.swift' "$APP/Phone" "$APP/Shared" \
  | while read -r file; do cp "$file" "$SOURCES/"; done
cp "$APP/Phone/Analysis/PlayerLocator.swift" "$HERE/Stubs/Media/Media.swift" "$HERE/Stubs/Cloud/Cloud.swift" "$SOURCES/"
for name in CoreImage CoreGraphics CryptoKit WatchConnectivity os CShim; do cp -R "$HERE/Stubs/$name" "$OUT/Sources/$name"; done
# A test that puts a page on a screen runs in Xcode only.
grep -LE '^import (SwiftUI|UIKit)$' "$APP"/PhoneTests/*.swift "$HERE"/*.swift | while read -r file; do cp "$file" "$OUT/Tests/PhoneLogicTests/"; done
# The tests find the shared fixtures two folders above themselves, as in the repo.
rm -rf "$OUT/fixtures" && cp -R "$APP/../fixtures" "$OUT/fixtures"

cat > "$OUT/Package.swift" <<P
// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "PhoneLogic", dependencies: [.package(path: "$APP/TennisCore")], targets: [
    .target(name: "CShim"), .target(name: "CoreImage"), .target(name: "CoreGraphics"), .target(name: "CryptoKit"), .target(name: "WatchConnectivity"), .target(name: "os"),
    .target(name: "PhoneLogic", dependencies: ["TennisCore", "CShim", "CoreImage", "CoreGraphics", "CryptoKit", "WatchConnectivity", "os"],
            swiftSettings: [.enableExperimentalFeature("StrictConcurrency")]),
    .testTarget(name: "PhoneLogicTests", dependencies: ["PhoneLogic", "TennisCore"])
])
P
cd "$OUT" && swift test
