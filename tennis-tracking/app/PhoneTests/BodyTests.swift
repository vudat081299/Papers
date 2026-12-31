import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The player's numbers and those of the Health app.
final class BodyTests: XCTestCase {
    private let health: BodyNumbers = [.birthYear: 1990, .sex: BodySex.female.rawValue, .height: 165, .weight: 60]

    func testWhatIsNotTypedFollowsHealth() {
        var body = BodyRecord()
        body.follow(health)
        XCTAssertEqual(body.numbers, health)
        body.follow([.weight: 58])
        XCTAssertEqual(body.numbers[.weight], 58)
        XCTAssertEqual(body.numbers[.height], 165, "a number that Health no longer gives stays")
        XCTAssertEqual(body.differences(from: health), [])
    }

    func testWhatIsTypedStaysUntilThePlayerLetsHealthWin() {
        var body = BodyRecord()
        body.type([.height: 170, .birthYear: 1990])
        body.follow(health)
        XCTAssertEqual(body.numbers, [.birthYear: 1990, .sex: 1, .height: 170, .weight: 60])
        XCTAssertEqual(body.differences(from: health).map(\.text), ["Chiều cao: 170 cm → 165 cm"])
        body.adopt(health)
        XCTAssertEqual(body.numbers, health)
        body.follow([.height: 166, .birthYear: 1991])
        XCTAssertEqual(body.numbers[.height], 166, "follows from now on")
        XCTAssertEqual(body.numbers[.birthYear], 1990, "typed, and was the same")
    }

    func testAnEmptiedFieldFollowsAgain() {
        var body = BodyRecord()
        body.type([.weight: 70])
        body.type([:])
        XCTAssertTrue(body.differences(from: health).isEmpty)
        body.follow(health)
        XCTAssertEqual(body.numbers[.weight], 60)
    }

    func testOnlyNumbersThatCanBeTrue() {
        var form = BodyForm([:], year: 2026)
        XCTAssertEqual(form.numbers, [:])
        form.birthYear = "19"
        form.height = "17"
        XCTAssertNil(form.problem, "still typing")
        XCTAssertEqual(form.numbers, [:])
        (form.birthYear, form.height, form.weight, form.sex) = ("1990", "170", "65", .male)
        XCTAssertEqual(form.numbers, [.birthYear: 1990, .height: 170, .weight: 65, .sex: 2])
        XCTAssertEqual(BodyForm(form.numbers, year: 2026), form)
        form.height = "999"
        XCTAssertNotNil(form.problem)
        XCTAssertNil(form.numbers[.height])
        XCTAssertNotNil(BodyForm([.birthYear: 1090], year: 2026).problem)
    }

    @MainActor func testTheSettingsKeepThem() async throws {
        let name = "body-\(UUID().uuidString)"
        let store = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { store.removePersistentDomain(forName: name) }
        // From before there was more than the year.
        store.set(1985, forKey: "birthYear")
        let settings = AppSettings(store: store)
        XCTAssertEqual(settings.birthYear, 1985)

        let numbers = health.merging([.height: 5]) { _, new in new }
        let sync = BodySync(settings: settings, source: BodySource(read: { numbers }))
        await sync.refresh(asks: false)
        XCTAssertEqual(settings.body.numbers, [.birthYear: 1985, .sex: 1, .weight: 60], "nobody is 5 cm tall")
        XCTAssertEqual(sync.differences.map(\.field), [.birthYear])
        XCTAssertEqual(AppSettings(store: store).body, settings.body)
        sync.adopt()
        XCTAssertEqual(AppSettings(store: store).birthYear, 1990)
        XCTAssertTrue(sync.differences.isEmpty)
    }
}
