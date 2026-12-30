// Like the model, not part of the tests that run without Apple's frameworks.
import AVFoundation
import TennisCore

/// How far a recording is, and what is known of it.
extension CaptureModel {
    enum Phase: Equatable {
        case preparing
        case denied(camera: Bool)
        case failed(String)
        case ready, starting, recording, finishing
        case finished(Finished)
    }

    /// The recording on screen, kept after Stop so that the Watch can still be stopped.
    struct Recording {
        var info: SessionInfo
        /// Only the iPhone records.
        var withoutWatch = false
        /// As they were at Start, whatever is changed in the settings since.
        var options: CaptureOptions
        /// Seconds kept so far; `nil` when everything is.
        var kept: Double?
        /// `nil` until the film runs.
        var hold: FilmingHold?
        /// From here to now is what was filmed: the breaks of the player move it.
        var startedAt: Date?
        var dropped = 0
        /// Another part of the film could follow.
        var hasRoomForParts = true
        /// In a pause: something was filmed before it.
        var hasClosedFilm = false
    }

    struct Finished: Equatable {
        var sessionID: String
        /// At least one picture was filmed.
        var hasFilmed: Bool
        /// What the player should know about the film.
        var note: String?
        /// The Watch's own session, which the film is joined with later.
        var watchSessionID: String?
        /// The trial that was played, and how many of its blocks in this film.
        var trial: PlayedTrial?
    }
}
