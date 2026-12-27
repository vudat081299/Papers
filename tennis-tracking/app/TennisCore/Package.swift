// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TennisCore",
    platforms: [.iOS(.v17), .watchOS(.v10), .macOS(.v13)],
    products: [.library(name: "TennisCore", targets: ["TennisCore"])],
    targets: [
        .target(name: "TennisCore"),
        .testTarget(name: "TennisCoreTests", dependencies: ["TennisCore"])
    ]
)
