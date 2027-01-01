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

        /// What the system says, unless the Watch proves it wrong: its word about the app there can be old. `wasHeard`: the app on the Watch has spoken.
        init(isActivated: Bool, isPaired: Bool, isInstalled: Bool, isReachable: Bool, wasHeard: Bool) {
            if !isActivated { self = .unreachable }
            else if !isPaired { self = .notPaired }
            else if isReachable { self = .reachable }
            else { self = isInstalled || wasHeard ? .unreachable : .appMissing }
        }
    }

    private(set) var availability: Availability = .unreachable
    /// The app on the Watch has spoken, and the system has not said since that it was removed.
    @ObservationIgnored private var wasHeard = false
    @ObservationIgnored private var wasInstalled = false
    private(set) var status: WatchStatus?
    private(set) var statusDate: Date?
    /// The session the Watch records now, `nil` once it says otherwise or has been silent for too long to know. Changes rarely, unlike `status`.
    private(set) var recordingID: String?
    /// `recordingID` has changed; with the session that is no longer recorded.
    @ObservationIgnored var onRecordingChange: ((String?) -> Void)?
    /// The wrist as it moves, while a `PhoneState` asks for it. In the order in which the Watch sent it.
    @ObservationIgnored var onLive: ((LivePacket) -> Void)?
    @ObservationIgnored private var silence: Task<Void, Never>?
    /// The player pressed a block button on the Watch.
    @ObservationIgnored var onBlock: ((BlockPress) -> Void)?
    /// The player pressed a button for the camera on the Watch. `nil` while nothing is filmed.
    @ObservationIgnored var onRequest: ((PhoneRequest) -> LinkReply)?
    /// Swings of the last seconds, in Unix time. They come with a status, whatever session it is about.
    @ObservationIgnored var onSwings: ((RecentSwings) -> Void)?
    @ObservationIgnored private var bridge: Bridge?
    @ObservationIgnored private var upkeep: Task<Void, Never>?

    /// Status messages come every three seconds; three missed ones mean it is out of date.
    func isFresh(now: Date = Date()) -> Bool {
        statusDate.map { now.timeIntervalSince($0) < TennisConfig.statusIntervalSeconds * 3 + 1 } ?? false
    }

    /// As far as anyone can know now.
    var isRecording: Bool { isFresh() && status?.state == .recording }

    func activate(inbox: TransferInbox) {
        guard WCSession.isSupported() else { availability = .unsupported; return }
        let bridge = Bridge(inbox: inbox) { [weak self] in
            Task { @MainActor in
                self?.look()
            }
        } onStatus: { [weak self] status in
            Task { @MainActor in self?.take(status) }
        } onBlock: { [weak self] press in
            Task { @MainActor in self?.onBlock?(press) }
        } onRequest: { [weak self] request, answer in
            Task { @MainActor in answer(self?.onRequest?(request) ?? LinkReply(ok: false, reason: "iPhone không đang quay buổi này.")) }
        } onLive: { [weak self] packet in
            // The main queue keeps the order; tasks do not promise it.
            DispatchQueue.main.async { [weak self] in MainActor.assumeIsolated { self?.onLive?(packet) } }
        }
        self.bridge = bridge
        WCSession.default.delegate = bridge
        WCSession.default.activate()
        // Files that could not be stored are fetched again without the player having to do anything.
        upkeep = Task { [weak self] in
            while !Task.isCancelled {
                if WCSession.default.activationState == .activated {
                    for id in await inbox.takeRequests() {
                        Log.note(.transfer, "asking the Watch for \(id) again")
                        WCSession.default.transferUserInfo(LinkMessage.resend(sessionID: id).dictionary)
                    }
                    Self.sendWaitingAcks()
                }
                // The system does not always tell when the app arrives on the Watch.
                for _ in 0..<12 {
                    try? await Task.sleep(for: .seconds(5))
                    self?.look()
                }
            }
        }
    }

    /// Asks the system again.
    func look() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        if wasInstalled, !session.isWatchAppInstalled { wasHeard = false }
        wasInstalled = session.isWatchAppInstalled
        let new = Availability(isActivated: session.activationState == .activated, isPaired: session.isPaired, isInstalled: session.isWatchAppInstalled,
                               isReachable: session.isReachable, wasHeard: wasHeard)
        guard new != availability else { return }
        Log.note(.watch, "the Watch is \(new)")
        availability = new
    }

    func take(_ new: WatchStatus) {
        status = new
        statusDate = Date()
        if !wasHeard {
            wasHeard = true
            look()
        }
        if let swings = new.swings { onSwings?(swings) }
        note(recording: new.state == .recording && !new.sessionID.isEmpty ? new.sessionID : nil)
        silence?.cancel()
        silence = Task { [weak self] in
            try? await Task.sleep(for: .seconds(TennisConfig.statusIntervalSeconds * 3 + 1))
            if !Task.isCancelled { self?.note(recording: nil) }
        }
    }

    private func note(recording id: String?) {
        guard id != recordingID else { return }
        let old = recordingID
        recordingID = id
        onRecordingChange?(old)
    }

    func start(_ info: SessionInfo, byPlayer: Bool) async -> LinkReply { await start(info, byPlayer: byPlayer, resume: false) }
    func start(_ info: SessionInfo, byPlayer: Bool, resume: Bool) async -> LinkReply { await ask(.start(info, byPlayer: byPlayer, resume: resume)) }
    func stop(_ sessionID: String) async -> LinkReply { await ask(.stop(sessionID: sessionID)) }

    /// `stored`: also leave it with the system, which hands it over when the Watch app opens or comes back in reach.
    func push(_ state: PhoneState, stored: Bool) {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
        let message = LinkMessage.phone(state).dictionary
        if stored {
            do {
                try WCSession.default.updateApplicationContext(message)
            } catch {
                Log.fail(.watch, "leave the state for the Watch", error)
            }
        }
        if availability == .reachable { WCSession.default.sendMessage(message, replyHandler: nil, errorHandler: nil) }
    }

    /// Queued by the system: it reaches the Watch even if that app is closed now.
    nonisolated static func acknowledge(_ ack: SyncAck) {
        changeWaitingAcks { $0.add(ack) }
        sendWaitingAcks()
    }

    nonisolated private static let ackLock = NSLock()
    nonisolated private static let acksKey = "waitingAcks"

    /// Kept until the system has delivered them.
    @discardableResult
    nonisolated private static func changeWaitingAcks(_ change: (inout WaitingAcks) -> Void = { _ in }) -> WaitingAcks {
        ackLock.withLock {
            let old = WaitingAcks(stored: UserDefaults.standard.array(forKey: acksKey) ?? [])
            var new = old
            change(&new)
            if new != old { UserDefaults.standard.set(new.stored, forKey: acksKey) }
            return new
        }
    }

    nonisolated fileprivate static func finished(_ userInfo: [String: Any], isDelivered: Bool) {
        guard isDelivered, case .ack(let ack) = LinkMessage(dictionary: userInfo) else { return }
        changeWaitingAcks { $0.delivered(ack) }
    }

    nonisolated static func sendWaitingAcks() {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
        let onTheirWay = WCSession.default.outstandingUserInfoTransfers.compactMap { SyncAck(dictionary: $0.userInfo) }
        for ack in changeWaitingAcks().unsent(onTheirWay) { WCSession.default.transferUserInfo(LinkMessage.ack(ack).dictionary) }
    }

    private func ask(_ message: LinkMessage) async -> LinkReply {
        guard availability == .reachable else {
            return LinkReply(ok: false, reason: "Chưa kết nối được với Watch. Hãy mở app trên Watch.")
        }
        return await withCheckedContinuation { continuation in
            WCSession.default.sendMessage(message.dictionary) { reply in
                continuation.resume(returning: LinkReply(dictionary: reply) ?? LinkReply(ok: false, reason: "Watch trả lời không đọc được."))
            } errorHandler: { error in
                Log.fail(.watch, "message to the Watch", error)
                continuation.resume(returning: LinkReply(ok: false, reason: "Watch không trả lời. Hãy mở app trên Watch rồi thử lại."))
            }
        }
    }

    /// Can be called from any thread.
    private struct Answer: @unchecked Sendable {
        let handler: ([String: Any]) -> Void
        func callAsFunction(_ reply: LinkReply) { handler(reply.dictionary) }
        func callAsFunction(_ answer: HoldingAnswer) { handler(answer.dictionary) }
    }

    /// WatchConnectivity calls back on its own queue, so this object holds no mutable state.
    private final class Bridge: NSObject, WCSessionDelegate, Sendable {
        private let inbox: TransferInbox
        private let onChange: @Sendable () -> Void
        private let onStatus: @Sendable (WatchStatus) -> Void
        private let onBlock: @Sendable (BlockPress) -> Void
        private let onRequest: @Sendable (PhoneRequest, Answer) -> Void
        private let onLive: @Sendable (LivePacket) -> Void

        init(inbox: TransferInbox, onChange: @escaping @Sendable () -> Void,
             onStatus: @escaping @Sendable (WatchStatus) -> Void, onBlock: @escaping @Sendable (BlockPress) -> Void,
             onRequest: @escaping @Sendable (PhoneRequest, Answer) -> Void,
             onLive: @escaping @Sendable (LivePacket) -> Void) {
            self.inbox = inbox
            self.onChange = onChange
            self.onStatus = onStatus
            self.onBlock = onBlock
            self.onRequest = onRequest
            self.onLive = onLive
        }

        func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
            if let error { Log.fail(.transfer, "activate WatchConnectivity", error) }
            onChange()
            WatchLink.sendWaitingAcks()
            let inbox = inbox
            Task { await inbox.drain() }
        }

        func sessionDidBecomeInactive(_ session: WCSession) { onChange() }

        func sessionDidDeactivate(_ session: WCSession) {
            // Another Watch was paired; the new one needs a fresh activation.
            session.activate()
        }

        func sessionWatchStateDidChange(_ session: WCSession) { onChange() }
        func sessionReachabilityDidChange(_ session: WCSession) {
            onChange()
            if session.isReachable { WatchLink.sendWaitingAcks() }
        }

        func session(_ session: WCSession, didFinish userInfoTransfer: WCSessionUserInfoTransfer, error: Error?) {
            if let error { Log.fail(.transfer, "deliver a word to the Watch", error) }
            WatchLink.finished(userInfoTransfer.userInfo, isDelivered: error == nil)
        }

        func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { receive(message) }

        func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
            let answer = Answer(handler: replyHandler)
            switch LinkMessage(dictionary: message) {
            case .request(let request): onRequest(request, answer)
            case .have(let question):
                let inbox = inbox
                Task { answer(await inbox.answer(question)) }
            default:
                receive(message)
                answer(LinkReply(ok: true))
            }
        }

        /// The Watch sends the next packets only while the last ones are answered.
        func session(_ session: WCSession, didReceiveMessageData messageData: Data, replyHandler: @escaping (Data) -> Void) {
            replyHandler(Data())
            if let packet = try? LivePacket.decode(messageData) { onLive(packet) }
        }

        private func receive(_ message: [String: Any]) {
            switch LinkMessage(dictionary: message) {
            case .status(let status): onStatus(status)
            case .block(let press): onBlock(press)
            default: break
            }
        }

        func session(_ session: WCSession, didReceive file: WCSessionFile) {
            guard let metadata = file.metadata.flatMap(TransferMetadata.init(dictionary:)) else {
                return Log.note(.transfer, "a file from the Watch without readable details: \(file.metadata?.keys.sorted() ?? [])")
            }
            try? inbox.accept(file: file.fileURL, metadata: metadata)
            let inbox = inbox
            Task { await inbox.drain() }
        }
    }
}
