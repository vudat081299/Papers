import CoreMotion
import Foundation
import TennisCore

/// Device motion at 100 Hz on its own queue. The handler only appends to the buffer.
final class MotionSensor: @unchecked Sendable {
    // An app must have only one motion manager.
    private let manager = CMMotionManager()
    private let queue: OperationQueue = {
        let queue = OperationQueue()
        queue.name = "tennis.motion"
        queue.maxConcurrentOperationCount = 1
        queue.qualityOfService = .userInitiated
        return queue
    }()
    private let lock = NSLock()
    private var failure: Error?

    #if targetEnvironment(simulator)
    private var pretend: DispatchSourceTimer?
    #endif

    var isAvailable: Bool { Rehearsal.isOn || manager.isDeviceMotionAvailable }
    var lastError: Error? { lock.withLock { failure } }

    /// Time of the newest sample, on the clock of the samples.
    var now: Double { manager.deviceMotion?.timestamp ?? ProcessInfo.processInfo.systemUptime }

    func start(into buffer: SampleBuffer) {
        lock.withLock { failure = nil }
        #if targetEnvironment(simulator)
        if Rehearsal.isOn { return pretendMotion(into: buffer) }
        #endif
        manager.deviceMotionUpdateInterval = 1 / TennisConfig.sampleRate
        manager.startDeviceMotionUpdates(to: queue) { [weak self] motion, error in
            guard let motion else {
                // The same error can come a hundred times a second.
                if let error, let self, self.lock.withLock({ () -> Bool in
                    defer { self.failure = error }
                    return self.failure == nil
                }) { Log.fail(.sensor, "device motion", error) }
                return
            }
            let a = motion.userAcceleration
            let r = motion.rotationRate
            let g = motion.gravity
            let q = motion.attitude.quaternion
            buffer.append(t: motion.timestamp,
                          acc: Vec3(x: Float(a.x), y: Float(a.y), z: Float(a.z)),
                          gyro: Vec3(x: Float(r.x), y: Float(r.y), z: Float(r.z)),
                          gravity: Vec3(x: Float(g.x), y: Float(g.y), z: Float(g.z)),
                          quaternion: (Float(q.x), Float(q.y), Float(q.z), Float(q.w)))
        }
    }

    /// Returns once every sample already delivered is in the buffer.
    func stop() async {
        manager.stopDeviceMotionUpdates()
        #if targetEnvironment(simulator)
        pretend?.cancel()
        pretend = nil
        #endif
        await withCheckedContinuation { continuation in
            queue.addBarrierBlock { continuation.resume() }
        }
    }

    #if targetEnvironment(simulator)
    /// A swing every four seconds. Each tick hands over every sample due by then, so a late tick leaves no gap.
    private func pretendMotion(into buffer: SampleBuffer) {
        let first = ProcessInfo.processInfo.systemUptime
        var sent = 0
        let timer = DispatchSource.makeTimerSource(queue: DispatchQueue(label: "tennis.pretend"))
        timer.schedule(deadline: .now(), repeating: .milliseconds(50))
        timer.setEventHandler {
            let due = Int((ProcessInfo.processInfo.systemUptime - first) * TennisConfig.sampleRate)
            while sent <= due {
                let t = Double(sent) / TennisConfig.sampleRate
                let swing = Float(exp(-pow((t.truncatingRemainder(dividingBy: 4) - 2) / 0.12, 2)))
                buffer.append(t: first + t, acc: Vec3(x: 3 * swing, y: 0, z: 0), gyro: Vec3(x: 0, y: 2 * swing, z: 18 * swing),
                              gravity: Vec3(x: 0, y: 0, z: -1), quaternion: (0, 0, 0, 1))
                sent += 1
            }
        }
        pretend = timer
        timer.resume()
    }
    #endif
}
