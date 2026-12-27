import Foundation
import Observation
import TennisCore
import WatchConnectivity

/// The phone's side of the conversation with the Watch. Holds what the screens show.
@MainActor
@Observable
final class WatchLink {
    enum Availability: Equatable, Sendable {
        case unsupported, notPaired, appMissing, unreachable, reachable
    }

    private(set) var availability: Availability = .unreachable
    private(set) var status: WatchStatus?
    private(set) var statusDate: Date?
    @ObservationIgnored private var bridge: Bridge?

    /// Status messages come every three seconds; three missed ones mean it is out of date.
    func isFresh(now: Date = Date()) -> Bool {
        statusDate.map { now.timeIntervalSince($0) < TennisConfig.statusIntervalSeconds * 3 + 1 } ?? false
    }

    func activate(inbox: TransferInbox) {
        guard WCSession.isSupported() else { availability = .unsupported; return }
        let bridge = Bridge(inbox: inbox) { [weak self] availability in
            Task { @MainActor in self?.availability = availability }
        } onStatus: { [weak self] status in
            Task { @MainActor in
                self?.status = status
                self?.statusDate = Date()
            }
        }
        self.bridge = bridge
        WCSession.default.delegate = bridge
        WCSession.default.activate()
    }

    func start(_ info: SessionInfo) async -> LinkReply { await ask(.start(info)) }
    func stop() async -> LinkReply { await ask(.stop) }

    /// Queued by the system: it reaches the Watch even if that app is closed now.
    nonisolated static func acknowledge(_ ack: SyncAck) {
        ackLock.withLock {
            let waiting = UserDefaults.standard.array(forKey: "waitingAcks") ?? []
            UserDefaults.standard.set(waiting + [LinkMessage.ack(ack).dictionary], forKey: "waitingAcks")
        }
        sendWaitingAcks()
    }

    nonisolated private static let ackLock = NSLock()

    nonisolated static func sendWaitingAcks() {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
        ackLock.withLock {
            for case let message as [String: Any] in UserDefaults.standard.array(forKey: "waitingAcks") ?? [] {
                WCSession.default.transferUserInfo(message)
            }
            UserDefaults.standard.removeObject(forKey: "waitingAcks")
        }
    }

    private func ask(_ message: LinkMessage) async -> LinkReply {
        guard availability == .reachable else {
            return LinkReply(ok: false, reason: "Chưa kết nối được với Watch. Hãy mở app trên Watch.")
        }
        return await withCheckedContinuation { continuation in
            WCSession.default.sendMessage(message.dictionary) { reply in
                continuation.resume(returning: LinkReply(dictionary: reply) ?? LinkReply(ok: false, reason: "Watch trả lời không đọc được."))
            } errorHandler: { _ in
                continuation.resume(returning: LinkReply(ok: false, reason: "Watch không trả lời. Hãy mở app trên Watch rồi thử lại."))
            }
        }
    }

    /// WatchConnectivity calls back on its own queue, so this object holds no mutable state.
    private final class Bridge: NSObject, WCSessionDelegate, Sendable {
        private let inbox: TransferInbox
        private let onAvailability: @Sendable (Availability) -> Void
        private let onStatus: @Sendable (WatchStatus) -> Void

        init(inbox: TransferInbox, onAvailability: @escaping @Sendable (Availability) -> Void,
             onStatus: @escaping @Sendable (WatchStatus) -> Void) {
            self.inbox = inbox
            self.onAvailability = onAvailability
            self.onStatus = onStatus
        }

        private func report(_ session: WCSession) {
            if session.activationState != .activated { onAvailability(.unreachable) }
            else if !session.isPaired { onAvailability(.notPaired) }
            else if !session.isWatchAppInstalled { onAvailability(.appMissing) }
            else { onAvailability(session.isReachable ? .reachable : .unreachable) }
        }

        func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
            report(session)
            WatchLink.sendWaitingAcks()
            let inbox = inbox
            Task { await inbox.drain() }
        }

        func sessionDidBecomeInactive(_ session: WCSession) { report(session) }

        func sessionDidDeactivate(_ session: WCSession) {
            // Another Watch was paired; the new one needs a fresh activation.
            session.activate()
        }

        func sessionWatchStateDidChange(_ session: WCSession) { report(session) }
        func sessionReachabilityDidChange(_ session: WCSession) { report(session) }

        func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { receive(message) }

        func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
            receive(message)
            replyHandler(LinkReply(ok: true).dictionary)
        }

        private func receive(_ message: [String: Any]) {
            if case .status(let status) = LinkMessage(dictionary: message) { onStatus(status) }
        }

        func session(_ session: WCSession, didReceive file: WCSessionFile) {
            guard let metadata = file.metadata.flatMap(TransferMetadata.init(dictionary:)) else { return }
            try? inbox.accept(file: file.fileURL, metadata: metadata)
            let inbox = inbox
            Task { await inbox.drain() }
        }
    }
}
