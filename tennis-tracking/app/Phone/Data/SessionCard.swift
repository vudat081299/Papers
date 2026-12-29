import Foundation
import TennisCore

/// What the session list shows for one session.
struct SessionCard: Identifiable, Equatable, Sendable {
    var info: SessionInfo
    var hasVideo: Bool
    var hasMotion: Bool
    var videoRemoved = false
    var videoSeconds: Double
    var strokeCount: Int?
    var recordedCount: Int
    /// Filmed without a Watch.
    var isFilmOnly = false
    /// Length of the parts with a ball in play; `nil` until they are found.
    var playSeconds: Double?
    var bytes: Int64
    var id: String { info.sessionID }
    var date: Date { info.startedDate ?? .distantPast }

    static func all(in repository: SessionRepository) async throws -> [SessionCard] {
        var cards: [SessionCard] = []
        for info in try await repository.sessions() {
            // One damaged file must not hide every other session.
            guard let bundle = try? await repository.bundle(info.sessionID) else {
                cards.append(SessionCard(info: info, hasVideo: false, hasMotion: false, videoSeconds: 0, strokeCount: nil, recordedCount: 0,
                                         bytes: await repository.size(info.sessionID)))
                continue
            }
            let rows = bundle.rows
            cards.append(SessionCard(info: info, hasVideo: bundle.hasVideo, hasMotion: bundle.manifest != nil, videoRemoved: bundle.work.videoRemoved,
                                     videoSeconds: bundle.videoDuration, strokeCount: bundle.strokes == nil ? nil : rows.count,
                                     recordedCount: rows.filter { $0.outcome != nil }.count, isFilmOnly: bundle.isFilmOnly,
                                     playSeconds: bundle.plays?.plays.reduce(0) { $0 + $1.endT - $1.startT }, bytes: await repository.size(info.sessionID)))
        }
        return cards
    }
}
