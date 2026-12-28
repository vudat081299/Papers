import Foundation
import TennisCore

/// The Core ML packages, one per wrist: the racket arm and the other arm move differently.
enum Wrist {
    static let racket = "StrokeClassifier"
    static let other = "StrokeClassifierOtherWrist"
}

/// Names a stroke from the wrist motion around it.
protocol StrokeClassifying {
    /// Stored in `strokes.json`; a new version makes the app classify again.
    var version: String { get }
    /// `nil` when this classifier cannot tell.
    func probabilities(window: [Float]) throws -> [Double]?
}

/// Used while no model is installed: every stroke stays `unknown` for the player to name.
struct NoClassifier: StrokeClassifying {
    let version = "none"
    func probabilities(window: [Float]) throws -> [Double]? { nil }
}

extension StrokeClassifying {
    /// For a watch on the racket hand; the other wrist has its own model and `scan`.
    func classify(samples: [MotionSample], center: Double, info: SessionInfo) throws -> (kind: StrokeKind, confidence: Double) {
        guard info.measuresSwing, let window = MotionWindow.make(samples: samples, center: center, racketHand: info.racketHand),
              let probabilities = try probabilities(window: window) else { return (.unknown, 0) }
        return Classification.kind(probabilities: probabilities)
    }
}

extension StrokeClassifying {
    /// Asked of the racket-hand model, whichever wrist was declared: do the strokes fit the declared hands?
    func handVerdict(samples: [MotionSample], info: SessionInfo) throws -> HandVerdict {
        var declared: [[Double]] = [], mirrored: [[Double]] = []
        for index in StrokeDetector.peaks(t: samples.map(\.t), dps: samples.map(\.gyroDPS)) {
            try Task.checkCancellation()
            let time = samples[index].t
            guard let window = MotionWindow.make(samples: samples, center: time, racketHand: info.racketHand) else { continue }
            guard let ours = try probabilities(window: window), let theirs = try probabilities(window: MotionWindow.mirrored(window)) else { return .tooFew }
            declared.append(ours)
            mirrored.append(theirs)
        }
        return HandVerdict(declared: declared, mirrored: mirrored, wornOnRacketHand: info.measuresSwing)
    }
}

extension StrokeClassifying {
    /// Strokes from a watch on the wrist without the racket: the model is asked every 0.1 s (`StrokeScanner`).
    /// `nil` when there is no model to ask.
    func scan(samples: [MotionSample], info: SessionInfo, progress: (Double) -> Void) throws -> [(t: Double, kind: StrokeKind, confidence: Double)]? {
        guard let first = samples.first, let last = samples.last else { return [] }
        let times = StrokeScanner.times(first: first.t, last: last.t)
        let reach = TennisConfig.windowBefore + 0.2
        var rows: [[Double]?] = []
        rows.reserveCapacity(times.count)
        var from = 0, to = 0
        for (index, time) in times.enumerated() {
            while from < samples.count, samples[from].t < time - reach { from += 1 }
            while to < samples.count, samples[to].t <= time + reach { to += 1 }
            if index % 500 == 0 {
                try Task.checkCancellation()
                progress(Double(index) / Double(times.count))
            }
            guard let window = MotionWindow.make(samples: Array(samples[from..<to]), center: time, racketHand: info.racketHand) else {
                rows.append(nil)
                continue
            }
            guard let row = try probabilities(window: window) else { return nil }
            rows.append(row)
        }
        return StrokeScanner.pick(times: times, probabilities: rows)
    }
}
