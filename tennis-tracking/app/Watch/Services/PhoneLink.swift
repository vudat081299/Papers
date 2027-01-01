import Foundation
import TennisCore
import WatchConnectivity

/// The only place that talks to `WCSession`. Its callbacks arrive on a background thread and leave as events.
final class PhoneLink: NSObject, @unchecked Sendable {
    /// Can be called from any thread.
    struct Answer: @unchecked Sendable {
        fileprivate let handler: (([String: Any]) -> Void)?
        func callAsFunction(_ reply: LinkReply) { handler?(reply.dictionary) }
    }

    enum Event: Sendable {
        case activated
        case reachabilityChanged
        case start(SessionInfo, byPlayer: Bool, resume: Bool, Answer)
        case stop(sessionID: String, Answer)
        /// `stored`: it waited in the system and may be old.
        case phone(PhoneState, stored: Bool)
        case player(LinkPlayer)
        case resend(sessionID: String)
        case acknowledged(SyncAck)
        case fileFinished(TransferMetadata, delivered: Bool)
    }

    /// Set once, before the first callback can come.
    private var onEvent: @Sendable (Event) -> Void = { _ in }
    private var session: WCSession { .default }

    func activate(onEvent: @escaping @Sendable (Event) -> Void) {
        guard WCSession.isSupported() else { return }
        self.onEvent = onEvent
        session.delegate = self
        session.activate()
    }

    var isReachable: Bool { session.activationState == .activated && session.isReachable }
    var hasContentPending: Bool { session.activationState != .activated || session.hasContentPending }

    /// Repeated every few seconds by the caller, so a message that does not arrive is not worth an error.
    func send(_ message: LinkMessage) {
        guard isReachable else { return }
        session.sendMessage(message.dictionary, replyHandler: nil, errorHandler: nil)
    }

    func ask(_ request: PhoneRequest, onReply: @escaping @Sendable (LinkReply) -> Void) {
        guard isReachable else { return onReply(LinkReply(ok: false, reason: "Chưa nối được với iPhone.")) }
        session.sendMessage(LinkMessage.request(request).dictionary) { reply in
            onReply(LinkReply(dictionary: reply) ?? LinkReply(ok: false, reason: "iPhone trả lời không đọc được."))
        } errorHandler: { error in
            Log.fail(.session, "ask the iPhone", error)
            onReply(LinkReply(ok: false, reason: "iPhone không trả lời."))
        }
    }

    /// `onDone`: the iPhone answered or the packet failed; either way it is no longer on its way.
    func sendLive(_ packet: Data, onDone: @escaping @Sendable () -> Void) {
        guard isReachable else { return onDone() }
        session.sendMessageData(packet, replyHandler: { _ in onDone() }, errorHandler: { _ in onDone() })
    }

    private func receive(_ message: [String: Any], _ answer: Answer) {
        switch LinkMessage(dictionary: message) {
        case .start(let info, let byPlayer, let resume): onEvent(.start(info, byPlayer: byPlayer, resume: resume, answer))
        case .stop(let id): onEvent(.stop(sessionID: id, answer))
        case .ack(let ack):
            onEvent(.acknowledged(ack))
            answer(LinkReply(ok: true))
        case .phone(let state):
            onEvent(.phone(state, stored: false))
            answer(LinkReply(ok: true))
        case .resend(let id): onEvent(.resend(sessionID: id))
        case .status, .block, .request, .none:
            answer(LinkReply(ok: false, reason: "Watch không hiểu yêu cầu. Hãy cập nhật app trên cả hai máy."))
        }
    }
}

extension PhoneLink: FileSender {
    var canSend: Bool { session.activationState == .activated && session.isCompanionAppInstalled }

    func queued() -> [TransferMetadata] {
        session.outstandingFileTransfers.compactMap {
            $0.file.metadata.flatMap(TransferMetadata.init(dictionary:))
        }
    }

    func send(_ file: URL, metadata: TransferMetadata) {
        session.transferFile(file, metadata: metadata.dictionary)
    }

    func cancel(sessionID: String) {
        for transfer in session.outstandingFileTransfers
        where transfer.file.metadata.flatMap(TransferMetadata.init(dictionary:))?.sessionID == sessionID {
            transfer.cancel()
        }
    }
}

extension PhoneLink: WCSessionDelegate {
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        if let error { Log.fail(.transfer, "activate WatchConnectivity", error) }
        guard activationState == .activated else { return }
        onEvent(.activated)
        readContext(session.receivedApplicationContext)
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        readContext(applicationContext)
    }

    private func readContext(_ context: [String: Any]) {
        if let player = LinkPlayer(context: context) { onEvent(.player(player)) }
        if case .phone(let state) = LinkMessage(dictionary: context) { onEvent(.phone(state, stored: true)) }
    }

    func sessionReachabilityDidChange(_ session: WCSession) { onEvent(.reachabilityChanged) }

    func sessionCompanionAppInstalledDidChange(_ session: WCSession) { onEvent(.reachabilityChanged) }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        receive(message, Answer(handler: nil))
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any],
                 replyHandler: @escaping ([String: Any]) -> Void) {
        receive(message, Answer(handler: replyHandler))
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        receive(userInfo, Answer(handler: nil))
    }

    func session(_ session: WCSession, didFinish fileTransfer: WCSessionFileTransfer, error: Error?) {
        if let error { Log.fail(.transfer, "send a file", error) }
        guard let metadata = fileTransfer.file.metadata.flatMap(TransferMetadata.init(dictionary:)) else { return }
        onEvent(.fileFinished(metadata, delivered: error == nil))
    }
}
