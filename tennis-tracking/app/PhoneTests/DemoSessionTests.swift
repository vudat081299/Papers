import Foundation
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Skipped unless TENNIS_DEMO names a session folder with a rendered video.
final class DemoSessionTests: XCTestCase {
    func testRenderedSession() async throws {
        guard let path = ProcessInfo.processInfo.environment["TENNIS_DEMO"], !path.isEmpty else { throw XCTSkip("TENNIS_DEMO is not set") }
        let root = FileManager.default.temporaryDirectory.appendingPathComponent("demo-\(UUID().uuidString)", isDirectory: true)
        defer { try? FileManager.default.removeItem(at: root) }
        let result = try await DemoRun.run(URL(fileURLWithPath: path, isDirectory: true), in: root)
        XCTAssertEqual(result.complaints, [])
    }
}
