import TennisCore
import UIKit

extension DeviceInfo {
    /// This iPhone as the camera of a session.
    @MainActor
    static func thisPhone(id: String) -> DeviceInfo {
        let device = UIDevice.current
        return iPhone(id: id, model: Device.model, os: "\(device.systemName) \(device.systemVersion)", videoHeight: FilmSettings.height,
                      frameRate: Double(FilmSettings.framesPerSecond), audioRate: FilmSettings.audioRate)
    }
}
