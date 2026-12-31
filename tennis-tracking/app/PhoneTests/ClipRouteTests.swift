import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class ClipRouteTests: XCTestCase {
    private let plays = [10.0...20, 40.0...50]

    private func stop(_ time: Double, film: [ClosedRange<Double>] = [0...60]) -> [Double] {
        ClipRoute.stop(at: time, among: plays, film: film).map { [Double($0.index), $0.time] } ?? []
    }

    func testAFingerStandsWhereItPoints() {
        XCTAssertEqual(stop(12), [0, 12])
        XCTAssertEqual(stop(45), [1, 45])
        XCTAssertEqual(stop(20), [0, 20])
    }

    /// A rest is there to be seen too; from it the video goes on into the next play.
    func testARestThatIsStoredCanBeSeen() {
        XCTAssertEqual(stop(30), [1, 30])
        XCTAssertEqual(stop(30, film: [5...22, 38...55]), [1, 40], "nothing was stored there")
        XCTAssertEqual(stop(39, film: [5...22, 38...55]), [1, 39])
    }

    func testItStaysBetweenTheFirstAndTheLastPart() {
        XCTAssertEqual(stop(0), [0, 10])
        XCTAssertEqual(stop(90), [1, 50])
        XCTAssertNil(ClipRoute.stop(at: 3, among: [], film: []))
    }
}
