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

    var isAvailable: Bool { Rehearsal.isOn || HKHealthStore.isHealthDataAvailable() }
    var permission: HKAuthorizationStatus { Rehearsal.isOn ? .sharingAuthorized : healthStore.authorizationStatus(for: .workoutType()) }

    func requestPermission() async throws {
        try await healthStore.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [])
    }

    /// `resuming`: take over the session that outlived a crash, if there is one.
    func start(resuming: Bool) async throws {
        isStopping = false
        hasFailed = false
        if Rehearsal.isOn { return }
        if resuming, let orphan = await orphan() {
            adopt(orphan)
            // The documentation does not say that it is running at once.
            if orphan.state != .ended, await reached(.running, within: 3) {
                Log.note(.workout, "took over the running workout")
                return
            }
            cancel()
            isStopping = false
            hasFailed = false
        }
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .tennis
        configuration.locationType = .unknown
        let session = try HKWorkoutSession(healthStore: healthStore, configuration: configuration)
        let builder = session.associatedWorkoutBuilder()
        session.delegate = self
        self.session = session
        self.builder = builder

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
        do {
            try await builder.endCollection(at: now)
            _ = try await builder.finishWorkout()
        } catch {
            Log.fail(.workout, "save in Health", error)
        }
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

    /// Closes a workout that outlived a crash when its recording is not going on.
    func closeOrphan() async {
        guard session == nil, let orphan = await orphan(), session == nil else { return }
        adopt(orphan)
        await stop()
    }

    private func orphan() async -> HKWorkoutSession? {
        do {
            let found: HKWorkoutSession? = try await healthStore.recoverActiveWorkoutSession()
            return found
        } catch {
            Log.fail(.workout, "recover the active workout", error)
            return nil
        }
    }

    private func adopt(_ orphan: HKWorkoutSession) {
        session = orphan
        builder = orphan.associatedWorkoutBuilder()
        orphan.delegate = self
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
        Log.note(.workout, "state \(fromState.rawValue) to \(toState.rawValue)")
        guard toState == .ended || toState == .stopped else { return }
        let id = ObjectIdentifier(workoutSession)
        Task { @MainActor in self.sessionEnded(id) }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Log.fail(.workout, "session", error)
        let id = ObjectIdentifier(workoutSession)
        Task { @MainActor in self.sessionEnded(id) }
    }
}
