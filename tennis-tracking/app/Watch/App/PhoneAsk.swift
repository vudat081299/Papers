import Foundation
import Observation
import TennisCore
import WatchKit

/// What the player asks of the iPhone from the wrist: go on filming, or end the session on both. One thing at a time.
@MainActor
@Observable
final class PhoneAsk {
    struct Refusal {
        let action: PhoneRequest.Action
        /// A whole sentence for the player.
        let reason: String
    }

    /// Asked, and not done yet.
    private(set) var waiting: PhoneRequest.Action?
    private(set) var refusal: Refusal?
    @ObservationIgnored private let link: PhoneLink
    @ObservationIgnored private var isAccepted = false
    /// Counts up, so that a late answer cannot be taken for one to the next question.
    @ObservationIgnored private var round = 0

    init(link: PhoneLink) { self.link = link }

    /// `true`: the iPhone agreed, but in all this time nobody called `settle`.
    func send(_ action: PhoneRequest.Action, session id: String) async -> Bool {
        guard waiting == nil else { return false }
        settle()
        waiting = action
        let current = round
        link.ask(PhoneRequest(sessionID: id, action: action)) { [weak self] reply in
            Task { @MainActor in self?.take(reply, round: current) }
        }
        try? await Task.sleep(for: .seconds(RecorderLimits.phoneActionTimeout))
        guard round == current, waiting != nil else { return false }
        if isAccepted { return true }
        refuse(action, "iPhone không trả lời.")
        return false
    }

    /// It is done, or no longer matters.
    func settle() {
        round += 1
        waiting = nil
        refusal = nil
        isAccepted = false
    }

    func refuse(_ action: PhoneRequest.Action, _ reason: String) {
        settle()
        refusal = Refusal(action: action, reason: reason)
        WKInterfaceDevice.current().play(.failure)
    }

    private func take(_ reply: LinkReply, round: Int) {
        guard round == self.round, let waiting else { return }
        if reply.ok { isAccepted = true } else { refuse(waiting, reply.reason) }
    }
}

#if targetEnvironment(simulator)
extension PhoneAsk {
    func pose(waiting: PhoneRequest.Action?, refusal: Refusal?) { (self.waiting, self.refusal) = (waiting, refusal) }
}
#endif
