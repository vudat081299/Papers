import Foundation
import TennisCore

/// Everything the review screens need from one session.
struct SessionBundle: Sendable {
    var info: SessionInfo
    var manifest: MotionManifest?
    var film: FilmRecord?
    var hasVideo = false
    var frames: [Double] = []
    var calibrations: [CalibrationRecord] = []
    var plays: PlayFile?
    var sync: SyncRecord?
    var strokes: StrokeFile?
    /// Strokes found by the app plus the ones added by hand, in time order.
    var events: [StrokeEvent] = []
    var labels: [StrokeLabel] = []
    var outcomes: [OutcomeRecord] = []
    var positions: [PositionRecord] = []
    var blocks: [BlockRecord] = []
    var work = SessionWork()

    /// Filmed without a Watch and not joined with one since: there are no strokes, and none will come.
    var isFilmOnly: Bool { film?.withoutWatch == true && manifest == nil }
    var videoStart: Double? { frames.first }
    var hasClips: Bool { hasVideo && (sync?.status ?? .failed) != .failed }
    /// Strokes inside the film. Only these can be watched, so only these can still be given a result.
    var filmed: Set<String> {
        guard hasClips, let first = frames.first, let last = frames.last else { return [] }
        return Set(events.filter { event in event.tVideo.map { $0 >= first && $0 <= last } ?? false }.map(\.eventID))
    }
    var videoDuration: Double { (frames.last ?? 0) - (frames.first ?? 0) }

    var capabilities: Capabilities { Capabilities(motion: manifest, film: film, hasVideo: hasVideo) }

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
