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
    private var history: [(time: Double, count: Int)] = []
    private var lastArrival = 0.0
    private var hasFailed = false
    private var swings = SwingCounter()
    /// Swings from before the recording was interrupted, `nil` until they are counted.
    private var earlierSwings: [Double]? = []
    private var claps: ClapWait?

    /// Marks set before the recording was interrupted, in session time.
    public let earlierMarks: [Double]

    /// `onFailure` is called at most once; the caller should then stop the sensor and call `finish()`.
    public init(writer: MotionChunkWriter, timeShift: Double = 0, interval: Double = 1, onProgress: @escaping @Sendable (RecordingProgress) -> Void,
                onFailure: @escaping @Sendable (Error) -> Void) {
        self.writer = writer
        earlierMarks = writer.marks
        buffer = SampleBuffer(firstSeq: writer.nextSeq, timeShift: timeShift)
        self.interval = interval
        self.onProgress = onProgress
        self.onFailure = onFailure
    }

    deinit { timer?.cancel() }

    public func start() {
        queue.async { [self] in
            guard timer == nil else { return }
            let now = ProcessInfo.processInfo.systemUptime
            lastArrival = now
            history = [(now, 0)]
            let timer = DispatchSource.makeTimerSource(queue: queue)
            timer.schedule(deadline: .now() + interval, repeating: interval, leeway: .milliseconds(50))
            timer.setEventHandler { [weak self] in self?.tick() }
            timer.resume()
            self.timer = timer
            countEarlierSwings()
        }
    }

    /// The time in the session for a time of the sensor, like the ones given to `buffer`.
    public func sessionTime(_ t: Double) -> Double { t + buffer.timeShift }

    /// `t` is a time of the sensor. Returns the session time of the mark.
    @discardableResult
    public func mark(at t: Double) -> Double {
        let time = sessionTime(t)
        queue.async { [self] in writer.addMark(time) }
        return time
    }

    /// Tells `onChange` how much of the rhythm was felt, until `stopListening`. A dot that lights up a second after its clap would only confuse,
    /// so meanwhile the samples are looked at more often.
    public func listenForClaps(_ onChange: @escaping @Sendable (ClapListener.Rhythm) -> Void) {
        queue.async { [self] in
            // Whatever moved before belongs to the press of Start.
            take()
            let timer = DispatchSource.makeTimerSource(queue: queue)
            timer.schedule(deadline: .now() + ClapWait.interval, repeating: ClapWait.interval, leeway: .milliseconds(10))
            timer.setEventHandler { [weak self] in self?.take() }
            claps = ClapWait(timer: timer, onChange: onChange)
            timer.resume()
        }
    }

    public func stopListening() { queue.async { [self] in claps = nil } }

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
                try? writer.append(unsaved)
                unsaved = []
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
        history.append((ProcessInfo.processInfo.systemUptime, buffer.receivedCount))
        if history.count > 6 { history.removeFirst(history.count - 6) }
        onProgress(currentProgress())
    }

    /// Moves new samples from the sensor's side to this one, where there is time to look at them.
    private func take() {
        let batch = buffer.drain()
        guard !batch.isEmpty else { return }
        lastArrival = ProcessInfo.processInfo.systemUptime
        unsaved += batch
        swings.add(batch)
        claps?.add(batch)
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

/// While the three claps are waited for: the listener and its timer, which stops with it.
private final class ClapWait {
    static let interval = 0.1

    private let timer: DispatchSourceTimer
    private let onChange: @Sendable (ClapListener.Rhythm) -> Void
    private var listener = ClapListener()
    private var told = ClapListener.Rhythm()

    init(timer: DispatchSourceTimer, onChange: @escaping @Sendable (ClapListener.Rhythm) -> Void) {
        self.timer = timer
        self.onChange = onChange
    }

    deinit { timer.cancel() }

    func add(_ samples: [MotionSample]) {
        listener.add(samples)
        guard listener.rhythm != told else { return }
        told = listener.rhythm
        onChange(told)
    }
}
