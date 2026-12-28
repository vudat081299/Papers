import Foundation

/// What the top of the home page is about.
enum HomeSubject: Equatable {
    /// The strokes of the newest session.
    case result(SessionMinutes)
    /// Its analysis, with the strokes once they are found.
    case analysis(AnalysisStory, SessionMinutes?)
    /// Not read yet.
    case unknown

    init(story: AnalysisStory?, minutes: SessionMinutes?) {
        switch (story, minutes) {
        case (let story?, let minutes) where minutes == nil || !Self.leavesResults(story): self = .analysis(story, minutes)
        case (_, let minutes?): self = .result(minutes)
        default: self = .unknown
        }
    }

    /// Without a film the strokes are all there will be, and the last questions only fill a few places.
    private static func leavesResults(_ story: AnalysisStory) -> Bool { story.state == .noVideo || story.session.isLocated }

    /// One line for the strip.
    func summary(forehandsIn share: Double?) -> String {
        switch self {
        case .result(let minutes): return "\(minutes.strokes) cú" + (share.map { ", thuận tay vào \(Format.percent($0))" } ?? "")
        case .analysis(let story, _): return story.title
        case .unknown: return "Đang mở…"
        }
    }
}
