import Foundation
import TennisCore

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
    /// The model has only seen the racket arm, so a watch on the other wrist names nothing.
    func classify(samples: [MotionSample], center: Double, info: SessionInfo) throws -> (kind: StrokeKind, confidence: Double) {
        guard info.measuresSwing, let window = MotionWindow.make(samples: samples, center: center, racketHand: info.racketHand),
              let probabilities = try probabilities(window: window) else { return (.unknown, 0) }
        return Classification.kind(probabilities: probabilities)
    }
}
