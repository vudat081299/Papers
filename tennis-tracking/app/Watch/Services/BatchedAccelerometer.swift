import CoreMotion
import Foundation
import TennisCore

/// 800 samples a second, one batch each second, on Apple Watch Series 8, Ultra and later, and only while a workout runs.
/// On the same clock as the device motion.
final class BatchedAccelerometer: FastAccelerometer, @unchecked Sendable {
    private lazy var manager = CMBatchedSensorManager()

    var isSupported: Bool { CMBatchedSensorManager.isAccelerometerSupported }

    func start(onSamples: @escaping @Sendable ([FastSample]) -> Void, onFailure: @escaping @Sendable (Error) -> Void) {
        manager.startAccelerometerUpdates { batch, error in
            if let batch {
                onSamples(batch.map { FastSample(t: $0.timestamp, force: Vec3(x: Float($0.acceleration.x), y: Float($0.acceleration.y), z: Float($0.acceleration.z))) })
            } else if let error {
                onFailure(error)
            }
        }
    }

    func stop() { manager.stopAccelerometerUpdates() }
}
