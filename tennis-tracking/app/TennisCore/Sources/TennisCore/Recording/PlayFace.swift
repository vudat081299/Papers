/// What the first page of the Watch shows during play.
public enum PlayFace: Equatable, Sendable {
    case marked, claps, block, alarm, playing

    /// An alarm during a block colours the block and leaves its button on screen.
    public init(isJustMarked: Bool, isListening: Bool, hasBlock: Bool, issues: [RecordingIssue]) {
        if isJustMarked {
            self = .marked
        } else if isListening {
            self = .claps
        } else if hasBlock {
            self = .block
        } else {
            self = issues.contains(where: \.isAlarm) ? .alarm : .playing
        }
    }

    /// Something else needs the screen more than the claps do. A block that has not begun can wait for them, because a trial needs both clocks to match;
    /// so can a low battery, which was said before Start.
    public static func endsClaps(block: BlockCue?, issues: [RecordingIssue]) -> Bool {
        block?.isRunning == true || issues.contains { $0.isAlarm && $0 != .batteryLow }
    }
}
