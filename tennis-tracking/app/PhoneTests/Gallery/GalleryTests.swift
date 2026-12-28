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
        var late: [String] = []
        let mine = Gallery.pages.enumerated().filter { $0.offset % part[1] == part[0] - 1 }.map { $0.element }
        defer { scene?.requestGeometryUpdate(.iOS(interfaceOrientations: .portrait)) }
        // The wide ones last, so the simulator turns once.
        for page in mine.filter({ !$0.isWide }) + mine.filter(\.isWide) {
            for look in Look.allCases {
                let name = "\(page.name) \(look.rawValue)"
                print("GALLERY start \(name)")
                guard let picture = try await withinTime(name, { try await self.picture(of: page, look, data) }) else {
                    print("GALLERY \(name) TIMEOUT")
                    late.append(name)
                    continue
                }
                try XCTUnwrap(picture.jpegData(compressionQuality: 0.6)).write(to: URL(fileURLWithPath: "\(shots)/\(page.name)-\(look.rawValue).jpg"))
                print("GALLERY \(name)")
            }
        }
        XCTAssertEqual(late, [], "pages that never finished")
    }

    /// `nil` after 40 s. Nothing can take over from a main thread that hangs, so a second clock then stops the app: its crash report
    /// says where the thread was, and the workflow does not wait for its own limit.
    private func withinTime(_ name: String, _ draw: @escaping @MainActor () async throws -> UIImage) async throws -> UIImage? {
        let alarm = DispatchWorkItem { fatalError("GALLERY \(name) HANGS the main thread") }
        DispatchQueue.global().asyncAfter(deadline: .now() + 60, execute: alarm)
        defer { alarm.cancel() }
        let isDrawn = XCTestExpectation(description: name)
        let work = Task {
            defer { isDrawn.fulfill() }
            return try await draw()
        }
        guard await XCTWaiter().fulfillment(of: [isDrawn], timeout: 40) == .completed else {
            work.cancel()
            return nil
        }
        return try await work.value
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

    // MARK: One picture

    private var scene: UIWindowScene? { UIApplication.shared.connectedScenes.first as? UIWindowScene }
    /// After one failure the others do not wait again.
    private var canTurn = true

    private func picture(of page: GalleryPage, _ look: Look, _ data: GalleryData) async throws -> UIImage {
        let scene = try XCTUnwrap(scene)
        let screen = try await page.make(data)
            .environment(data.app)
            .environment(\.locale, Format.vietnamese)
            .environment(\.dynamicTypeSize, look.textSize)
            .environment(\.verticalSizeClass, page.isWide ? UserInterfaceSizeClass.compact : .regular)
            .tint(Palette.accent)
        let controller = PageController(rootView: AnyView(screen))
        controller.orientations = page.isWide ? .landscapeRight : .portrait
        let window = UIWindow(windowScene: scene)
        window.overrideUserInterfaceStyle = look.style
        window.rootViewController = controller
        window.makeKeyAndVisible()
        defer { window.isHidden = true }
        let hasTurned = await turn(scene, window, controller)
        if page.isWide, !hasTurned {
            print("GALLERY \(page.name) not rotated")
            pretendWide(window, controller)
        } else if !page.isWide {
            window.frame = CGRect(x: 0, y: 0, width: 393, height: 852)
        }
        try await Task.sleep(for: .seconds(page.seconds))
        return UIGraphicsImageRenderer(size: window.bounds.size).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
    }

    /// Turns the simulator's scene the way the page wants it, so that notch and home bar leave their margins where a phone in the hand has them.
    private func turn(_ scene: UIWindowScene, _ window: UIWindow, _ controller: PageController) async -> Bool {
        let isWide = controller.orientations == .landscapeRight
        func isThere() -> Bool {
            scene.interfaceOrientation.isLandscape == isWide && (window.bounds.width > window.bounds.height) == isWide
        }
        guard canTurn else { return false }
        controller.setNeedsUpdateOfSupportedInterfaceOrientations()
        if isThere() { return true }
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: controller.orientations)) { print("GALLERY cannot turn: \($0)") }
        for _ in 0..<30 {
            try? await Task.sleep(for: .milliseconds(100))
            if isThere() {
                // The turn itself is animated.
                try? await Task.sleep(for: .milliseconds(600))
                return true
            }
        }
        canTurn = false
        return false
    }

    /// The scene stays upright: a wide window in it, with the margins of an upright phone exchanged for those of one on its side.
    private func pretendWide(_ window: UIWindow, _ controller: PageController) {
        window.frame = CGRect(x: 0, y: 0, width: 852, height: 393)
        controller.orientations = .portrait
        window.layoutIfNeeded()
        let upright = controller.view.safeAreaInsets
        controller.additionalSafeAreaInsets = UIEdgeInsets(top: -upright.top, left: 59 - upright.left, bottom: 21 - upright.bottom, right: 59 - upright.right)
    }
}

private final class PageController: UIHostingController<AnyView> {
    var orientations = UIInterfaceOrientationMask.portrait
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { orientations }
}
