import Foundation
import TennisCore

/// Everything that runs while a session is recorded: the workout, the sensor and the writer. Knows nothing of the iPhone or the screen.
@MainActor
final class Recorder {
    let store: SessionStore
    private let sensor = MotionSensor()
    private let accelerometer: FastAccelerometer = BatchedAccelerometer()
    private let workout = WorkoutKeeper()
    private var pipeline: RecordingPipeline?
    private var clock: ClockAnchor?
    private var opening: SessionOpening?
    private var live: LiveSender?
    private var lastBPM: Int?

    init(store: SessionStore, onInterruption: @escaping () -> Void) {
        self.store = store
        workout.onInterruption = onInterruption
    }

    // MARK: Before

    /// Asked on the first screen, not at Start: a request from the iPhone cannot wait for an answer.
    func needsPermission() async -> Bool { await workout.hasUnaskedPermission() }

    /// The part of it without which nothing can be recorded.
    var isMissingWorkoutPermission: Bool { workout.isAvailable && workout.permission == .notDetermined }

    func askPermission() async {
        do { try await workout.requestPermission() } catch { Log.fail(.workout, "ask for Health", error) }
    }

    /// `wasCutOff`: see `StartRule`.
    func checkBeforeStart(_ device: DeviceStatus, canAsk: Bool, wasCutOff: Bool) async throws {
        guard sensor.isAvailable else { throw RecorderProblem.noMotionSensor }
        guard workout.isAvailable else { throw RecorderProblem.healthUnavailable }
        switch RecorderLimits.start.lack(battery: device.battery, isCharging: device.isCharging, freeBytes: device.freeBytes, wasCutOff: wasCutOff) {
        case .storage: throw RecorderProblem.storageLow
        case .battery: throw RecorderProblem.batteryLow
        case nil: break
        }
        if workout.permission == .notDetermined {
            guard canAsk else { throw RecorderProblem.healthNotAsked }
            do {
                try await workout.requestPermission()
            } catch {
                Log.fail(.workout, "ask for Health", error)
                throw RecorderProblem.healthDenied
            }
        }
        guard workout.permission == .sharingAuthorized else { throw RecorderProblem.healthDenied }
    }

    /// A recording that a crash or a kill cut off a moment ago.
    nonisolated static func interrupted(in store: SessionStore) async -> SessionInfo? {
        for info in (try? store.list()) ?? [] {
            guard var state = (try? store.read(RecordingState.self, RecordingState.fileName, session: info.sessionID)) ?? nil,
                  state.isOpen else { continue }
            let last = MotionChunkWriter.lastTime(directory: store.directory(info.sessionID))
            if state.shouldResume(lastT: last, unix: Date().timeIntervalSince1970) { return info }
            state.isOpen = false
            try? store.write(state, RecordingState.fileName, session: info.sessionID)
        }
        return nil
    }

    /// The workout of an interrupted recording that is not going on.
    func closeOrphan() async { await workout.closeOrphan() }

    // MARK: Recording

    /// Returns once samples arrive, with the marks set before an interruption. After an error, call `abandon`.
    /// `onChunkClosed`: also hears of the chunks from before an interruption.
    func begin(_ info: SessionInfo, resuming: Bool, onChunkClosed: @escaping @Sendable (MotionChunkInfo) -> Void,
               onProgress: @escaping @Sendable (RecordingProgress) -> Void,
               onFailure: @escaping @Sendable (RecorderProblem) -> Void) async throws -> [Double] {
        let pipeline: RecordingPipeline
        let clock: ClockAnchor
        let opening: SessionOpening
        let device = DeviceInfo.thisWatch(wrist: info.watchWrist)
        do {
            (pipeline, clock, opening) = try await Self.makePipeline(info, resuming: resuming, device: device, store: store, onChunkClosed: onChunkClosed,
                                                                     onProgress: onProgress) { error in
                Log.fail(.writer, "write samples", error)
                onFailure(.writing(error))
            }
        } catch let problem as RecorderProblem {
            throw problem
        } catch {
            Log.fail(.writer, "open the recording", error)
            throw RecorderProblem.writing(error)
        }
        self.pipeline = pipeline
        self.clock = clock
        self.opening = opening
        workout.onHeart = { [weak self] date, bpm in self?.addHeart(at: date, bpm: bpm) }
        workout.onEnergy = { [weak self] in self?.pipeline?.setEnergy($0) }
        workout.onDistance = { [weak self] in self?.pipeline?.setDistance($0) }
        do {
            try await workout.start(resuming: resuming)
        } catch {
            Log.fail(.workout, "start", error)
            throw RecorderProblem.workoutFailed
        }
        pipeline.start()
        sensor.start(into: pipeline.buffer)

        let deadline = Date().addingTimeInterval(RecorderLimits.firstSampleTimeout)
        while pipeline.buffer.receivedCount == 0, sensor.lastError == nil, Date() < deadline {
            try? await Task.sleep(for: .milliseconds(50))
        }
        if sensor.lastError != nil { throw RecorderProblem.motionRefused }
        if pipeline.buffer.receivedCount == 0 { throw RecorderProblem.noSamples }
        if workout.hasFailed { throw RecorderProblem.workoutFailed }
        // Only the racket arm feels the ball. The session does not wait for these samples and goes on without them.
        if info.measuresSwing { pipeline.catchJolts(with: accelerometer) { Log.fail(.sensor, "fast accelerometer", $0) } }
        return pipeline.earlierMarks
    }

    /// Not on the main actor, because it reads and creates files.
    private nonisolated static func makePipeline(_ info: SessionInfo, resuming: Bool, device: DeviceInfo, store: SessionStore,
                                                 onChunkClosed: @escaping @Sendable (MotionChunkInfo) -> Void,
                                                 onProgress: @escaping @Sendable (RecordingProgress) -> Void,
                                                 onFailure: @escaping @Sendable (Error) -> Void) async throws -> (RecordingPipeline, ClockAnchor, SessionOpening) {
        let (id, folder) = (info.sessionID, store.directory(info.sessionID))
        let (unix, uptime) = (Date().timeIntervalSince1970, ProcessInfo.processInfo.systemUptime)
        var clock = ClockAnchor(unix: unix, uptime: uptime)
        var shift = 0.0
        if resuming {
            guard let state = try store.read(RecordingState.self, RecordingState.fileName, session: id) else { throw RecorderProblem.alreadyRecorded }
            clock = state.clock
            shift = clock.shift(unix: unix, uptime: uptime)
            // New samples would lie before the old ones, and the writer would drop every one of them.
            if let last = MotionChunkWriter.lastTime(directory: folder), uptime + shift <= last { throw RecorderProblem.alreadyRecorded }
        }
        try store.write(info, SessionStore.File.session, session: id)
        Log.file.follow(folder)
        let writer = resuming
            ? try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: TennisConfig.sampleRate, device: device)
            : try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: TennisConfig.sampleRate, device: device)
        let opening = try SessionOpening(id, clock: clock, in: store)
        if resuming { Log.note(.writer, "goes on after \(writer.sampleCount) samples, clock shift \(shift)") }
        let pipeline = RecordingPipeline(writer: writer, timeShift: shift, onChunkClosed: onChunkClosed, onProgress: onProgress, onFailure: onFailure)
        return (pipeline, clock, opening)
    }

    /// Health gives real time and the samples count the seconds since the Watch started, so go back from now by the age of the reading.
    private func addHeart(at date: Date, bpm: Double) {
        pipeline?.addHeart(ProcessInfo.processInfo.systemUptime - Date().timeIntervalSince(date), bpm: bpm)
        live?.note(bpm: Int(bpm.rounded()))
        lastBPM = Int(bpm.rounded())
    }

    // MARK: Live

    /// Sends the wrist to the iPhone this often, or with `nil` no longer. Changes nothing about the recording.
    func setLive(_ every: LiveInterval?, session id: String, over link: PhoneLink) {
        if let every, let live { return live.set(every) }
        guard every != nil || live != nil else { return }
        guard let every, let pipeline, let clock else {
            live = nil
            pipeline?.stopLive()
            return
        }
        let sender = LiveSender(sessionID: id, clockOffset: clock.offset, every: every, link: link)
        if let lastBPM { sender.note(bpm: lastBPM) }
        live = sender
        pipeline.startLive { sender.add($0) }
    }

    /// This moment in session time, `nil` when nothing is recorded.
    var now: Double? { pipeline?.now }

    /// Returns the session time of the mark.
    func mark() -> Double? { pipeline?.mark(at: ProcessInfo.processInfo.systemUptime) }

    func listenForClaps(_ onChange: @escaping @Sendable (ClapListener.Rhythm) -> Void) { pipeline?.listenForClaps(onChange) }
    func stopListening() { pipeline?.stopListening() }

    var sensorError: Error? { sensor.lastError }

    // MARK: After

    /// Closes the files of the session and returns what is in them. The workout goes on until `endWorkout`, because the app may be suspended as soon as it is over.
    func finish(_ id: String, byPlayer: Bool) async throws -> RecordingProgress {
        // First, so that an app killed while it closes the files does not go on recording afterwards.
        do {
            if var state = try store.read(RecordingState.self, RecordingState.fileName, session: id) {
                state.isOpen = false
                if byPlayer { state.stoppedByPlayer = true }
                try store.write(state, RecordingState.fileName, session: id)
            }
        } catch {
            Log.fail(.writer, "note that the session is over", error)
        }
        await sensor.stop()
        guard let pipeline else { return RecordingProgress() }
        letGo()
        _ = try await pipeline.finish()
        return await pipeline.progress()
    }

    func endWorkout() async { await workout.stop() }

    /// Lets go of a recording that did not get under way.
    func abandon() async {
        // First, like in `finish`.
        do { try opening?.takeBack() } catch { Log.fail(.writer, "note that the session did not go on", error) }
        await sensor.stop()
        _ = try? await pipeline?.finish()
        letGo()
        workout.cancel()
    }

    private func letGo() {
        (pipeline, clock, opening, live, lastBPM) = (nil, nil, nil, nil, nil)
        (workout.onHeart, workout.onEnergy, workout.onDistance) = (nil, nil, nil)
    }
}
