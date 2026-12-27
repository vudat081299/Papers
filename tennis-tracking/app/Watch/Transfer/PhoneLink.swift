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
        case start(SessionInfo, Answer)
        case stop(Answer)
        case acknowledged(SyncAck)
        case fileFinished(TransferMetadata, delivered: Bool)
    }

    private let onEvent: @Sendable (Event) -> Void
    private var session: WCSession { .default }

    init(onEvent: @escaping @Sendable (Event) -> Void) {
        self.onEvent = onEvent
        super.init()
    }

    func activate() {
        guard WCSession.isSupported() else { return }
        session.delegate = self
        session.activate()
    }

    var isReachable: Bool { session.activationState == .activated && session.isReachable }
    var hasContentPending: Bool { session.activationState != .activated || session.hasContentPending }

    /// For display only, so a status that does not arrive is not repeated.
    func send(_ status: WatchStatus) {
        guard isReachable else { return }
        session.sendMessage(LinkMessage.status(status).dictionary, replyHandler: nil, errorHandler: nil)
    }

    private func receive(_ message: [String: Any], _ answer: Answer) {
        switch LinkMessage(dictionary: message) {
        case .start(let info): onEvent(.start(info, answer))
        case .stop: onEvent(.stop(answer))
        case .ack(let ack):
            onEvent(.acknowledged(ack))
            answer(LinkReply(ok: true))
        case .status, .none:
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
        if activationState == .activated { onEvent(.activated) }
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
        guard let metadata = fileTransfer.file.metadata.flatMap(TransferMetadata.init(dictionary:)) else { return }
        onEvent(.fileFinished(metadata, delivered: error == nil))
    }
}
