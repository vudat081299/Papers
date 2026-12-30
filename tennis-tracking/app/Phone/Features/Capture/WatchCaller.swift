import Foundation
import Observation
import TennisCore

/// Gets the Watch to record the session being filmed, and says only what the Watch itself confirms.
@MainActor
@Observable
final class WatchCaller {
    enum Event {
        /// The Watch should hear how the filming goes. `stored`: also when its app is closed now.
        case due(stored: Bool)
        /// It records under its own id.
        case separate(String)
        /// It records this session, worn on this wrist.
        case worn(Hand)
        /// It does not record, and the player has to know.
        case missing
    }

    private(set) var verdict = WatchVerdict.notRecording("")
    private(set) var isCalling = false
    /// The Watch did record this session at some point, so silence now means that it stopped.
    private(set) var hasRecorded = false
    /// When it began: claps count only from then on.
    private(set) var recordsSince: Date?
    /// It had time to answer and does not record. The player has been alarmed, and is again only after it recorded in between.
    private(set) var isMissing = false

    @ObservationIgnored private let link: WatchLink
    @ObservationIgnored private let launcher = WatchLauncher()
    @ObservationIgnored private let onEvent: @MainActor (Event) async -> Void
    /// `nil` while nothing is filmed.
    @ObservationIgnored private var session: SessionInfo?
    @ObservationIgnored private var startedAt = Date.distantPast
    @ObservationIgnored private var loop: Task<Void, Never>?
    /// Why the last request failed.
    @ObservationIgnored private var problem: String?
    /// Keep asking until it records. Not after the player stopped it on the Watch.
    @ObservationIgnored private var isWanted = false
    /// The player pressed "Thử lại", which also undoes an earlier Stop on the Watch.
    @ObservationIgnored private var playerAsked = false
    /// The Watch has recorded this session before, so if it has lost it, it must say so instead of beginning it a second time.
    @ObservationIgnored private(set) var mustResume = false
    /// Until then a Watch that does not record had no time to answer.
    @ObservationIgnored private var patience = Date.distantPast
    private static let secondsToAnswer = 10.0
    private static let goneText = "Watch không còn giữ buổi này. Bấm Stop rồi bắt đầu buổi mới."

    init(link: WatchLink, onEvent: @escaping @MainActor (Event) async -> Void) {
        self.link = link
        self.onEvent = onEvent
    }

    var healthIsRefused: Bool { launcher.isRefused }

    /// Asked while the camera is being set up, not at Start.
    func askPermission() async {
        if link.availability == .reachable || link.availability == .unreachable { await launcher.ask() }
    }

    /// `isKnown`: it is recorded already, or was before.
    func begin(_ session: SessionInfo, isKnown: Bool) {
        self.session = session
        startedAt = Date()
        verdict = .notRecording("Đang gọi Watch…")
        hasRecorded = false
        recordsSince = nil
        problem = nil
        isWanted = true
        // Going on is a press of the player, and the Watch may have been stopped by one.
        playerAsked = isKnown
        mustResume = isKnown
        patience = startedAt.addingTimeInterval(Self.secondsToAnswer)
        isMissing = false
        loop = Task { [weak self] in
            var round = 0
            while !Task.isCancelled {
                guard let self else { return }
                await self.onEvent(.due(stored: false))
                await self.judge()
                switch self.verdict {
                case .notRecording where self.isWanted && round % 2 == 0: await self.call(opening: round % 6 == 0)
                // A crashed app is opened again by this and then goes on by itself.
                case .lost where round % 10 == 9: await self.call(opening: true)
                default: break
                }
                round += 1
                try? await Task.sleep(for: .seconds(TennisConfig.statusIntervalSeconds))
            }
        }
    }

    /// Asks no more. What the Watch does is left as it is.
    func end() {
        loop?.cancel()
        session = nil
    }

    /// After a pause of the player. A Watch that was stopped meanwhile gets the time to answer again.
    func goOn() async {
        guard session != nil, !verdict.hasRecording else { return }
        patience = Date().addingTimeInterval(Self.secondsToAnswer)
        isMissing = false
        isWanted = true
        playerAsked = true
        // One that is only out of reach may still record; it is asked once it says that it does not.
        if verdict != .lost { await call(opening: true) }
    }

    /// The player's button.
    func retry() async {
        isWanted = true
        playerAsked = true
        await call(opening: true)
    }

    func stopWatch(_ id: String) async {
        guard link.availability == .reachable else { return }
        for id in WatchVerdict.idsToStop(status: link.status, isFresh: link.isFresh(), sessionID: id) {
            let reply = await link.stop(id)
            if !reply.ok { Log.note(.watch, "did not stop: \(reply.reason)") }
        }
    }

    /// `opening`: first have the system open the Watch app.
    private func call(opening: Bool) async {
        guard let session, !isCalling else { return }
        isCalling = true
        defer { isCalling = false }
        await onEvent(.due(stored: true))
        if opening {
            let problem = await launcher.launch()
            // Stop may have been pressed meanwhile; asking now would leave the Watch recording alone.
            guard self.session?.sessionID == session.sessionID else { return }
            self.problem = problem
        }
        if link.availability == .reachable {
            let reply = await link.start(session, byPlayer: playerAsked, resume: mustResume)
            if reply.ok { playerAsked = false } else { Log.note(.watch, "did not start: \(reply.reason)") }
            problem = reply.ok ? nil : reply.code == LinkReply.gone ? Self.goneText : reply.reason
            // Asking again would not bring it back.
            if reply.code == LinkReply.gone { (isWanted, patience) = (false, .distantPast) }
        }
        await judge()
    }

    private func judge() async {
        guard let session else { return }
        let status = (link.statusDate ?? .distantPast) >= startedAt ? link.status : nil
        let old = verdict
        verdict = .judge(status: status, isFresh: link.isFresh(), availability: link.availability, sessionID: session.sessionID, problem: problem)
        if old != verdict { Log.note(.watch, "\(verdict)") }
        if verdict.hasRecording {
            let isFirst = !hasRecorded
            hasRecorded = true
            if verdict == .recording { mustResume = true }
            patience = .distantPast
            if !old.hasRecording { recordsSince = Date() }
            isWanted = false
            playerAsked = false
            isMissing = false
            if case .separate(let id) = verdict, isFirst { await onEvent(.separate(id)) }
            if verdict == .recording, let wrist = status?.wrist { await onEvent(.worn(wrist)) }
        } else if case .notRecording = verdict, !isMissing, Date() > patience {
            isMissing = true
            await onEvent(.missing)
        }
    }
}
