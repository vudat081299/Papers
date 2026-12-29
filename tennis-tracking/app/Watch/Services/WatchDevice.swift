import Foundation
import TennisCore
import WatchKit

extension DeviceInfo {
    /// This Watch, for the manifest. Health does not say whether the heart rate may be read; the first reading adds that channel.
    @MainActor
    static func thisWatch(wrist: Hand, defaults: UserDefaults = .standard) -> DeviceInfo {
        let device = WKInterfaceDevice.current()
        return appleWatch(id: installID(in: defaults), model: Device.model, os: "\(device.systemName) \(device.systemVersion)", wrist: wrist, readsHeart: false)
    }

    private static func installID(in defaults: UserDefaults) -> String {
        let key = "device_id"
        if let known = defaults.string(forKey: key) { return known }
        let id = UUID().uuidString.lowercased()
        defaults.set(id, forKey: key)
        return id
    }
}
