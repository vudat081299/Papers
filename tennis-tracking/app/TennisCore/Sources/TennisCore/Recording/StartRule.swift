/// What the Watch needs before it records.
public struct StartRule: Equatable, Sendable {
    public enum Lack: Equatable, Sendable { case storage, battery }

    /// 0–1.
    let minBattery: Double
    let minFreeBytes: Int64
    let minFreeBytesAfterCut: Int64

    public init(minBattery: Double, minFreeBytes: Int64, minFreeBytesAfterCut: Int64) {
        self.minBattery = minBattery; self.minFreeBytes = minFreeBytes; self.minFreeBytesAfterCut = minFreeBytesAfterCut
    }

    /// `battery`, `freeBytes`: `nil` when the system does not say. `wasCutOff`: the app was closed in the middle of this recording.
    /// It goes on for as long as it would have without that, so the battery does not count.
    public func lack(battery: Double?, isCharging: Bool, freeBytes: Int64?, wasCutOff: Bool) -> Lack? {
        if let freeBytes, freeBytes < (wasCutOff ? minFreeBytesAfterCut : minFreeBytes) { return .storage }
        if let battery, battery < minBattery, !isCharging, !wasCutOff { return .battery }
        return nil
    }
}
