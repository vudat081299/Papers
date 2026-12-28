import Foundation
import TennisCore

/// Everything the review screens need from one session.
struct SessionBundle: Sendable {
    var info: SessionInfo
    var manifest: MotionManifest?
    var hasVideo = false
    var frames: [Double] = []
    var calibrations: [CalibrationRecord] = []
    var sync: SyncRecord?
    var strokes: StrokeFile?
    /// Strokes found by the app plus the ones added by hand, in time order.
    var events: [StrokeEvent] = []
    var labels: [StrokeLabel] = []
    var outcomes: [OutcomeRecord] = []
    var positions: [PositionRecord] = []
    var blocks: [BlockRecord] = []
    var work = SessionWork()

    var videoStart: Double? { frames.first }
    var hasClips: Bool { hasVideo && (sync?.status ?? .failed) != .failed }
    var videoDuration: Double { (frames.last ?? 0) - (frames.first ?? 0) }

    /// Session start on the Watch clock, the one stroke times are counted from.
    var startT: Double { manifest?.firstT ?? events.first?.tWatch ?? 0 }

    var rows: [ShotRow] {
        ShotTable.build(session: info, strokes: events, labels: labels, outcomes: outcomes, positions: positions, startT: startT)
    }

    /// The calibration that applies at one video time.
    func calibration(at tVideo: Double) -> CalibrationRecord? {
        let sorted = calibrations.sorted { $0.validFrom < $1.validFrom }
        return sorted.last { $0.validFrom <= tVideo } ?? sorted.first
    }
}
