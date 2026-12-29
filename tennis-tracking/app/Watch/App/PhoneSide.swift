import Foundation
import TennisCore

/// What the Watch knows of the iPhone: its last word about the session, and a block button pressed here that it has not shown yet.
struct PhoneSide {
    /// How far a press of the block button is on its way.
    enum Press { case none, startUnconfirmed, endUnconfirmed }

    private(set) var state: PhoneState?
    private(set) var press: BlockPress?
    private(set) var blockStart = BlockStart()
    private var heardAt = Date.distantPast

    /// `stored`: it waited in the system and may be old. `now`: this moment in the session being recorded. Returns `false` for a state older than the one already here.
    mutating func hear(_ new: PhoneState, stored: Bool, at now: Double?) -> Bool {
        guard new.sentAt >= state?.sentAt ?? 0 else { return false }
        state = new
        heardAt = stored ? min(Date(), Date(timeIntervalSince1970: new.sentAt)) : Date()
        if let press, press.sessionID == new.session.sessionID, press.isSettled(by: new.block) { self.press = nil }
        follow(block(during: new.session.sessionID), at: now)
        return true
    }

    /// A Start was sent after everything known here, so an older Stop for this session no longer counts.
    mutating func forgetStop(of id: String) {
        if hasStopped(id) { state = nil }
    }

    /// Another recording begins or this one is over.
    mutating func forgetBlock() {
        press = nil
        blockStart = BlockStart()
    }

    /// What the iPhone films or waits to show live at this moment, as far as the Watch can tell. A Start here joins it.
    var openSession: SessionInfo? {
        guard let state, state.wantsRecording, state.camera != .off || state.live, silence < PhoneState.silentAfterSeconds else { return nil }
        return state.session
    }

    /// The session a launch by the iPhone was meant for.
    var awaitedSession: SessionInfo? {
        guard let state, state.wantsRecording, Date().timeIntervalSince1970 - state.sentAt < RecorderLimits.phoneRequestMaxAge else { return nil }
        return state.session
    }

    func hasStopped(_ id: String) -> Bool { state?.session.sessionID == id && state?.wantsRecording == false }

    /// It has spoken of this session and has a camera on it.
    func films(_ id: String) -> Bool { state?.session.sessionID == id && state?.camera != .off }

    /// Somebody has the live screen open there. Not believed for long: it says so every three seconds.
    func watchesLive(_ id: String) -> Bool {
        guard let state, state.session.sessionID == id, state.wantsRecording else { return false }
        return state.live && silence < Self.liveSilenceSeconds
    }

    private static let liveSilenceSeconds = 12.0

    func warning(during id: String) -> PhoneState.Warning? { state?.warning(sessionID: id, silence: silence) }

    /// The block to show, with a press the iPhone has not confirmed already applied.
    func block(during id: String) -> BlockCue? {
        guard let state, state.session.sessionID == id, state.wantsRecording, var cue = state.block else { return nil }
        if let press, press.blockID == cue.id { cue.isRunning = press.end == nil }
        return cue
    }

    var blockPress: Press {
        guard let press else { return .none }
        return press.end == nil ? .startUnconfirmed : .endUnconfirmed
    }

    /// Begins or ends the block on screen. `nil` when its end is already on the way.
    mutating func pressBlock(during id: String, at now: Double?) -> BlockPress? {
        guard let block = block(during: id), press?.end == nil else { return nil }
        let time = Date().timeIntervalSince1970
        // The iPhone keeps its own start when it already has one.
        let new = BlockPress(sessionID: id, blockID: block.id, begin: press?.begin ?? time, end: block.isRunning ? time : nil)
        // Before and after the press: the wrist knows the moment, however long the iPhone has been silent.
        follow(block, at: now)
        press = new
        follow(self.block(during: id), at: now)
        return new
    }

    private mutating func follow(_ block: BlockCue?, at now: Double?) {
        if let now { blockStart.follow(block, at: now) }
    }

    private var silence: Double { Date().timeIntervalSince(heardAt) }
}
