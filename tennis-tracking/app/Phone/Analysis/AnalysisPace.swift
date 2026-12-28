import Foundation

/// How long the rest of a step will take, from how fast it has really gone since the app began or resumed it.
struct AnalysisPace: Equatable, Sendable {
    /// Before this the speed says little.
    static let minimumSeconds = 8.0
    static let minimumShare = 0.02

    private struct Start: Equatable, Sendable {
        var step: AnalysisStep
        var share: Double
        var time: Date
    }

    private var start: Start?
    private(set) var secondsLeft: Double?

    mutating func note(_ state: AnalysisState?, at now: Date) {
        guard case .running(let step, let share) = state else {
            self = AnalysisPace()
            return
        }
        guard let start, start.step == step, share >= start.share else {
            start = Start(step: step, share: share, time: now)
            secondsLeft = nil
            return
        }
        let (gone, done) = (now.timeIntervalSince(start.time), share - start.share)
        guard gone >= Self.minimumSeconds, done >= Self.minimumShare else { return }
        secondsLeft = gone / done * max(0, 1 - share)
    }

    var text: String? {
        secondsLeft.map { $0 < 60 ? "Còn chưa tới một phút" : "Còn khoảng \(Format.spokenDuration($0))" }
    }
}
