import Foundation

/// Which part of a session becomes a video of its own, and what is written on it.
struct PlayExport: Identifiable, Equatable, Sendable {
    struct Piece: Equatable, Sendable {
        /// Movie seconds.
        let range: ClosedRange<Double>
        /// Seconds since the session began, at the first picture of the piece.
        let sessionStart: Double
    }

    let title: String
    let timeline: PlayTimeline
    /// The only play in it; `nil`: all of them.
    let play: Int?
    let pieces: [Piece]
    let startedAt: Date?
    /// Every picture has to be drawn and compressed again for it, so it is asked for when the video is long.
    let printsTimeAtFirst: Bool
    var id: String { title }

    var seconds: Double { pieces.reduce(0) { $0 + $1.range.upperBound - $1.range.lowerBound } }

    static func one(_ play: PlayTimeline.Play, of timeline: PlayTimeline) -> PlayExport {
        PlayExport(title: "Đoạn \(play.id), phút \(Format.clock(play.start))", play: play.id, clips: play.clips, timeline: timeline, printsTime: true)
    }

    static func all(of timeline: PlayTimeline) -> PlayExport {
        PlayExport(title: "\(timeline.plays.count) đoạn có bóng", play: nil, clips: timeline.clips.map(\.range), timeline: timeline, printsTime: false)
    }

    private init(title: String, play: Int?, clips: [ClosedRange<Double>], timeline: PlayTimeline, printsTime: Bool) {
        (self.title, self.timeline, self.play) = (title, timeline, play)
        pieces = clips.map { Piece(range: $0, sessionStart: timeline.sessionTime(ofMovie: $0.lowerBound)) }
        startedAt = timeline.startedAt
        printsTimeAtFirst = printsTime
    }

    /// Day and time of the first picture, in a form every computer sorts and accepts.
    var fileName: String {
        guard let startedAt, let first = pieces.first else { return "Tennis.mov" }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd HH.mm.ss"
        return "Tennis \(formatter.string(from: startedAt.addingTimeInterval(first.sessionStart))).mov"
    }

    /// `seconds`: into the exported video.
    func label(at seconds: Double) -> String {
        var left = seconds
        var place = pieces.last.map { $0.sessionStart + $0.range.upperBound - $0.range.lowerBound } ?? 0
        for piece in pieces {
            let length = piece.range.upperBound - piece.range.lowerBound
            if left < length {
                place = piece.sessionStart + max(0, left)
                break
            }
            left -= length
        }
        let minute = "phút \(Format.clock(place))"
        return startedAt.map { "\(Format.time($0.addingTimeInterval(place))) · \(minute)" } ?? minute
    }
}
