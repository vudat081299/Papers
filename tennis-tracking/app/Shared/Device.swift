import Foundation

/// What both apps ask about the machine they run on.
enum Device {
    /// Hardware name such as "iPhone16,1" or "Watch7,5": cameras and sensor ranges differ between models.
    static let model: String = {
        var system = utsname()
        uname(&system)
        return withUnsafeBytes(of: &system.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) }
    }()

    /// Room for new recordings; `nil` when the system does not say.
    static var freeBytes: Int64? {
        #if os(iOS)
        // Counts what iOS clears away by itself for a recording. The simulator answers 0.
        let home = URL(fileURLWithPath: NSHomeDirectory())
        let room = try? home.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage
        if let room, room > 0 { return room }
        #endif
        let disk = try? FileManager.default.attributesOfFileSystem(forPath: NSHomeDirectory())
        return (disk?[.systemFreeSize] as? NSNumber)?.int64Value
    }
}
