import CoreMotion
import Foundation
import TennisCore

/// Feels ten times a second whether the phone stands still.
final class MotionWatch: @unchecked Sendable {
    // An app must have only one motion manager.
    private let manager = CMMotionManager()
    private let queue: OperationQueue = {
        let queue = OperationQueue()
        queue.name = "tennis.stillness"
        queue.maxConcurrentOperationCount = 1
        queue.qualityOfService = .utility
        return queue
    }()
    private let lock = NSLock()
    private var felt = CameraStillness()
    private var ahead = 0.0

    /// `nil` when the phone cannot feel it, as on the simulator.
    var stillness: CameraStillness? { manager.isDeviceMotionAvailable ? lock.withLock { felt } : nil }

    /// Also when it cannot tell, or is not asked to feel now.
    var isStill: Bool {
        guard manager.isDeviceMotionActive else { return true }
        return lock.withLock { felt.isCalm(at: ProcessInfo.processInfo.systemUptime + ahead) }
    }

    /// `ahead`: what the clock of the film shows more than the time since the phone was switched on.
    func start(ahead: Double) {
        guard manager.isDeviceMotionAvailable, !manager.isDeviceMotionActive else { return }
        lock.withLock { self.ahead = ahead }
        manager.deviceMotionUpdateInterval = 0.1
        manager.startDeviceMotionUpdates(to: queue) { [weak self] motion, _ in
            guard let self, let motion else { return }
            let (gravity, turning) = (motion.gravity, motion.rotationRate)
            let speed = (turning.x * turning.x + turning.y * turning.y + turning.z * turning.z).squareRoot() * 180 / .pi
            self.lock.withLock {
                self.felt.add(gravity: Vec3(x: Float(gravity.x), y: Float(gravity.y), z: Float(gravity.z)), turning: speed, at: motion.timestamp + ahead)
            }
        }
    }

    func stop() {
        manager.stopDeviceMotionUpdates()
        lock.withLock { felt.pause() }
    }

    func trust(upTo time: Double) { lock.withLock { felt.trust(upTo: time) } }

    /// For another place of the phone.
    func forget() { lock.withLock { felt = CameraStillness() } }
}
