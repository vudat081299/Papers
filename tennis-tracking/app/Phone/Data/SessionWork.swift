import Foundation
import TennisCore

/// What the app remembers about a session outside its folder, so the shared folder keeps to the spec.
struct SessionWork: Codable, Equatable, Sendable {
    /// The player's answer to "which one is you?" at one moment of the video.
    struct WearerAnswer: Codable, Equatable, Sendable {
        var tVideo: Double
        /// Court position of the wearer; `nil` when the wearer is not in the picture.
        var position: Point2?
        /// Out of the picture up to here: somebody else was followed until then.
        var absentUntil: Double?
    }

    /// A place where the app guessed who the wearer is. Until the player answers, `track` is not in `positions.json`.
    struct UnsurePlace: Codable, Equatable, Sendable {
        var tVideo: Double
        /// Where the guessed person went from there; the first point is the guess itself.
        var track: [PositionRecord]
    }

    var stopReason: String?
    /// Why the last clock match failed.
    var syncFailure: SyncFailure?
    var droppedFrames = 0
    /// The phone stopped before the recording was closed properly.
    var recordingOpen = false
    /// Unix time of the last Stop on this phone.
    var stoppedAt: Double?
    var wearer: [WearerAnswer] = []
    /// Video time up to which positions have been worked out.
    var locatedUntil: Double?
    /// Video time of the question "which one is you?" the analysis waits for: the first one of a session.
    var askingAt: Double?
    /// Later questions, collected while the analysis goes on and answered in one go.
    var unsure: [UnsurePlace] = []
    /// Who else was around where the analysis stopped.
    var company: WearerPolicy.Company?
    var positionsDone = false
    var positionsSkipped = false
    /// The phone was warm, so fewer frames around each stroke were looked at.
    var reducedDetail = false
    /// Frames looked at, and frames the phone could not decode.
    var readFrames = 0
    var unreadableFrames = 0
    /// The hands were corrected, the clocks matched anew, or the recording got longer, so the strokes have to be worked out again.
    var namesStale = false
    /// Do the strokes fit the declared hands? `nil`: analysed by a version that did not look.
    var hands: HandVerdict?
    /// "Đã đúng" to the question about the hands of this session.
    var handsConfirmed = false
    /// Strokes of an earlier analysis that the last one did not find. Those with a label are still shown.
    var orphans: Set<String> = []
    /// The phone's clock at the first Start; every later part of the film is put on the same time axis.
    var clock: ClockAnchor?
    /// The Watch was recording under its own id while this phone session ran.
    var watchSessionID: String?
    /// Swing speed of strokes added by hand, so the whole recording is not read again on every visit.
    var manualPeaks: [String: Double] = [:]
    /// Why the parts of the film were not joined; `nil` while nobody has tried, and once they are.
    var joinRefused: JoinRefusal?
    /// The player deleted the film to make room. Strokes, places and results stay.
    var videoRemoved = false
    /// CRC-32 of the manifest for which the Watch was told that everything is here.
    var acknowledged: UInt32?
    /// The account that sent this session to the web first; no other one sends it.
    var owner: String?
    /// Corrections of the web page that are in the files already, see `EditMerge`.
    var edits: [String: EditMerge.Done] = [:]
    /// Strokes that say one thing here and another on the web, until the player settles them.
    var clashes: [EditMerge.Clash] = []
    /// What the player had said in the last row of the web that both sides agreed on, and in those sent since without an answer, see `RowMerge`.
    /// A backup brings back its own, so that what the web has learned since counts as news.
    var told: [[StrokeWord]] = []

    /// The strokes are at other places in the video, so other frames matter now. The player's answers stay.
    mutating func restartPositions() {
        positionsDone = false
        askingAt = nil
        unsure = []
        company = nil
        locatedUntil = nil
    }

    /// Other lines hold from `time` on, so nothing found there counts, nor what the player answered about it.
    mutating func locateAgain(from time: Double) {
        (positionsDone, positionsSkipped) = (false, false)
        askingAt = nil
        unsure.removeAll { $0.tVideo >= time }
        wearer.removeAll { $0.tVideo >= time }
        locatedUntil = time.isFinite ? locatedUntil.map { min($0, time) } : nil
    }

    /// "This is not me" at one moment of the video: nothing found from there on counts, and the analysis waits for the question
    /// "which one is you?" at that moment. Every other answer stays. Returns the moment to ask about.
    mutating func denyWearer(at tVideo: Double, positions: inout [PositionRecord]) -> Double {
        let from = min(tVideo, locatedUntil ?? tVideo)
        (locatedUntil, askingAt) = (from, from)
        (positionsDone, positionsSkipped) = (false, false)
        wearer.removeAll { $0.tVideo == from }
        for index in unsure.indices { unsure[index].track.removeAll { $0.tVideo >= from } }
        unsure.removeAll { $0.track.isEmpty }
        positions.removeAll { $0.tVideo >= from }
        return from
    }
}

enum SyncFailure: String, Codable, Equatable, Sendable {
    case noClaps, clapsDisagree, noVideoSound
}
