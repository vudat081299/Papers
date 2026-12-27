#!/bin/bash
# Runs the analysis code of the iPhone app on a Mac, without a simulator: real video and sound decoding, Apple's person detector, both models.
# Usage: analyse.sh <session folder with truth.json> <new output folder>. The output holds Sessions/ and Work/ as the app keeps them.
set -eu
[ "$(uname)" = Darwin ] || { echo "Cần macOS."; exit 1; }
SOURCE=$(cd "$1" && pwd); mkdir -p "$2"; OUT=$(cd "$2" && pwd)
HERE=$(cd "$(dirname "$0")" && pwd); APP=$(cd "$HERE/../../app" && pwd)
BUILD=$(mktemp -d); mkdir -p "$BUILD/Sources/demo"
grep -LE '^(@preconcurrency )?import (SwiftUI|UIKit)' "$APP"/Phone/Analysis/*.swift "$APP"/Phone/Shared/*.swift | while read -r file; do cp "$file" "$BUILD/Sources/demo/"; done
# Keeps the screen awake, which only an iPhone needs.
rm "$BUILD/Sources/demo/AnalysisCenter.swift"
cp "$APP"/Phone/Transfer/Log.swift "$APP"/Phone/Capture/VideoParts.swift "$APP"/Phone/Review/{OutcomeQueue,StrokeItem,HeatMap}.swift \
   "$APP"/PhoneTests/DemoRun.swift "$BUILD/Sources/demo/"
cat > "$BUILD/Sources/demo/main.swift" <<'S'
import Foundation

let result = try await DemoRun.run(URL(fileURLWithPath: CommandLine.arguments[1]), in: URL(fileURLWithPath: CommandLine.arguments[2]))
for complaint in result.complaints { print("DEMO wrong: \(complaint)") }
exit(result.complaints.isEmpty ? 0 : 1)
S
cat > "$BUILD/Package.swift" <<P
// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "demo", platforms: [.macOS(.v14)], dependencies: [.package(path: "$APP/TennisCore")],
                      targets: [.executableTarget(name: "demo", dependencies: ["TennisCore"])])
P
cd "$BUILD" && swift build -c release 2>&1 | grep -E "error|Compiling|Build" | tail -30
BIN=$(swift build -c release --show-bin-path)
# The app looks for its models in the main bundle, which for a command is the folder it lies in.
cp -R "$APP"/Phone/Resources/*.mlpackage "$BIN/"
"$BIN/demo" "$SOURCE" "$OUT"
