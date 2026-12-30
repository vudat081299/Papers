import Foundation
import TennisCore

/// May the session filmed last go on? Both devices must still have it, and neither may be busy with another one.
enum ReopenRule: Equatable, Sendable {
    enum Reason: Sendable { case filmRemoved, tooManyParts, noRoom, watchIsElsewhere, tooLate, watchIsSilent }
    case offer
    case no(Reason)

    /// `watch`: its last word, however old, and when it came.
    init(_ last: LastFilm, watch: (status: WatchStatus, heardAt: Double)?, freeBytes: Int64?, now: Double) {
        let recording = watch.flatMap { word -> String? in
            guard word.status.state == .recording, now - word.heardAt < TennisConfig.statusIntervalSeconds * 3 + 1 else { return nil }
            return word.status.sessionID
        }
        if last.isRemoved {
            self = .no(.filmRemoved)
        } else if !last.hasRoomForParts {
            self = .no(.tooManyParts)
        } else if let freeBytes, freeBytes < CaptureSafety.reserveBytes {
            self = .no(.noRoom)
        } else if let recording {
            // As long as the Watch goes on with it, no time is too late.
            self = recording == last.id ? .offer : .no(.watchIsElsewhere)
        } else if now - last.endedAt > LastSession.withinSeconds {
            self = .no(.tooLate)
        } else if last.isWithoutWatch {
            self = .offer
        } else if let watch, watch.heardAt > last.endedAt, watch.status.lastSession == last.id {
            // Its app sleeps soon after a Stop, so the last word counts even when it is not fresh. If the Watch has lost the session since, it says `gone`.
            self = .offer
        } else {
            self = .no(.watchIsSilent)
        }
    }
}
