import SwiftUI
import XCTest
@testable import TennisTracking

@MainActor
final class GalleryTests: XCTestCase {
    private enum Look: String, CaseIterable {
        case light, dark, large

        var style: UIUserInterfaceStyle { self == .dark ? .dark : .light }
        var textSize: DynamicTypeSize { self == .large ? .accessibility3 : .large }
    }

    func testPictures() async throws {
        let environment = ProcessInfo.processInfo.environment
        guard let sessions = environment["TENNIS_GALLERY"], let shots = environment["TENNIS_SHOTS"] else { throw XCTSkip("only on the workflow") }
        let data = try await prepare(from: URL(fileURLWithPath: sessions, isDirectory: true))
        // "2/3": the second of three machines takes every third page.
        let part = (environment["TENNIS_PART"] ?? "1/1").split(separator: "/").compactMap { Int($0) }
        for (index, page) in Gallery.pages.enumerated() where index % part[1] == part[0] - 1 {
            for look in Look.allCases {
                let picture = try await picture(of: page, look, data)
                try XCTUnwrap(picture.jpegData(compressionQuality: 0.6)).write(to: URL(fileURLWithPath: "\(shots)/\(page.name)-\(look.rawValue).jpg"))
                print("GALLERY \(page.name) \(look.rawValue)")
            }
        }
    }

    private func prepare(from folder: URL) async throws -> GalleryData {
        let files = FileManager.default
        let home = try files.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("Sessions", isDirectory: true)
        try files.createDirectory(at: home, withIntermediateDirectories: true)
        for session in try files.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil) {
            let copy = home.appendingPathComponent(session.lastPathComponent)
            if !files.fileExists(atPath: copy.path) { try files.copyItem(at: session, to: copy) }
        }
        let app = try AppModel()
        app.analysis.hold("gallery")
        await app.reload()
        return GalleryData(app: app)
    }

    private func picture(of page: GalleryPage, _ look: Look, _ data: GalleryData) async throws -> UIImage {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let size = page.isWide ? CGSize(width: 852, height: 393) : CGSize(width: 393, height: 852)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.overrideUserInterfaceStyle = look.style
        let screen = try await page.make(data)
            .environment(data.app)
            .environment(\.locale, Format.vietnamese)
            .environment(\.dynamicTypeSize, look.textSize)
            .tint(Palette.accent)
        window.rootViewController = UIHostingController(rootView: screen)
        window.isHidden = false
        defer { window.isHidden = true }
        try await Task.sleep(for: .seconds(page.seconds))
        return UIGraphicsImageRenderer(size: size).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
    }
}
