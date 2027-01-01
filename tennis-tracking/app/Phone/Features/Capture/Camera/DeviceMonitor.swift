import Foundation
import Observation
import UIKit

/// Heat, battery and free space, read every few seconds while the camera is open.
@MainActor
@Observable
final class DeviceMonitor {
    private(set) var conditions = CaptureConditions()
    /// Of the film that is being made, or that Start would make.
    var framesPerSecond = 60 { didSet { conditions.framesPerSecond = framesPerSecond } }
    @ObservationIgnored private var task: Task<Void, Never>?

    var verdict: CaptureSafety.Verdict { CaptureSafety.evaluate(conditions) }

    func start(every seconds: Double = 5, onChange: @escaping @MainActor (CaptureSafety.Verdict) -> Void) {
        UIDevice.current.isBatteryMonitoringEnabled = true
        task?.cancel()
        task = Task { [weak self] in
            while !Task.isCancelled {
                guard let self else { return }
                self.conditions = Self.read(framesPerSecond: self.framesPerSecond)
                onChange(self.verdict)
                try? await Task.sleep(for: .seconds(seconds))
            }
        }
    }

    func stop() {
        task?.cancel()
        task = nil
        UIDevice.current.isBatteryMonitoringEnabled = false
    }

    private static func read(framesPerSecond: Int) -> CaptureConditions {
        let device = UIDevice.current
        let heat: CaptureConditions.Heat
        switch ProcessInfo.processInfo.thermalState {
        case .nominal: heat = .normal
        case .fair: heat = .warm
        case .serious: heat = .hot
        case .critical: heat = .critical
        @unknown default: heat = .warm
        }
        return CaptureConditions(heat: heat, battery: device.batteryLevel >= 0 ? Double(device.batteryLevel) : nil,
                                 isCharging: device.batteryState == .charging || device.batteryState == .full, freeBytes: Device.freeBytes,
                                 framesPerSecond: framesPerSecond)
    }
}
