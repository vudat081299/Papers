import Foundation
import TennisCore

/// What comes next for a session with all its motion, or for one filmed without a Watch, from what is on disk alone. One answer for showing it and for doing it.
enum NextStep: Equatable, Sendable {
    case joinFilm, matchClocks, findStrokes, findPlays, locate
    /// Finished, or waiting for the player.
    case rest(AnalysisState)

    /// The parts of the film become one before anything looks at it, also while the files of the Watch are still on their way. `nil` when there is
    /// nothing to join. `films`: the numbers of its files.
    static func join(films: [Int], work: SessionWork, freeBytes: Int64?) -> NextStep? {
        guard !work.recordingOpen, !work.videoRemoved, !films.isEmpty, films != [1] else { return nil }
        guard let refused = work.joinRefused else { return .joinFilm }
        // Only room can come back by itself.
        guard let needed = refused.bytes, let freeBytes, freeBytes >= needed else { return nil }
        return .joinFilm
    }

    /// `model`: version of the classifier in this build; a session named by another one is named again. `nil` when it cannot be loaded.
    init(_ bundle: SessionBundle, model: String?) {
        let work = bundle.work
        if bundle.hasVideo, bundle.sync == nil, !bundle.isFilmOnly {
            self = .matchClocks
        } else if !bundle.isFilmOnly, Self.areNamesOld(bundle, model: model) {
            self = .findStrokes
        } else if !bundle.hasVideo {
            self = .rest(work.videoRemoved ? .done : .noVideo)
        } else if !bundle.frames.isEmpty, !PlaySearch.isCurrent(bundle) {
            self = .findPlays
        } else if bundle.isFilmOnly {
            self = .rest(.done)
        } else if bundle.sync?.status == .failed {
            self = .rest(.blocked(Self.message(for: work.syncFailure ?? .clapsDisagree)))
        } else if work.positionsDone || work.positionsSkipped {
            self = .rest(Self.finished(work))
        } else if !bundle.spans.hasLines {
            self = .rest(.needsCalibration)
        } else if let time = Self.openQuestion(work) {
            self = .rest(.needsWearer([time]))
        } else {
            self = .locate
        }
    }

    /// Places the app was not sure about are asked for together, and only once everything else is worked out.
    static func finished(_ work: SessionWork) -> AnalysisState {
        work.positionsSkipped || work.unsure.isEmpty ? .done : .needsWearer(work.unsure.map(\.tVideo))
    }

    private static func areNamesOld(_ bundle: SessionBundle, model: String?) -> Bool {
        guard let strokes = bundle.strokes, !bundle.work.namesStale, strokes.config == StrokeFile.currentConfig else { return true }
        return model != nil && model != strokes.modelVersion
    }

    /// The first question of a session, while nobody has answered it.
    private static func openQuestion(_ work: SessionWork) -> Double? {
        guard let time = work.askingAt, time == work.locatedUntil, !work.wearer.contains(where: { $0.tVideo == time }) else { return nil }
        return time
    }

    static func message(for failure: SyncFailure) -> String {
        switch failure {
        case .noClaps:
            return "App chưa nghe rõ ba tiếng vỗ ở cả hai máy. Gió, tiếng ồn hay khoảng cách đều có thể che mất. Bạn chỉ cho app một cú trên video là khớp được, mất khoảng một phút."
        case .clapsDisagree:
            return "App nghe thấy vài cụm tiếng vỗ nhưng không chắc cụm nào ứng với cụm nào. Bạn chỉ cho app một cú trên video là khớp được, mất khoảng một phút."
        case .noVideoSound:
            return "App không nghe được tiếng của video này nên không tự khớp được. Bạn chỉ cho app một cú trên video là khớp được, mất khoảng một phút. Để lần sau app tự khớp, hãy xem quyền micro đã bật chưa."
        }
    }
}
