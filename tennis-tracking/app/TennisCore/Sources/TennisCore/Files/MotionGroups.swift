/// The four groups of numbers in a motion sample; in a file, the set of groups that are not there.
/// In memory an absent group is zero, so whoever reads it must ask `MotionFile.Header.absent` first.
public struct MotionGroups: OptionSet, Hashable, Sendable {
    public let rawValue: UInt16
    public init(rawValue: UInt16) { self.rawValue = rawValue }

    public static let acc = MotionGroups(rawValue: 1)
    public static let gyro = MotionGroups(rawValue: 2)
    public static let gravity = MotionGroups(rawValue: 4)
    public static let quat = MotionGroups(rawValue: 8)
    static let all: MotionGroups = [.acc, .gyro, .gravity, .quat]
}
