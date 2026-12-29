import Foundation

/// What comes beside the samples: the device, the heart rate and the energy. They reach the manifest only when the recording is closed,
/// so `MotionChunkWriter` keeps a copy in `vitals.partial.json` meanwhile.
public struct SessionVitals: Codable, Equatable, Sendable {
    public private(set) var device: DeviceInfo?
    public private(set) var heart: [HeartReading] = []
    public private(set) var energyKcal: Double?
    /// The last number of the workout, and what the workouts before it had counted.
    private var workoutKcal = 0.0
    private var earlierKcal = 0.0

    init(device: DeviceInfo?) { self.device = device }

    init(_ manifest: MotionManifest) {
        device = manifest.device
        heart = manifest.heart ?? []
        energyKcal = manifest.energyKcal
        workoutKcal = manifest.energyKcal ?? 0
    }

    /// The device as it is after a break. What it measured before stays listed.
    mutating func use(_ device: DeviceInfo) {
        self.device = device
        if !heart.isEmpty { self.device = device.adding(.heartRate) }
        if energyKcal != nil { self.device = self.device?.adding(.energy) }
    }

    /// `false` when there is nothing new in it.
    mutating func addHeart(_ t: Double, bpm: Double) -> Bool {
        guard t.isFinite, heart.last.map({ t > $0.t }) ?? true, let bpm = Int(exactly: bpm.rounded()), bpm > 0 else { return false }
        heart.append(HeartReading(t: t, bpm: bpm))
        device = device?.adding(.heartRate)
        return true
    }

    mutating func setEnergy(_ kcal: Double) -> Bool {
        guard kcal.isFinite, kcal >= 0, kcal != workoutKcal || energyKcal == nil else { return false }
        if kcal < workoutKcal { earlierKcal += workoutKcal }
        workoutKcal = kcal
        energyKcal = earlierKcal + kcal
        device = device?.adding(.energy)
        return true
    }

    func fill(_ manifest: inout MotionManifest) {
        manifest.device = device
        // An empty list says "measured, but nothing arrived"; no list says "not measured".
        manifest.heart = heart.isEmpty && device?.measures(.heartRate) != true ? nil : heart
        manifest.energyKcal = energyKcal
    }

    enum CodingKeys: String, CodingKey {
        case device, heart, energyKcal = "energy_kcal", workoutKcal = "workout_kcal", earlierKcal = "earlier_kcal"
    }

    // MARK: On disk

    static func file(in folder: URL) -> URL { folder.appendingPathComponent("vitals.partial.json") }
    static func saved(in folder: URL) -> SessionVitals? { try? TennisJSON.read(Self.self, from: file(in: folder)) }
    func save(in folder: URL) throws { try TennisJSON.write(self, to: Self.file(in: folder)) }
}
