import Foundation
import HealthKit

/// A workout session is what lets the app keep recording with the wrist down and the screen off.
@MainActor
final class WorkoutKeeper: NSObject {
    private let healthStore = HKHealthStore()
    private var session: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?
    private var isStopping = false
    private(set) var hasFailed = false

    /// The system ended the session although nobody pressed Stop.
    var onInterruption: (() -> Void)?

    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }
    var permission: HKAuthorizationStatus { healthStore.authorizationStatus(for: .workoutType()) }

    func requestPermission() async throws {
        try await healthStore.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [])
    }

    func start() async throws {
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .tennis
        configuration.locationType = .unknown
        let session = try HKWorkoutSession(healthStore: healthStore, configuration: configuration)
        let builder = session.associatedWorkoutBuilder()
        session.delegate = self
        self.session = session
        self.builder = builder
        isStopping = false
        hasFailed = false

        let now = Date()
        session.startActivity(with: now)
        try await builder.beginCollection(at: now)
        guard await reached(.running, within: 5) else { throw RecorderProblem.workoutFailed }
    }

    /// Ends the session and saves the workout in Health. Does nothing without a session.
    func stop() async {
        guard let session, let builder else { return }
        isStopping = true
        let now = Date()
        if session.state != .ended {
            session.stopActivity(with: now)
            _ = await reached(.stopped, within: 3)
        }
        // The motion files are already safe; a workout missing from Health is not worth an error.
        try? await builder.endCollection(at: now)
        _ = try? await builder.finishWorkout()
        session.end()
        clear()
    }

    /// Ends a session that never became a recording, without leaving a workout in Health.
    func cancel() {
        isStopping = true
        builder?.discardWorkout()
        session?.end()
        clear()
    }

    /// Picks up the session that outlived a crash and closes it.
    func closeOrphan() async {
        guard session == nil, let orphan = try? await healthStore.recoverActiveWorkoutSession(), session == nil else { return }
        session = orphan
        builder = orphan.associatedWorkoutBuilder()
        orphan.delegate = self
        await stop()
    }

    private func clear() {
        session?.delegate = nil
        session = nil
        builder = nil
    }

    private func reached(_ state: HKWorkoutSessionState, within seconds: Double) async -> Bool {
        let deadline = Date().addingTimeInterval(seconds)
        while Date() < deadline {
            guard let session, !hasFailed else { return false }
            if session.state == state { return true }
            try? await Task.sleep(for: .milliseconds(50))
        }
        return session?.state == state
    }

    private func sessionEnded(_ ended: ObjectIdentifier) {
        guard let session, ObjectIdentifier(session) == ended, !isStopping, !hasFailed else { return }
        hasFailed = true
        onInterruption?()
    }
}

extension WorkoutKeeper: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState,
                                    from fromState: HKWorkoutSessionState, date: Date) {
        guard toState == .ended || toState == .stopped else { return }
        let id = ObjectIdentifier(workoutSession)
        Task { @MainActor in self.sessionEnded(id) }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        let id = ObjectIdentifier(workoutSession)
        Task { @MainActor in self.sessionEnded(id) }
    }
}
