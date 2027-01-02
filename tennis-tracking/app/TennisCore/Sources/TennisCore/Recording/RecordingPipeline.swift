import Foundation

/// Owns the writer on one serial queue and flushes the buffer to disk once a second.
public final class RecordingPipeline: @unchecked Sendable {
    public let buffer: SampleBuffer

    private let queue = DispatchQueue(label: "tennis.recording.writer", qos: .userInitiated)
    private let writer: MotionChunkWriter
    private let interval: Double
    private let onProgress: @Sendable (RecordingProgress) -> Void
    private let onFailure: @Sendable (Error) -> Void

    // Touched only on `queue`.
    private var timer: DispatchSourceTimer?
    private var unsaved: [MotionSample] = []
    /// Empty until the first sample: the sensor needs a moment, and that is no lack of samples.
    private var history: [(time: Double, count: Int)] = []
    private var lastArrival = 0.0
    private var hasFailed = false
    private var swings = SwingCounter()
    /// Swings from before the recording was interrupted, `nil` until they are counted.
    private var earlierSwings: [Double]? = []
    private var claps: QuickLook?
    private var live: QuickLook?
    private var fast: FastAccelerometer?
    private var jolts = JoltCatcher()
    private var onJoltFailure: @Sendable (Error) -> Void = { _ in }
    private let onChunkClosed: @Sendable (MotionChunkInfo) -> Void

    /// Marks set before the recording was interrupted, in session time.
    public let earlierMarks: [Double]

    /// `onFailure` is called at most once; the caller should then stop the sensor and call `finish()`.
    /// `onChunkClosed` hears of every chunk that can be sent while recording: after `start` of the ones from before an interruption,
    /// then of each new one. The last one goes with the manifest, after `finish()`.
    public init(writer: MotionChunkWriter, timeShift: Double = 0, interval: Double = 1,
                onChunkClosed: @escaping @Sendable (MotionChunkInfo) -> Void = { _ in }, onProgress: @escaping @Sendable (RecordingProgress) -> Void,
                onFailure: @escaping @Sendable (Error) -> Void) {
        self.writer = writer
        earlierMarks = writer.marks
        buffer = SampleBuffer(firstSeq: writer.nextSeq, timeShift: timeShift)
        self.interval = interval
        self.onChunkClosed = onChunkClosed
        self.onProgress = onProgress
        self.onFailure = onFailure
    }

    deinit { timer?.cancel() }

    public func start() {
        queue.async { [self] in
            guard timer == nil else { return }
            lastArrival = ProcessInfo.processInfo.systemUptime
            let timer = DispatchSource.makeTimerSource(queue: queue)
            timer.schedule(deadline: .now() + interval, repeating: interval, leeway: .milliseconds(50))
            timer.setEventHandler { [weak self] in self?.tick() }
            timer.resume()
            self.timer = timer
            countEarlierSwings()
            writer.chunks.forEach(onChunkClosed)
            writer.onChunkClosed = onChunkClosed
        }
    }

    /// This moment in session time. It goes on while the sensor stands still: whatever is told as so long ago would seem to move otherwise.
    public var now: Double { sessionTime(ProcessInfo.processInfo.systemUptime) }

    /// The time in the session for a time of the sensor, like the ones given to `buffer`.
    public func sessionTime(_ t: Double) -> Double { t + buffer.timeShift }

    /// `t` is a time of the sensor. Returns the session time of the mark.
    @discardableResult
    public func mark(at t: Double) -> Double {
        let time = sessionTime(t)
        queue.async { [self] in writer.addMark(time) }
        return time
    }

    /// The heart rate at a time of the sensor. On disk before this queue does anything else.
    public func addHeart(_ t: Double, bpm: Double) {
        let time = sessionTime(t)
        queue.async { [self] in writer.addHeart(time, bpm: bpm) }
    }

    /// Active energy, as the workout counts it.
    public func setEnergy(_ kcal: Double) { queue.async { [self] in writer.setEnergy(kcal) } }
    /// Metres on foot, as the workout counts them.
    public func setDistance(_ metres: Double) { queue.async { [self] in writer.setDistance(metres) } }

    /// Tells `onChange` how much of the rhythm was felt, until `stopListening`. A dot that lights up a second after its clap would only confuse,
    /// so meanwhile the samples are looked at more often.
    public func listenForClaps(_ onChange: @escaping @Sendable (ClapListener.Rhythm) -> Void) {
        queue.async { [self] in
            // Whatever moved before belongs to the press of Start.
            take()
            var listener = ClapListener()
            var told = ClapListener.Rhythm()
            claps = look(every: 0.1) { batch in
                listener.add(batch)
                guard listener.rhythm != told else { return }
                told = listener.rhythm
                onChange(told)
            }
        }
    }

    public func stopListening() { queue.async { [self] in claps = nil } }

    /// Hands every new sample to `onSamples` five times a second, until `stopLive`. It gets a copy: the recording does not depend on it.
    public func startLive(_ onSamples: @escaping @Sendable ([MotionSample]) -> Void) {
        queue.async { [self] in
            take()
            live = look(every: 0.2, onSamples)
        }
    }

    public func stopLive() { queue.async { [self] in live = nil } }

    /// Also keeps the faster samples around every swing, in a file of their own. The recording does not depend on them: a device without
    /// such a sensor, or one that fails, leaves them out. `onFailure` is called at most once.
    public func catchJolts(with sensor: FastAccelerometer, onFailure: @escaping @Sendable (Error) -> Void) {
        guard sensor.isSupported else { return }
        queue.async { [self] in
            guard fast == nil else { return }
            fast = sensor
            onJoltFailure = onFailure
            sensor.start { [weak self] batch in
                guard let self else { return }
                let batch = batch.map { FastSample(t: self.sessionTime($0.t), force: $0.force) }
                self.queue.async { if self.fast != nil { self.jolts.add(batch) } }
            } onFailure: { [weak self] error in
                self?.queue.async { [weak self] in self?.loseJolts(error) }
            }
        }
    }

    private func keepJolts(until: Double?) {
        guard fast != nil, let until else { return }
        do { try writer.append(jolts.cut(swings.times, until: until)) } catch { loseJolts(error) }
    }

    /// What is on disk stays.
    private func loseJolts(_ error: Error) {
        guard fast != nil else { return }
        fast?.stop()
        fast = nil
        onJoltFailure(error)
    }

    /// Takes the samples more often than once a second for as long as the result is kept.
    private func look(every seconds: Double, _ onSamples: @escaping ([MotionSample]) -> Void) -> QuickLook {
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now() + seconds, repeating: seconds, leeway: .milliseconds(10))
        timer.setEventHandler { [weak self] in self?.take() }
        timer.resume()
        return QuickLook(timer: timer, onSamples: onSamples)
    }

    /// How the recording stands at this moment.
    public func progress() async -> RecordingProgress {
        await withCheckedContinuation { continuation in
            queue.async { [self] in continuation.resume(returning: currentProgress()) }
        }
    }

    /// Writes what is left and closes the recording. Stop the sensor first. If the last samples do not fit on the disk,
    /// everything before them is still closed properly.
    public func finish() async throws -> MotionManifest {
        try await withCheckedThrowingContinuation { continuation in
            queue.async { [self] in
                timer?.cancel()
                timer = nil
                claps = nil
                take()
                live = nil
                try? writer.append(unsaved)
                unsaved = []
                keepJolts(until: .infinity)
                fast?.stop()
                fast = nil
                continuation.resume(with: Result { try writer.finish() })
            }
        }
    }

    private func tick() {
        guard !hasFailed else { return }
        take()
        do {
            // After a partial write the same samples may be offered again; the writer skips what it already has.
            try writer.append(unsaved)
            unsaved.removeAll(keepingCapacity: true)
        } catch {
            hasFailed = true
            timer?.cancel()
            timer = nil
            onFailure(error)
            return
        }
        keepJolts(until: swings.knownUntil)
        if !history.isEmpty { history.append((ProcessInfo.processInfo.systemUptime, buffer.receivedCount)) }
        if history.count > 6 { history.removeFirst(history.count - 6) }
        onProgress(currentProgress())
    }

    /// Moves new samples from the sensor's side to this one, where there is time to look at them.
    private func take() {
        let batch = buffer.drain()
        guard let first = batch.first, let last = batch.last else { return }
        lastArrival = ProcessInfo.processInfo.systemUptime
        if history.isEmpty { history = [(lastArrival - max(0, last.t - first.t), 1)] }
        unsaved += batch
        swings.add(batch)
        claps?.onSamples(batch)
        live?.onSamples(batch)
    }

    private func currentProgress() -> RecordingProgress {
        var progress = RecordingProgress()
        progress.sampleCount = writer.sampleCount
        progress.gapCount = writer.gaps.count
        progress.gapSeconds = writer.gaps.reduce(0) { $0 + $1.seconds }
        progress.secondsWithoutSamples = ProcessInfo.processInfo.systemUptime - lastArrival
        if let first = history.first, let last = history.last, last.time > first.time {
            progress.rateHz = Double(last.count - first.count) / (last.time - first.time)
        }
        progress.firstT = writer.firstT
        progress.lastT = writer.lastT
        progress.swings = (earlierSwings ?? []) + swings.times
        progress.swingsUntil = swings.knownUntil
        progress.knowsAllSwings = earlierSwings != nil
        return progress
    }

    /// Goes through the files of an interrupted recording once more. New samples are written meanwhile.
    private func countEarlierSwings() {
        let files = writer.closedFiles
        guard !files.isEmpty else { return }
        earlierSwings = nil
        DispatchQueue.global(qos: .utility).async { [weak self] in
            let times = SwingCounter.times(in: files)
            self?.queue.async { [weak self] in self?.earlierSwings = times }
        }
    }
}

/// Somebody who wants the samples sooner, and the timer that stops with it.
private final class QuickLook {
    let onSamples: ([MotionSample]) -> Void
    private let timer: DispatchSourceTimer

    init(timer: DispatchSourceTimer, onSamples: @escaping ([MotionSample]) -> Void) {
        self.timer = timer
        self.onSamples = onSamples
    }

    deinit { timer.cancel() }
}
