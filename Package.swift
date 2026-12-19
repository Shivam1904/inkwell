// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "Inkwell",
    platforms: [.macOS(.v14)],
    targets: [
        .target(name: "InkwellCore"),
        .executableTarget(name: "Inkwell", dependencies: ["InkwellCore"]),
        .testTarget(name: "InkwellCoreTests", dependencies: ["InkwellCore"]),
    ],
    swiftLanguageModes: [.v5]
)
