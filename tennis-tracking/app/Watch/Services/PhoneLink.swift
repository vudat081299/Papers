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

    /// Wakes the app on the iPhone when it is closed.
    func ask(_ question: HoldingQuestion) async -> HoldingReply {
        guard isReachable else { return .silent }
        return await withCheckedContinuation { continuation in
            let answer = FirstAnswer(continuation)
            session.sendMessage(LinkMessage.have(question).dictionary) { reply in
                answer.take(HoldingReply(dictionary: reply))
            } errorHandler: { error in
                Log.fail(.transfer, "ask the iPhone what it has", error)
                answer.take(.silent)
            }
            DispatchQueue.global().asyncAfter(deadline: .now() + RecorderLimits.askTimeout) { answer.take(.silent) }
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
        case .status, .block, .request, .have, .none:
            answer(LinkReply(ok: false, reason: "Watch không hiểu yêu cầu. Hãy cập nhật app trên cả hai máy."))
        }
    }
}

/// The answer or the end of the patience, whichever comes first.
private final class FirstAnswer: @unchecked Sendable {
    private let lock = NSLock()
    private var continuation: CheckedContinuation<HoldingReply, Never>?

    init(_ continuation: CheckedContinuation<HoldingReply, Never>) { self.continuation = continuation }

    func take(_ reply: HoldingReply) {
        let waiting = lock.withLock {
            defer { continuation = nil }
            return continuation
        }
        waiting?.resume(returning: reply)
    }
}

extension PhoneLink {
    var reach: PhoneReach {
        guard session.activationState == .activated else { return .apart }
        // What the system says about the app there can be old; a phone that answers has it.
        if session.isReachable { return .connected }
        if !session.isCompanionAppInstalled { return .appMissing }
        return session.iOSDeviceNeedsUnlockAfterRebootForReachability ? .locked : .apart
    }
}

extension PhoneLink: FileSender {
    var canSend: Bool { session.activationState == .activated && (session.isCompanionAppInstalled || session.isReachable) }

    func outgoing() -> [OutgoingFile] {
        session.outstandingFileTransfers.compactMap { transfer in
            transfer.file.metadata.flatMap(TransferMetadata.init(dictionary:)).map { OutgoingFile(metadata: $0, share: transfer.progress.fractionCompleted) }
        }
    }

    func send(_ file: URL, metadata: TransferMetadata) {
        session.transferFile(file, metadata: metadata.dictionary)
    }

    func cancel(where isUnwanted: (TransferMetadata) -> Bool) {
        for transfer in session.outstandingFileTransfers
        where transfer.file.metadata.flatMap(TransferMetadata.init(dictionary:)).map(isUnwanted) == true {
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
