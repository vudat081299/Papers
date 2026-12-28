import TennisCore

/// One block of a trial, for a player on the court. Says how to play, never how the trial is going.
struct TrialTurn: Equatable, Sendable {
    let cue: BlockCue
    /// "Cách cũ" or "Cách mới"; `nil` when this is the last block.
    var next: String?

    var place: String { "Lượt \(cue.number) trên \(cue.total)" }
    var heading: String { (cue.isRunning ? "Đang đánh lượt \(cue.number) trên \(cue.total)" : place) + ", \(cue.strokes) cú" }
    var button: String { cue.isRunning ? "Xong lượt" : "Bắt đầu lượt" }
    var action: CaptureAction { cue.isRunning ? .finishBlock : .beginBlock }
    var hint: String { "Đủ \(cue.strokes) cú thì bấm Xong lượt, ở đây hay trên Watch." }
    var nextText: String { next.map { "Lượt kế: \($0)" } ?? "Đây là lượt cuối" }
}

/// What one film brought to a trial.
struct PlayedTrial: Equatable, Sendable {
    let id: String
    let name: String
    /// Blocks in this film.
    let played: Int
    let left: Int

    /// `nil` when no block was finished.
    var text: String? {
        guard played > 0 else { return nil }
        let wait = left > 0 ? "Còn \(left) lượt nữa. Chơi đủ và chấm xong thì có kết quả, xem sớm dễ đoán sai." : "Đã chơi đủ lượt. Chấm xong các cú thì có kết quả."
        return "Buổi này xong \(played) lượt. " + wait
    }
}
