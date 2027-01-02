import Foundation
import TennisCore

/// Everything the review screens need from one session.
struct SessionBundle: Sendable {
    var info: SessionInfo
    var manifest: MotionManifest?
    var film: FilmRecord?
    var hasVideo = false
    /// Files the film consists of.
    var filmParts = 0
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
    /// Set when this phone has only what the web has of the session, see `init(copy:)`.
    var copy: WebSession?

    /// Filmed without a Watch and not joined with one since: there are no strokes, and none will come.
    var isFilmOnly: Bool { film?.withoutWatch == true && manifest == nil }
    var videoStart: Double? { frames.first }
    var hasClips: Bool { hasVideo && (sync?.status ?? .failed) != .failed }
    /// Strokes inside the film. Only these can be watched, so only these can still be given a result.
    var filmed: Set<String> { hasVideo ? everFilmed : [] }
    /// The same when the film has been deleted since. Otherwise deleting it would turn a half scored session into a whole one.
    var everFilmed: Set<String> {
        if let copy { return Set(copy.strokes.filter { $0.filmed == true }.map(\.id)) }
        guard (sync?.status ?? .failed) != .failed else { return [] }
        let film = FilmSpans(frames: frames, keeps: film?.keeps)
        return Set(events.filter { event in event.tVideo.map { film.contains($0) } ?? false }.map(\.eventID))
    }
    /// Length of one frame, seconds. Measured at the start, because the first minute has all its pictures whatever is left out later.
    var frameSeconds: Double {
        let first = frames.prefix(60)
        let steps = zip(first.dropFirst(), first).map { $0 - $1 }.sorted()
        return steps.isEmpty ? Self.usualFrameSeconds : steps[steps.count / 2]
    }
    static let usualFrameSeconds = 1.0 / 60
    var videoDuration: Double { (frames.last ?? 0) - (frames.first ?? 0) }

    var capabilities: Capabilities { Capabilities(motion: manifest, film: film, hasVideo: hasVideo) }

    /// Session start on the Watch clock, the one stroke times are counted from.
    var startT: Double { manifest?.firstT ?? events.first?.tWatch ?? 0 }

    var rows: [ShotRow] {
        let rows = ShotTable.build(session: info, strokes: events, labels: labels, outcomes: outcomes, positions: positions, startT: startT, filmed: everFilmed)
        guard let copy else { return rows }
        let known = Dictionary(copy.strokes.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        return rows.map { row in
            var row = row
            (row.runMPS, row.depthM, row.filmed) = (known[row.eventID]?.runMPS, known[row.eventID]?.depthM, known[row.eventID]?.filmed)
            return row
        }
    }

    /// Where the player stood at each stroke that was seen: `place` folded to one end of the court, `isFar` beyond the net, which the web does not say.
    var places: [String: (place: Point2, isFar: Bool)] {
        if let copy {
            return Dictionary(copy.strokes.compactMap { stroke in
                stroke.x.flatMap { x in stroke.y.map { (stroke.id, (place: Point2(x: x, y: $0), isFar: false)) } }
            }, uniquingKeysWith: { first, _ in first })
        }
        let (times, track) = TrackSmoother.track(positions)
        return Dictionary(events.compactMap { event in
            event.tVideo.flatMap { TrackSmoother.position(at: $0, t: times, points: track) }.map { (event.eventID, (place: Court.fold($0), isFar: Court.isFar(x: $0.x))) }
        }, uniquingKeysWith: { first, _ in first })
    }

    var spans: CalibrationSpans { CalibrationSpans(calibrations) }

    /// The lines that hold at one video time; `nil` when nobody knows where they were.
    func calibration(at tVideo: Double) -> CalibrationRecord? { spans.record(at: tVideo) }

    /// Where to mark the lines anew: the first picture a second after the phone stood still in another place, if nobody has marked them since.
    /// The start of the film when the lines were marked only after such a change. `nil` when every place it filmed from is known, or when the
    /// player goes on without places.
    var unmarkedAt: Double? {
        guard hasVideo, !work.positionsSkipped, spans.hasLines else { return nil }
        let first = frames.first.flatMap { first in calibrations.allSatisfy { $0.validFrom > first } ? first : nil }
        let settled = calibrations.filter { !$0.hasLines }.map { ($0.settledT ?? $0.validFrom) + 1 }.sorted()
        for start in [first].compactMap({ $0 }) + settled {
            let next = frames.partitioningIndex { $0 >= start }
            if next < frames.count, calibration(at: frames[next]) == nil { return frames[next] }
        }
        return nil
    }
}
