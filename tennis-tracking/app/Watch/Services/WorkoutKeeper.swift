import Foundation
import HealthKit

/// A workout session is what lets the app keep recording with the wrist down and the screen off.
@MainActor
final class WorkoutKeeper: NSObject {
    private let healthStore = HKHealthStore()
    private var session: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?
    private var isStopping = false
    /// Readings from before belong to an earlier part of the session, or to no session.
    private var countsFrom = Date.distantFuture
    private var lastHeartAt = Date.distantPast
    #if targetEnvironment(simulator)
    private var pretend: Task<Void, Never>?
    #endif
    private(set) var hasFailed = false

    /// The system ended the session although nobody pressed Stop.
    var onInterruption: (() -> Void)?
    /// A new reading, with the moment it was measured. It can be several seconds old. Never called when the player does not allow reading.
    var onHeart: ((Date, Double) -> Void)?
    /// Active energy since the workout began.
    var onEnergy: ((Double) -> Void)?
    /// Metres on foot since the workout began. Never called when the player does not allow reading, or when the Watch counts none.
    var onDistance: ((Double) -> Void)?

    var isAvailable: Bool { Rehearsal.isOn || HKHealthStore.isHealthDataAvailable() }
    var permission: HKAuthorizationStatus { Rehearsal.isOn ? .sharingAuthorized : healthStore.authorizationStatus(for: .workoutType()) }

    private static let shared: Set<HKSampleType> = [HKObjectType.workoutType()]
    private static let readings: Set<HKObjectType> = [HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned),
                                                       HKQuantityType(.distanceWalkingRunning)]

    func requestPermission() async throws {
        try await healthStore.requestAuthorization(toShare: Self.shared, read: Self.readings)
    }

    /// The system would show its question now: at first, and once more to players who only knew a version that read less.
    func hasUnaskedPermission() async -> Bool {
        guard isAvailable, !Rehearsal.isOn else { return false }
        return await withCheckedContinuation { continuation in
            healthStore.getRequestStatusForAuthorization(toShare: Self.shared, read: Self.readings) { status, error in
                if let error { Log.fail(.workout, "see what Health has asked", error) }
                continuation.resume(returning: status == .shouldRequest)
            }
        }
    }

    /// `resuming`: take over the session that outlived a crash, if there is one.
    func start(resuming: Bool) async throws {
        isStopping = false
        hasFailed = false
        countsFrom = Date()
        #if targetEnvironment(simulator)
        if Rehearsal.isOn { return pretendVitals() }
        #endif
        if resuming, let orphan = await orphan() {
            use(orphan)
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
        use(session)
        guard let builder else { throw RecorderProblem.workoutFailed }

        let now = Date()
        session.startActivity(with: now)
        try await builder.beginCollection(at: now)
        guard await reached(.running, within: 5) else { throw RecorderProblem.workoutFailed }
    }

    /// Ends the session and saves the workout in Health. Does nothing without a session.
    func stop() async {
        #if targetEnvironment(simulator)
        pretend?.cancel()
        #endif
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
        #if targetEnvironment(simulator)
        pretend?.cancel()
        #endif
        builder?.discardWorkout()
        session?.end()
        clear()
    }

    /// Closes a workout that outlived a crash when its recording is not going on.
    func closeOrphan() async {
        guard session == nil, let orphan = await orphan(), session == nil else { return }
        use(orphan)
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

    /// Also for one taken over after a crash: its builder has lost the source and the delegate.
    private func use(_ session: HKWorkoutSession) {
        let builder = session.associatedWorkoutBuilder()
        let source = HKLiveWorkoutDataSource(healthStore: healthStore, workoutConfiguration: session.workoutConfiguration)
        // A tennis workout may not collect it by itself.
        source.enableCollection(for: HKQuantityType(.distanceWalkingRunning), predicate: nil)
        builder.dataSource = source
        session.delegate = self
        builder.delegate = self
        self.session = session
        self.builder = builder
    }

    private func clear() {
        session?.delegate = nil
        builder?.delegate = nil
        countsFrom = .distantFuture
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

    private func take(_ vitals: Vitals) {
        if let energy = vitals.energy { onEnergy?(energy) }
        if let distance = vitals.distance { onDistance?(distance) }
        guard let heart = vitals.heart, heart.date >= countsFrom, heart.date > lastHeartAt else { return }
        lastHeartAt = heart.date
        onHeart?(heart.date, heart.bpm)
    }

    #if targetEnvironment(simulator)
    private func pretendVitals() {
        pretend = Task { [weak self] in
            var seconds = 0.0
            while !Task.isCancelled {
                self?.take(Vitals(heart: (Date(), 132 + 18 * sin(seconds / 40)), energy: seconds * 0.13, distance: seconds * 0.8))
                seconds += 5
                try? await Task.sleep(for: .seconds(5))
            }
        }
    }
    #endif
}

/// What the workout has just measured, out of the objects of HealthKit.
private struct Vitals: Sendable {
    var heart: (date: Date, bpm: Double)?
    var energy: Double?
    var distance: Double?
}

extension WorkoutKeeper: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
        var vitals = Vitals()
        let (heart, energy, distance) = (HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned), HKQuantityType(.distanceWalkingRunning))
        if collectedTypes.contains(heart), let statistics = workoutBuilder.statistics(for: heart),
           let quantity = statistics.mostRecentQuantity(), let measured = statistics.mostRecentQuantityDateInterval() {
            vitals.heart = (measured.end, quantity.doubleValue(for: .count().unitDivided(by: .minute())))
        }
        if collectedTypes.contains(energy) {
            vitals.energy = workoutBuilder.statistics(for: energy)?.sumQuantity()?.doubleValue(for: .kilocalorie())
        }
        if collectedTypes.contains(distance) {
            vitals.distance = workoutBuilder.statistics(for: distance)?.sumQuantity()?.doubleValue(for: .meter())
        }
        let taken = vitals
        Task { @MainActor in self.take(taken) }
    }

    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}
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
