import Foundation

/// Where a trial stands and what there is to show or to do.
enum TrialStage: Equatable, Sendable {
    /// Its sessions are being read.
    case reading
    /// `next`: the place of the next block in the order.
    case playing(next: Int, TrialProgress)
    /// Every block is played, but not every one can be counted yet.
    case unfinished(TrialProgress)
    case over(TrialResult)

    /// `progress`: `nil` until the sessions are read.
    init(_ trial: Trial, _ progress: TrialProgress?) {
        guard let progress else { self = .reading; return }
        if let result = progress.result {
            self = .over(TrialResult(answer: TrialAnswer(result, unverified: progress.unverifiedSessions, change: trial.change),
                                     dots: BlockDots(result.blocks, strokesPerBlock: trial.strokesPerBlock), unverifiedSessions: progress.unverifiedSessions))
        } else if let next = trial.nextIndex {
            self = .playing(next: next, progress)
        } else {
            self = .unfinished(progress)
        }
    }

    var isOver: Bool { if case .over = self { return true } else { return false } }
}

struct TrialResult: Equatable, Sendable {
    let answer: TrialAnswer
    let dots: BlockDots
    let unverifiedSessions: Int
}
