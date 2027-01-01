import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class PlayerPostTests: XCTestCase {
    private let right = LinkPlayer(playerID: "p", racketHand: .right)
    private let left = LinkPlayer(playerID: "p", racketHand: .left)
    /// What the system keeps for the Watch that is paired now.
    private var watch: URL? = SessionFixture.temporary()
    private var sent: [[String: Any]] = []
    private var now = 0.0

    /// A new one every time, as after a launch.
    private func leave(_ player: LinkPlayer, with state: [String: Any]? = nil, fails: Bool = false) throws {
        now += 1
        try PlayerPost { self.watch }.leave(player, with: state, beside: ["type": "held"], now: now) {
            if fails { throw CocoaError(.featureUnsupported) }
            sent.append($0)
        }
    }

    private var times: [Double] { sent.compactMap { ($0["player"] as? [String: Any])?["sent_at"] as? Double } }

    func testSentOnceHoweverOftenTheAppOpensOrTheConnectionChanges() throws {
        for _ in 0..<4 { try leave(right) }
        XCTAssertEqual(times, [1])
        XCTAssertEqual(LinkPlayer(context: sent[0]), right)
        XCTAssertEqual(sent[0]["type"] as? String, "held", "the last state stays beside the player")
    }

    func testEveryChangeIsSentAlsoTheWayBack() throws {
        for player in [right, left, left, right, LinkPlayer(playerID: "q", racketHand: .right)] { try leave(player) }
        XCTAssertEqual(times, [1, 2, 4, 5])
    }

    func testAFailureIsNotNoted() throws {
        XCTAssertThrowsError(try leave(right, fails: true))
        try leave(right)
        XCTAssertThrowsError(try leave(left, fails: true))
        try leave(left)
        XCTAssertEqual(times, [2, 4])
    }

    func testAnotherWatchIsToldAndTheFirstOneIsRemembered() throws {
        let first = watch
        try leave(right)
        watch = SessionFixture.temporary()
        try leave(right)
        watch = first
        try leave(right)
        XCTAssertEqual(times, [1, 2])
    }

    func testAnAppInstalledAnewIsTold() throws {
        try leave(right)
        // The system deletes the folder while this app is closed.
        try FileManager.default.removeItem(at: XCTUnwrap(watch))
        try leave(right)
        // This app sees that the other one is missing.
        PlayerPost { self.watch }.forget()
        try leave(right)
        XCTAssertEqual(times, [1, 2, 3])
    }

    func testAStateTakesThePlayerAlongWithTheOldTime() throws {
        try leave(right)
        try leave(right, with: ["type": "phone"])
        try leave(left, with: ["type": "phone"])
        try leave(left)
        XCTAssertEqual(times, [1, 1, 3])
        XCTAssertEqual(sent.map { $0["type"] as? String }, ["held", "phone", "phone"])
    }

    func testWithoutAFolderItIsSentRatherThanLost() throws {
        watch = nil
        try leave(right)
        try leave(right)
        XCTAssertEqual(times, [1, 2])
    }
}
