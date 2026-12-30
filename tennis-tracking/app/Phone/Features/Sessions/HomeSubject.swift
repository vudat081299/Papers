import Foundation

/// What the top of the home page is about.
enum HomeSubject: Equatable {
    /// The strokes of the newest session.
    case result(SessionMinutes)
    /// Its analysis, with the strokes once they are found.
    case analysis(AnalysisStory, SessionMinutes?)
    /// The newest session has no Watch, so its plays are the result; `nil` when they can no longer be found.
    case plays(PlayTimeline?)
    /// Not read yet.
    case unknown

    init(story: AnalysisStory?, minutes: SessionMinutes?, isFilmOnly: Bool = false, plays: PlayTimeline? = nil) {
        if isFilmOnly, story == nil || story?.state == .done {
            self = .plays(plays)
            return
        }
        switch (story, minutes) {
        case (let story?, let minutes) where minutes == nil || !Self.leavesResults(story): self = .analysis(story, minutes)
        case (_, let minutes?): self = .result(minutes)
        default: self = .unknown
        }
    }

    /// Without a film the strokes are all there will be, and the last questions only fill a few places.
    private static func leavesResults(_ story: AnalysisStory) -> Bool { story.state == .noVideo || story.state == .done || story.session.isLocated }

    /// One line for the strip.
    /// `headline`: how the session was, once it is known.
    func summary(_ headline: String?) -> String {
        switch self {
        case .result(let minutes): return headline ?? "\(minutes.strokes) \(minutes.caption)"
        case .plays(let plays): return plays?.headline ?? "Quay không cần Watch"
        case .analysis(let story, _): return story.title
        case .unknown: return "Đang mở…"
        }
    }
}
