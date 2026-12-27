import Foundation

/// Collects samples on the sensor's queue and hands them to the writer in batches. Appending never touches the disk.
public final class SampleBuffer: @unchecked Sendable {
    private let lock = NSLock()
    private var samples: [MotionSample] = []
    private var nextSeq: UInt32 = 0

    public init() { samples.reserveCapacity(256) }

    /// `quaternion` is (x, y, z, w) with any sign.
    public func append(t: Double, acc: Vec3, gyro: Vec3, gravity: Vec3, quaternion q: (Float, Float, Float, Float)) {
        // Sensor fusion removes a small bias, so a saturated axis reads slightly under the limit.
        let limit = Float(TennisConfig.gyroLimitDPS * 0.99 * .pi / 180)
        let saturated = abs(gyro.x) >= limit || abs(gyro.y) >= limit || abs(gyro.z) >= limit
        let sign: Float = q.3 < 0 ? -1 : 1
        lock.lock()
        defer { lock.unlock() }
        samples.append(MotionSample(t: t, seq: nextSeq, flags: saturated ? MotionSample.gyroLimitFlag : 0, acc: acc,
                                    gyro: gyro, gravity: gravity, quat: Vec3(x: sign * q.0, y: sign * q.1, z: sign * q.2)))
        nextSeq &+= 1
    }

    /// Samples received since the start, whether or not they were taken out.
    public var receivedCount: Int { lock.withLock { Int(nextSeq) } }

    public func drain() -> [MotionSample] {
        lock.withLock {
            let result = samples
            samples.removeAll(keepingCapacity: true)
            return result
        }
    }
}

public struct RecordingProgress: Equatable, Sendable {
    /// Samples safely on disk.
    public var sampleCount = 0
    /// Samples a second over the last few seconds of real time.
    public var rateHz = 0.0
    public var gapCount = 0
    /// Total length of the gaps.
    public var gapSeconds = 0.0
    /// Real time since the last batch that held a sample.
    public var secondsWithoutSamples = 0.0

    public init() {}
}

/// Owns the writer on one serial queue and flushes the buffer to disk once a second.
public final class RecordingPipeline: @unchecked Sendable {
    public let buffer = SampleBuffer()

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

    /// `onFailure` is called at most once; the caller should then stop the sensor and call `finish()`.
    public init(writer: MotionChunkWriter, interval: Double = 1, onProgress: @escaping @Sendable (RecordingProgress) -> Void,
                onFailure: @escaping @Sendable (Error) -> Void) {
        self.writer = writer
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
        }
    }

    public func mark(at t: Double) { queue.async { [self] in writer.addMark(t) } }

    /// Writes what is left and closes the recording. Stop the sensor first. If the last samples do not fit on the disk,
    /// everything before them is still closed properly.
    public func finish() async throws -> MotionManifest {
        try await withCheckedThrowingContinuation { continuation in
            queue.async { [self] in
                timer?.cancel()
                timer = nil
                unsaved += buffer.drain()
                try? writer.append(unsaved)
                unsaved = []
                continuation.resume(with: Result { try writer.finish() })
            }
        }
    }

    private func tick() {
        guard !hasFailed else { return }
        let batch = buffer.drain()
        unsaved += batch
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
        let now = ProcessInfo.processInfo.systemUptime
        if !batch.isEmpty { lastArrival = now }
        let received = buffer.receivedCount
        history.append((now, received))
        if history.count > 6 { history.removeFirst(history.count - 6) }
        var progress = RecordingProgress()
        progress.sampleCount = writer.sampleCount
        progress.gapCount = writer.gaps.count
        progress.gapSeconds = writer.gaps.reduce(0) { $0 + $1.seconds }
        progress.secondsWithoutSamples = now - lastArrival
        if let first = history.first, now > first.time {
            progress.rateHz = Double(received - first.count) / (now - first.time)
        }
        onProgress(progress)
    }
}
