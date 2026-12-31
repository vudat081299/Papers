import Foundation
import TennisCore

/// What the Watch knows of the iPhone: its last word about the session, and a block button pressed here that it has not shown yet.
struct PhoneSide {
    /// How far a press of the block button is on its way.
    enum Press { case none, startUnconfirmed, endUnconfirmed }

    private var memory = PhoneMemory()
    private(set) var press: BlockPress?
    private(set) var blockStart = BlockStart()
    private var heardAt = Date.distantPast
    private static let wentOnKey = "went_on_at"

    /// The system tells an old Stop again to an app that begins anew, so the moment of "Ghi tiếp" outlives the app.
    init() {
        if let at = UserDefaults.standard.object(forKey: Self.wentOnKey) as? Double { memory.goOn(at: at) }
    }

    var state: PhoneState? { memory.state }
    /// `stored`: it waited in the system and may be old. `now`: this moment in the session being recorded. Returns `false` for a state older than the one already here.
    mutating func hear(_ new: PhoneState, stored: Bool, at now: Double?) -> Bool {
        guard memory.hear(new) else { return false }
        heardAt = stored ? min(Date(), Date(timeIntervalSince1970: new.sentAt)) : Date()
        if let press, press.sessionID == new.session.sessionID, press.isSettled(by: new.block) { self.press = nil }
        follow(block(during: new.session.sessionID), at: now)
        return true
    }

    /// A Start was sent after everything known here, so an older Stop for this session no longer counts.
    mutating func forgetStop(of id: String) { memory.forgetStop(of: id) }

    /// The player goes on with a session here. The live screen has said Stop when it ended.
    mutating func goOn(with id: String) {
        let now = Date().timeIntervalSince1970
        UserDefaults.standard.set(now, forKey: Self.wentOnKey)
        memory.forgetStop(of: id)
        memory.goOn(at: now)
    }

    /// Another recording begins or this one is over.
    mutating func forgetBlock() {
        press = nil
        blockStart = BlockStart()
    }

    /// What the iPhone films or waits to show live at this moment, as far as the Watch can tell. A Start here joins it.
    var openSession: SessionInfo? {
        guard let state, state.wantsRecording, state.camera != .off || state.live != nil, silence < state.trustedSeconds else { return nil }
        return state.session
    }

    /// The new session a launch by the iPhone was meant for. One that goes on comes as a Start, which can be refused.
    var awaitedSession: SessionInfo? {
        guard let state, state.wantsRecording, !state.resume, Date().timeIntervalSince1970 - state.sentAt < RecorderLimits.phoneRequestMaxAge else { return nil }
        return state.session
    }

    /// The iPhone has this session from before, so if it is not on this Watch, it was lost here.
    func hasFromBefore(_ id: String) -> Bool { state?.session.sessionID == id && state?.resume == true }

    func hasStopped(_ id: String) -> Bool { state?.session.sessionID == id && state?.wantsRecording == false }

    /// It has spoken of this session and has a camera on it.
    func films(_ id: String) -> Bool { state?.session.sessionID == id && state?.camera != .off }

    /// How often packets are wanted there; `nil` while nobody has the live screen open. Not believed for long: it says so every three seconds.
    func watchesLive(_ id: String) -> LiveInterval? {
        guard let state, state.session.sessionID == id, state.wantsRecording, silence < Self.liveSilenceSeconds else { return nil }
        return state.live
    }

    private static let liveSilenceSeconds = 12.0

    func warning(during id: String) -> PhoneState.Warning? { state?.warning(sessionID: id, silence: silence) }

    /// The player paused the camera and the session goes on.
    func isPaused(during id: String) -> Bool { state?.session.sessionID == id && state?.wantsRecording == true && state?.isPausedByPlayer == true }

    func hasMoved(during id: String) -> Bool { state?.session.sessionID == id && state?.wantsRecording == true && state?.moved == true }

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
