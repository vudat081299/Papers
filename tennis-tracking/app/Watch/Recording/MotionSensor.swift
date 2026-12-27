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

    var isAvailable: Bool { manager.isDeviceMotionAvailable }
    var lastError: Error? { lock.withLock { failure } }

    /// Time of the newest sample, on the clock of the samples.
    var now: Double { manager.deviceMotion?.timestamp ?? ProcessInfo.processInfo.systemUptime }

    func start(into buffer: SampleBuffer) {
        lock.withLock { failure = nil }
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
        await withCheckedContinuation { continuation in
            queue.addBarrierBlock { continuation.resume() }
        }
    }
}
