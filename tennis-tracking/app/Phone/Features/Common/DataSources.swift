import Foundation

/// Which of the two devices a session has.
struct DataSources: Equatable, Sendable {
    let hasWatch: Bool
    let hasVideo: Bool
    /// Only the numbers, from the web.
    var isCopy = false

    /// Nothing has to be explained.
    var isComplete: Bool { hasWatch && hasVideo && !isCopy }
    /// The same words as on the web.
    var missing: [String] { [hasWatch ? nil : Self.noWatch, isCopy ? Self.copy : hasVideo ? nil : Self.noVideo].compactMap { $0 } }

    static let noWatch = "No Watch"
    static let noVideo = "No Video"
    static let copy = "Từ web"
}

extension DataSources {
    init(_ bundle: SessionBundle) { self.init(hasWatch: !bundle.isFilmOnly, hasVideo: bundle.hasVideo, isCopy: bundle.isCopy) }
}

extension SessionCard {
    /// A session that cannot be read says nothing about its film.
    var sources: DataSources { DataSources(hasWatch: !isFilmOnly, hasVideo: hasVideo || (!hasMotion && !isFilmOnly), isCopy: isCopy) }
}
