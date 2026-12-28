import Foundation
import Observation
import TennisCore

/// What the session list shows for one session.
struct SessionCard: Identifiable, Equatable, Sendable {
    var info: SessionInfo
    var hasVideo: Bool
    var hasMotion: Bool
    var videoSeconds: Double
    var strokeCount: Int?
    var recordedCount: Int
    var bytes: Int64
    var id: String { info.sessionID }
    var date: Date { info.startedDate ?? .distantPast }
}

/// Owns the services and the list of sessions. Screens read from here; they never touch files.
@MainActor
@Observable
final class AppModel {
    let settings: AppSettings
    let link = WatchLink()
    let analysis: AnalysisCenter
    private(set) var sessions: [SessionCard]?
    private(set) var trials: [Trial] = []
    var error: String?

    @ObservationIgnored let repository: SessionRepository
    @ObservationIgnored private let trialStore: TrialStore
    @ObservationIgnored private lazy var inbox = makeInbox()
    @ObservationIgnored private let support: URL
    /// Closes the films that the last launch left open.
    @ObservationIgnored private(set) var recovery: Task<Void, Never>?

    init() throws {
        settings = AppSettings()
        repository = try SessionRepository.onDevice()
        support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        trialStore = TrialStore(url: support.appendingPathComponent("trials.json"))
        analysis = AnalysisCenter(repository: repository)
    }

    /// Once per launch, before any screen exists: the system also starts the app in the background, only to hand over a file.
    func begin() {
        guard recovery == nil else { return }
        // Files on their way to a session folder; the Watch keeps its own copy until they have arrived.
        SessionRepository.excludeFromBackup(inbox.folder)
        link.activate(inbox: inbox)
        let recovery = Task { await closeInterruptedRecordings() }
        self.recovery = recovery
        Task {
            await loadTrials()
            await recovery.value
            await inbox.drain()
            await reload()
            Log.note(.app, "opened, \(sessions?.count ?? 0) sessions")
            for card in sessions ?? [] { await analysis.refresh(card.id) }
            await inbox.acknowledgeWholeSessions()
        }
    }

    private func makeInbox() -> TransferInbox {
        let template = settings.newSession(phoneModel: nil)
        return TransferInbox(folder: support.appendingPathComponent("Inbox", isDirectory: true), repository: repository) { id in
            // Only for a Watch that sent no session details; the date is the day the file arrived.
            SessionInfo(sessionID: id, playerID: template.playerID, racketHand: template.racketHand, watchWrist: template.watchWrist)
        } onEvent: { [weak self] event in
            switch event {
            case .complete(let ack), .discarded(let ack): WatchLink.acknowledge(ack)
            default: break
            }
            Task { @MainActor in await self?.handle(event) }
        }
    }

    private func loadTrials() async {
        await updateTrials(or: "Không đọc được các phiên thử nghiệm. File vẫn còn nguyên trong máy; app sẽ không ghi đè lên nó.") { try await $0.load() }
    }

    func reload() async {
        do {
            sessions = try await Self.cards(repository)
        } catch {
            Log.fail(.data, "read the list of sessions", error)
            sessions = sessions ?? []
            self.error = "Không đọc được danh sách buổi chơi."
        }
    }

    /// Rows of every session, oldest first, for answers that need more than one.
    func allRows() async -> [SessionRows] { await Self.rows(repository) }

    func delete(_ id: String) async {
        await analysis.release(id)
        do {
            try await inbox.delete(id)
        } catch {
            Log.fail(.data, "delete a session", error)
            self.error = "Chưa xoá được buổi này. Hãy thử lại."
            return await reload()
        }
        await updateTrials(or: Self.trialIsBehind) { try await $0.forgetSession(id) }
        await reload()
    }

    func setDrill(_ drill: String, session id: String) async {
        do {
            let name = drill.trimmingCharacters(in: .whitespacesAndNewlines)
            try await repository.updateInfo(id) { $0.drill = name.isEmpty ? nil : name }
        } catch {
            Log.fail(.data, "save the drill", error)
            self.error = "Chưa lưu được tên bài tập."
        }
        await reload()
    }

    /// Watch-only sessions that could belong to a video-only one: started within three hours of it.
    func watchPartners(of card: SessionCard) -> [SessionCard] {
        guard card.hasVideo, !card.hasMotion else { return [] }
        return (sessions ?? [])
            .filter { $0.hasMotion && !$0.hasVideo && abs($0.date.timeIntervalSince(card.date)) < 3 * 3600 }
            .sorted { abs($0.date.timeIntervalSince(card.date)) < abs($1.date.timeIntervalSince(card.date)) }
    }

    @discardableResult
    func merge(video phoneID: String, intoWatch watchID: String) async -> Bool {
        await analysis.release(phoneID)
        await analysis.release(watchID)
        do {
            try await repository.merge(video: phoneID, intoWatch: watchID)
        } catch {
            Log.fail(.data, "join two recordings", error)
            self.error = "Chưa ghép được hai bản ghi. Dữ liệu vẫn còn nguyên."
            await reload()
            return false
        }
        await updateTrials(or: Self.trialIsBehind) { try await $0.renameSession(phoneID, to: watchID) }
        await reload()
        await analysis.refresh(watchID)
        return true
    }

    /// After a recording ends: join with the session the Watch started alone, if it has already arrived.
    func recordingFinished(_ id: String) async -> String {
        repository.excludeVideoFromBackup(id)
        await reload()
        if let watchID = try? await repository.work(id).watchSessionID, sessions?.contains(where: { $0.id == watchID && !$0.hasVideo }) == true,
           await merge(video: id, intoWatch: watchID) {
            return watchID
        }
        await analysis.refresh(id)
        return id
    }

    func save(_ trial: Trial) async {
        await updateTrials(or: "Chưa lưu được phiên thử nghiệm.") { try await $0.save(trial) }
    }

    func deleteTrial(_ id: String) async {
        await updateTrials(or: "Chưa xoá được phiên thử nghiệm.") { try await $0.delete(id) }
    }

    /// The session itself is already changed; only its trial is not.
    private static let trialIsBehind = "Chưa cập nhật được phiên thử nghiệm có buổi này."

    private func updateTrials(or message: String, _ change: (TrialStore) async throws -> [Trial]) async {
        do {
            trials = try await change(trialStore)
        } catch {
            Log.fail(.data, "update the trials", error)
            self.error = message
        }
    }

    private func handle(_ event: TransferEvent) async {
        switch event {
        case .progress(let id, let received, let total):
            analysis.progress(received: received, total: total, for: id)
            if sessions?.contains(where: { $0.id == id }) != true { await reload() }
        case .complete(let ack):
            await reload()
            // The phone may have finished its video long before this Watch recording arrived.
            for card in sessions ?? [] where card.hasVideo && !card.hasMotion {
                if let work = try? await repository.work(card.id), work.watchSessionID == ack.sessionID, !work.recordingOpen {
                    await merge(video: card.id, intoWatch: ack.sessionID)
                    return
                }
            }
            await analysis.refresh(ack.sessionID)
        case .discarded: break
        case .storageFull:
            error = "iPhone hết bộ nhớ nên chưa nhận được dữ liệu từ Watch. Hãy xoá bớt buổi cũ; app sẽ tự xin Watch gửi lại. Dữ liệu vẫn còn trong Watch."
        case .damaged:
            error = "Một phần dữ liệu từ Watch bị lỗi trên đường truyền. Hãy bấm Gửi lại trên Watch."
        }
    }

    private func closeInterruptedRecordings() async {
        for info in (try? await repository.sessions()) ?? [] where (try? await repository.work(info.sessionID))?.recordingOpen == true {
            do {
                try await repository.closeInterrupted(info.sessionID, seconds: MovieRecorder.playableSeconds)
            } catch {
                Log.fail(.session, "close an interrupted recording", error)
            }
        }
    }

    nonisolated private static func cards(_ repository: SessionRepository) async throws -> [SessionCard] {
        var cards: [SessionCard] = []
        for info in try await repository.sessions() {
            // One damaged file must not hide every other session.
            guard let bundle = try? await repository.bundle(info.sessionID) else {
                cards.append(SessionCard(info: info, hasVideo: false, hasMotion: false, videoSeconds: 0, strokeCount: nil, recordedCount: 0,
                                         bytes: await repository.size(info.sessionID)))
                continue
            }
            let rows = bundle.rows
            cards.append(SessionCard(info: info, hasVideo: bundle.hasVideo, hasMotion: bundle.manifest != nil,
                                     videoSeconds: bundle.videoDuration, strokeCount: bundle.strokes == nil ? nil : rows.count,
                                     recordedCount: rows.filter { $0.outcome != nil }.count, bytes: await repository.size(info.sessionID)))
        }
        return cards
    }

    nonisolated private static func rows(_ repository: SessionRepository) async -> [SessionRows] {
        var result: [SessionRows] = []
        for info in (try? await repository.sessions()) ?? [] {
            guard let bundle = try? await repository.bundle(info.sessionID), bundle.strokes != nil else { continue }
            result.append(SessionRows(bundle))
        }
        return result.sorted { ($0.info.startedAt, $0.info.sessionID) < ($1.info.startedAt, $1.info.sessionID) }
    }
}
