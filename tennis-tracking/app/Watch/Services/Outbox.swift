import Foundation
import Observation
import TennisCore

/// The finished sessions on this Watch and how far all of them are on their way to the iPhone. Decides when to ask the iPhone what it has;
/// what follows from the answer is `TransferQueue`'s.
@MainActor
@Observable
final class Outbox {
    private(set) var items: [TransferQueue.Item] = []
    /// `nil` while there is nothing to send.
    private(set) var status: TransferStatus?
    /// When the iPhone last confirmed that it has everything.
    private(set) var confirmedAt = UserDefaults.standard.object(forKey: Outbox.confirmedKey) as? Date
    /// The iPhone has everything, and a moment ago it had not or nobody knew.
    @ObservationIgnored var onAllReceived: (() -> Void)?

    @ObservationIgnored private let queue: TransferQueue
    @ObservationIgnored private let link: PhoneLink
    @ObservationIgnored private var pace = TransferPace()
    @ObservationIgnored private var stall = TransferStall()
    @ObservationIgnored private var isStuck = false
    @ObservationIgnored private var trouble: TransferStatus.Trouble?
    /// Nobody looks at the list, and the radio is for the recording.
    @ObservationIgnored private var isRecording = false
    @ObservationIgnored private var retry: Task<Void, Never>?

    @ObservationIgnored private var isAsking = false
    @ObservationIgnored private var isAskedByPlayer = false
    /// Comes after the question under way.
    @ObservationIgnored private var nextReason: TransferQueue.Reason?
    @ObservationIgnored private var soon: Task<Void, Never>?
    @ObservationIgnored private var askedAt = Date.distantPast

    private static let confirmedKey = "transfer_confirmed_at"

    init(store: SessionStore, link: PhoneLink) {
        queue = TransferQueue(store: store, sender: link)
        self.link = link
    }

    var waitingFiles: Int { items.filter { $0.state == .sending }.reduce(0) { $0 + $1.waitingFiles } }
    private var hasWaiting: Bool { items.contains(where: \.isOnItsWay) }

    /// The session being recorded now is left alone.
    func setRecording(_ id: String?) async {
        isRecording = id != nil
        await queue.setRecording(id)
    }

    /// The recording that is watched live, `nil` when nobody watches. Say it again every few seconds: two calls close together may change places.
    func setLive(_ id: String?) { Task { await queue.setLive(id) } }

    /// A chunk of the session being recorded travels as soon as it is closed.
    func send(_ chunk: MotionChunkInfo, of session: SessionInfo) async {
        await queue.add(chunk, of: session)
        await queue.pump()
    }

    /// Looks at the disk again. Returns the sessions a crash had left open.
    @discardableResult
    func refresh() async -> [String] {
        var rescued: [String] = []
        do { rescued = try await queue.refresh() } catch { Log.fail(.transfer, "read the sessions on disk", error) }
        await show()
        return rescued
    }

    /// Also picks up a session whose files could not be closed the first time.
    func send() async {
        // Whoever did not answer may do so now.
        if trouble == .noAnswer { trouble = nil }
        await refresh()
        await queue.pump()
        await show()
        askSoon()
    }

    func delete(_ id: String) async throws {
        try await queue.delete(id)
        await show()
    }

    func acknowledge(_ ack: SyncAck) async {
        await queue.acknowledge(ack)
        await show()
    }

    func finished(_ metadata: TransferMetadata, delivered: Bool) async {
        await queue.finished(metadata, delivered: delivered)
        await show()
        if !delivered {
            retryLater()
        } else if hasWaiting, waitingFiles == 0 {
            // Normally the ack is faster, and nothing is asked.
            askSoon()
        }
    }

    /// Called every few seconds while the app runs: a file under way and a transfer that stands still send no event.
    func look() async {
        if !isRecording, hasWaiting || trouble != nil { await show() }
    }

    // MARK: Asking the iPhone

    /// "Đồng bộ"
    func sync() async { await ask(.player) }

    func phoneLost(_ id: String) async { await ask(.lost(id)) }

    /// Several reasons close together make one question.
    private func askSoon() {
        guard soon == nil else { return }
        let wait = max(RecorderLimits.askDelay, RecorderLimits.askPause - Date().timeIntervalSince(askedAt))
        soon = Task { [weak self] in
            try? await Task.sleep(for: .seconds(wait))
            guard let self else { return }
            soon = nil
            if hasWaiting, !isRecording, link.reach == .connected { await ask(.automatic) }
        }
    }

    private func ask(_ reason: TransferQueue.Reason) async {
        if reason == .player { isAskedByPlayer = true }
        updateStatus()
        guard !isAsking else {
            if reason != .automatic, nextReason != .player { nextReason = reason }
            return
        }
        isAsking = true
        var now: TransferQueue.Reason? = reason
        while let reason = now {
            nextReason = nil
            await askOnce(reason)
            now = nextReason
        }
        isAsking = false
    }

    private func askOnce(_ reason: TransferQueue.Reason) async {
        let hadWaiting = hasWaiting, began = Date(), link = link
        let outcome = await queue.sync(reason) { await link.ask($0) }
        askedAt = Date()
        if outcome != .settled { Log.note(.transfer, "asked the iPhone what it has (\(reason)): \(outcome)") }
        if reason == .player {
            // Long enough to be read, also when nobody is there to ask.
            try? await Task.sleep(for: .seconds(max(0, RecorderLimits.askShown - askedAt.timeIntervalSince(began))))
            isAskedByPlayer = false
            stall.restart(now: Date().timeIntervalSince1970)
        }
        switch outcome {
        case .settled: trouble = nil
        case .phoneFull: trouble = .phoneFull
        // While files go, silence hurts nobody; once they are all there, only the answer is missing.
        case .noAnswer: if reason == .player || waitingFiles == 0 { trouble = .noAnswer }
        }
        await show()
        // With something on its way `show` has noticed it.
        if reason == .player, outcome == .settled, !hadWaiting, !hasWaiting { confirm() }
    }

    // MARK: Showing

    private func show() async {
        let old = items, new = await queue.items()
        let now = Date().timeIntervalSince1970
        // Time apart is no time the files had.
        if isRecording || link.reach != .connected {
            stall.restart(now: now)
            pace.restart()
        }
        pace.take(new, now: now)
        let verdict = stall.check(new, now: now)
        isStuck = verdict == .stuck
        if verdict == .tryAgain { Task { await ask(.stall) } }
        // It gets files, whatever it did not say.
        if trouble == .noAnswer, Self.sent(new) > Self.sent(old) { trouble = nil }
        if trouble == .phoneFull, !new.contains(where: \.isOnItsWay) { trouble = nil }
        let hadWaiting = hasWaiting
        if new != items { items = new }
        updateStatus()
        if hadWaiting, !hasWaiting, !isRecording { confirm() }
    }

    private static func sent(_ items: [TransferQueue.Item]) -> Double { items.reduce(0) { $0 + $1.sentBytes } }

    private func updateStatus() {
        let new = TransferStatus(items, reach: link.reach, isAsking: isAskedByPlayer, trouble: trouble, isStuck: isStuck, pace: pace)
        if new != status { status = new }
    }

    private func confirm() {
        guard items.contains(where: { $0.state == .acknowledged }) else { return }
        confirmedAt = Date()
        UserDefaults.standard.set(confirmedAt, forKey: Self.confirmedKey)
        onAllReceived?()
    }

    private func retryLater() {
        guard retry == nil else { return }
        retry = Task { [weak self] in
            try? await Task.sleep(for: .seconds(RecorderLimits.transferRetrySeconds))
            self?.retry = nil
            await self?.send()
        }
    }
}

#if targetEnvironment(simulator)
extension Outbox {
    /// A list put together by hand, for pictures.
    func pose(_ items: [TransferQueue.Item], _ status: TransferStatus?) {
        self.items = items
        self.status = status
        confirmedAt = Date()
    }
}
#endif
