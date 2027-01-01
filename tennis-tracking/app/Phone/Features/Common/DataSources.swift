import Foundation

/// Which of the two devices a session has.
struct DataSources: Equatable, Sendable {
    let hasWatch: Bool
    let hasVideo: Bool

    /// Nothing has to be explained.
    var isComplete: Bool { hasWatch && hasVideo }
    /// The same words as on the web.
    var missing: [String] { [hasWatch ? nil : Self.noWatch, hasVideo ? nil : Self.noVideo].compactMap { $0 } }

    static let noWatch = "No Watch"
    static let noVideo = "No Video"
}

extension DataSources {
    init(_ bundle: SessionBundle) { self.init(hasWatch: !bundle.isFilmOnly, hasVideo: bundle.hasVideo) }
}

extension SessionCard {
    /// A session that cannot be read says nothing about its film.
    var sources: DataSources { DataSources(hasWatch: !isFilmOnly, hasVideo: hasVideo || (!hasMotion && !isFilmOnly)) }
}
