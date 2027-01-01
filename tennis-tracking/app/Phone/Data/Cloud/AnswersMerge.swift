import Foundation
import TennisCore

/// The one row of answers on the server, shared by every phone of the account.
struct CloudAnswers: Equatable, Sendable {
    let hash: String
    /// `nil` when this app cannot read it.
    let data: WebAnswers?
}

extension WebAnswers {
    /// What the row becomes when this phone has `mine` to say (docs/SPEC.md, section 8). `told`: what this phone said before, so a value of
    /// the row that is in there is its own and may go. `hasAll`: the server holds no session that `mine` was not counted from.
    static func merged(_ mine: WebAnswers?, into theirs: WebAnswers?, told: [WebAnswers], hasAll: Bool) -> WebAnswers? {
        guard var result = mine ?? (hasAll ? nil : theirs) else { return nil }
        guard let theirs else { return result }
        let toldTrials = told.flatMap(\.trials)
        guard let mine else {
            // No stroke is left here: only its trials can be taken back, there are no other numbers to put in place of its own.
            result.trials.removeAll { toldTrials.contains($0) }
            return result
        }
        if !hasAll {
            if theirs.miss.available > mine.miss.available, !told.contains(where: { $0.miss == theirs.miss }) { result.miss = theirs.miss }
            if theirs.fatigue.available > mine.fatigue.available, !told.contains(where: { $0.fatigue == theirs.fatigue }) { result.fatigue = theirs.fatigue }
        }
        var trials = Dictionary(mine.trials.map { ($0.trialID, $0) }, uniquingKeysWith: { $1 })
        for trial in theirs.trials where !toldTrials.contains(trial) {
            if let own = trials[trial.trialID], hasAll || own.blocksDone >= trial.blocksDone { continue }
            trials[trial.trialID] = trial
        }
        result.trials = trials.values.sorted { $0.trialID < $1.trialID }
        if mine.hrMaxBpm == nil, !told.contains(where: { $0.hrMaxBpm == theirs.hrMaxBpm }) { result.hrMaxBpm = theirs.hrMaxBpm }
        return result
    }
}
