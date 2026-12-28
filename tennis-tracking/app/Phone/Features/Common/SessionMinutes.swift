import Foundation
import TennisCore

/// A session as its ring shows it: when the strokes were hit, how many were missed and marked, and how long it took.
struct SessionMinutes: Equatable, Sendable {
    let series: MinuteSeries
    let strokes: Int
    let missed: Int
    let marks: Int
    let seconds: Double

    /// `marks`: minutes from the start of the session, like those of the strokes.
    init(items: [StrokeItem], marks: [Double], seconds: Double) {
        strokes = items.count
        missed = items.filter { $0.outcome?.isMiss == true }.count
        self.marks = marks.count
        self.seconds = seconds
        series = MinuteSeries(minutes: seconds / 60, strokes: items.map { ($0.minute, $0.outcome?.isMiss == true) }, marks: marks)
    }

    init(_ bundle: SessionBundle, items: [StrokeItem]) {
        self.init(items: items, marks: (bundle.manifest?.marks ?? []).map { ($0 - bundle.startT) / 60 }, seconds: bundle.playedSeconds)
    }

    var caption: String { seconds > 0 ? "cú trong \(Format.spokenDuration(seconds))" : "cú" }
}

extension SessionBundle {
    /// The Watch records the whole session; the film may begin later.
    var playedSeconds: Double { manifest.map { $0.lastT - $0.firstT } ?? videoDuration }
}
