import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class BlockingWorkTests: XCTestCase {
    private let queue = DispatchQueue(label: "test")

    func testGivesTheResult() async {
        let value = await BlockingWork.run(on: queue, for: 60) { goesOn in goesOn() ? 7 : nil }
        XCTAssertEqual(value, 7)
    }

    func testStopsAfterItsTime() async {
        let began = Date()
        let value: Int? = await BlockingWork.run(on: queue, for: 0.1) { goesOn in
            while goesOn() { usleep(1000) }
            return 7
        }
        XCTAssertNil(value)
        XCTAssertLessThan(Date().timeIntervalSince(began), 5)
    }

    func testStopsWithItsTask() async {
        let task = Task { [queue] in
            await BlockingWork.run(on: queue, for: 60) { goesOn -> Int? in
                while goesOn() { usleep(1000) }
                return 7
            }
        }
        task.cancel()
        let value = await task.value
        XCTAssertNil(value)
    }

    /// As many as there are threads for tasks would stop every task of the app, also one that only sleeps.
    func testLeavesTheThreadsOfOtherTasksAlone() async throws {
        let queues = (0...ProcessInfo.processInfo.activeProcessorCount).map { DispatchQueue(label: "test \($0)") }
        let tasks = queues.map { queue in
            Task {
                await BlockingWork.run(on: queue, for: 60) { goesOn -> Int? in
                    while goesOn() { usleep(1000) }
                    return nil
                }
            }
        }
        let began = Date()
        try await Task.sleep(for: .milliseconds(200))
        XCTAssertLessThan(Date().timeIntervalSince(began), 5)
        tasks.forEach { $0.cancel() }
    }
}
