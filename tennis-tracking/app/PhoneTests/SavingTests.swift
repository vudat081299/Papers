import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// How the player's choices reach the film.
final class SavingTests: XCTestCase {
    @MainActor
    private func settings(_ change: (UserDefaults) -> Void = { _ in }) throws -> (AppSettings, UserDefaults) {
        let store = try XCTUnwrap(UserDefaults(suiteName: UUID().uuidString))
        change(store)
        return (AppSettings(store: store), store)
    }

    @MainActor
    func testTheOptionsAreRemembered() async throws {
        let (settings, store) = try settings()
        XCTAssertEqual(settings.capture, CaptureOptions())
        XCTAssertEqual(settings.liveInterval, .second)
        settings.liveInterval = .fiveSeconds
        XCTAssertEqual(AppSettings(store: store).liveInterval, .fiveSeconds)
        settings.capture.framesPerSecond = 30
        XCTAssertEqual(AppSettings(store: store).capture.framesPerSecond, 30)
    }

    @MainActor
    func testWhoeverLeftOutTheRestsSavesNow() async throws {
        let (settings, _) = try settings { $0.set(true, forKey: "keepsPlaysOnly") }
        XCTAssertTrue(settings.capture.saves)
    }

    func testMorePicturesFillTheStorageFaster() {
        let fast = CaptureConditions(freeBytes: 20_000_000_000)
        let slow = CaptureConditions(freeBytes: 20_000_000_000, framesPerSecond: 30)
        XCTAssertEqual(fast.minutesLeft ?? 0, 209, accuracy: 1)
        XCTAssertEqual(slow.minutesLeft ?? 0, 313, accuracy: 1)
    }

    /// Its parts are joined, and that needs the same number of pictures a second.
    func testASessionThatGoesOnIsFilmedAsItBegan() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        var options = CaptureOptions()
        options.framesPerSecond = 30
        try await fixture.repository.openFilm(film(options, from: 100), session: fixture.id)
        let again = try await fixture.repository.openFilm(film(CaptureOptions(), from: 200), session: fixture.id)
        XCTAssertEqual(again.options, options)
        XCTAssertEqual(again.device.channel(.video)?.rateHz, 30)
    }

    private func film(_ options: CaptureOptions, from: Double) -> FilmRecord {
        let device = DeviceInfo.iPhone(id: "x", model: nil, os: nil, videoHeight: 1080, frameRate: Double(options.framesPerSecond), audioRate: nil)
        return FilmRecord(device: device, keeps: options.keeps, fromT: from, toT: from, options: options)
    }
}
