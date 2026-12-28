import Foundation
import TennisCore

/// What the Watch knows of the iPhone: its last word about the session, and a block button pressed here that it has not shown yet.
struct PhoneSide {
    private(set) var state: PhoneState?
    private(set) var press: BlockPress?
    private var heardAt = Date.distantPast

    /// `stored`: it waited in the system and may be old. Returns `false` for a state older than the one already here.
    mutating func hear(_ new: PhoneState, stored: Bool) -> Bool {
        guard new.sentAt >= state?.sentAt ?? 0 else { return false }
        state = new
        heardAt = stored ? min(Date(), Date(timeIntervalSince1970: new.sentAt)) : Date()
        if let press, press.sessionID == new.session.sessionID, press.isSettled(by: new.block) { self.press = nil }
        return true
    }

    /// A Start was sent after everything known here, so an older Stop for this session no longer counts.
    mutating func forgetStop(of id: String) {
        if hasStopped(id) { state = nil }
    }

    mutating func forgetPress() { press = nil }

    /// Filming at this moment, as far as the Watch can tell.
    var isFilming: SessionInfo? {
        guard let state, state.wantsRecording, silence < PhoneState.silentAfterSeconds else { return nil }
        return state.session
    }

    /// The session a launch by the iPhone was meant for.
    var isWaiting: SessionInfo? {
        guard let state, state.wantsRecording, Date().timeIntervalSince1970 - state.sentAt < RecorderLimits.phoneRequestMaxAge else { return nil }
        return state.session
    }

    func hasStopped(_ id: String) -> Bool { state?.session.sessionID == id && state?.wantsRecording == false }

    /// It has spoken of this session, so a camera belongs to it.
    func isPart(of id: String) -> Bool { state?.session.sessionID == id }

    func warning(during id: String) -> PhoneState.Warning? { state?.warning(sessionID: id, silence: silence) }

    /// The block to show, with a press the iPhone has not confirmed already applied.
    func block(during id: String) -> BlockCue? {
        guard let state, state.session.sessionID == id, state.wantsRecording, var cue = state.block else { return nil }
        if let press, press.blockID == cue.id { cue.isRunning = press.end == nil }
        return cue
    }

    /// Begins or ends the block on screen. `nil` when its end is already on the way.
    mutating func pressBlock(during id: String) -> BlockPress? {
        guard let block = block(during: id), press?.end == nil else { return nil }
        let now = Date().timeIntervalSince1970
        // The iPhone keeps its own start when it already has one.
        let new = BlockPress(sessionID: id, blockID: block.id, begin: press?.begin ?? now, end: block.isRunning ? now : nil)
        press = new
        return new
    }

    private var silence: Double { Date().timeIntervalSince(heardAt) }
}
