import SwiftUI
import XCTest
@testable import TennisTracking

/// A sheet scrolls no further than what stands in it.
@MainActor
final class SheetEndTests: XCTestCase {
    func testSettingsEndWithTheirLastRow() async throws {
        let app = try AppModel()
        app.analysis.hold("test")
        await app.reload()
        try await check(SettingsView().environment(app).environment(\.locale, Format.vietnamese))
    }

    func testTextEndsWithItsLastLine() async throws {
        try await check(TextSheet(title: "Thử", paragraphs: Array(repeating: "Một đoạn văn dài vừa đủ để trang phải cuộn khi có nhiều đoạn như vậy.", count: 30)))
    }

    func testPageWithoutItsMainButton() async throws {
        try await check(ScrollView { Text("Một trang không có nút ở đáy.").padding() }.mainAction(isShown: false) { Button("Xong") {} })
    }

    private func check(_ page: some View) async throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let window = UIWindow(windowScene: scene)
        let below = UIViewController()
        window.rootViewController = below
        window.makeKeyAndVisible()
        defer { window.isHidden = true }
        below.present(UIHostingController(rootView: page), animated: false)
        // Past the first tick of the Watch row.
        try await Task.sleep(for: .seconds(5))
        let sheet = try XCTUnwrap(below.presentedViewController)
        let scroll = try XCTUnwrap(scrolls(sheet.view).max { $0.contentSize.height < $1.contentSize.height })
        scroll.setContentOffset(CGPoint(x: 0, y: scroll.contentSize.height - scroll.bounds.height + scroll.adjustedContentInset.bottom), animated: false)
        try await Task.sleep(for: .seconds(1))
        let ends = leaves(scroll).map { $0.convert($0.bounds, to: scroll) }.filter { $0.height > 1 && $0.height < 200 }.sorted { $0.maxY > $1.maxY }
        let last = try XCTUnwrap(ends.first)
        let words = "iOS \(UIDevice.current.systemVersion), content \(scroll.contentSize), inset \(scroll.adjustedContentInset), own inset \(scroll.contentInset), "
            + "bounds \(scroll.bounds), last \(ends.prefix(4))"
        print("[app] \(words)")
        XCTAssertLessThan(scroll.contentSize.height - last.maxY, 40, words)
        XCTAssertLessThan(scroll.adjustedContentInset.bottom, 60, words)
    }

    private func scrolls(_ view: UIView) -> [UIScrollView] { (view as? UIScrollView).map { [$0] } ?? view.subviews.flatMap(scrolls) }
    private func leaves(_ view: UIView) -> [UIView] { view.subviews.isEmpty ? [view] : view.subviews.flatMap(leaves) }
}
