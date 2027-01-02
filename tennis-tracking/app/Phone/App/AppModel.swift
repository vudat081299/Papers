import Foundation
import Observation
import TennisCore

/// Owns the services and the list of sessions. Screens read from here; they never touch files.
@MainActor
@Observable
final class AppModel {
    let settings: AppSettings
    let link = WatchLink()
    let analysis: AnalysisCenter
    let cloud: CloudCenter
    let health: HealthLog
    let body: BodySync
    /// The court lines marked last.
    let lines: CalibrationMemory
    private(set) var sessions: [SessionCard]?
    private(set) var trials: [Trial] = []
    /// Recordings that were joined with the Watch's own: its id by theirs. A screen may still show the old one.
    private(set) var replaced: [String: String] = [:]
    var error: String?

    @ObservationIgnored let repository: SessionRepository
    /// Every session there is to look at. What changes one goes through `repository`.
    @ObservationIgnored let library: SessionLibrary
    @ObservationIgnored private let trialStore: TrialStore
    @ObservationIgnored private let ways: StrokeWays
    @ObservationIgnored private lazy var inbox = makeInbox()
    @ObservationIgnored private let support: URL
    /// Closes the films that the last launch left open.
    @ObservationIgnored private(set) var recovery: Task<Void, Never>?

    convenience init() throws {
        let support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        self.init(repository: try SessionRepository.onDevice(), support: support, server: .bundled(), body: .health)
    }

    /// `support`: where everything is kept that is not part of a session. Without a `server` there are no accounts, so a test never calls the real one.
    /// Without a `body` nothing is asked of Health.
    init(repository: SessionRepository, support: URL, server: CloudConfig? = nil, body: BodySource = BodySource()) {
        settings = AppSettings()
        self.body = BodySync(settings: settings, source: body)
        self.repository = repository
        self.support = support
        let library = SessionLibrary(own: repository, copies: CopyStore(folder: support.appendingPathComponent("WebCopies", isDirectory: true)))
        self.library = library
        ways = StrokeWays(library: library)
        health = HealthLog(library: library)
        lines = CalibrationMemory(folder: support)
        trialStore = TrialStore(url: support.appendingPathComponent("trials.json"))
        analysis = AnalysisCenter(repository: repository) { folder, progress in try await FilmJoiner(folder: folder).join(progress: progress) }
        let client = server.map { CloudClient(config: $0, http: NetworkHTTP(), store: KeychainTokenStore()) }
        cloud = CloudCenter(client: client, repository: repository, copies: library.copies, ledger: support.appendingPathComponent("cloud.json"))
        cloud.surroundings = CloudCenter.Surroundings { [weak self] in
            self?.analysis.isMakingRoom ?? true
        } skipping: { [weak self] in
            Set([self?.analysis.current].compactMap { $0 })
        } answers: { [weak self] in
            WebAnswersSource(repository: repository, trials: self?.trials ?? [], hrMax: self?.settings.heartMax)
        } onNews: { [weak self] in
            await self?.list()
            self?.analysis.noteChange()
        }
    }

    /// Once per launch, before any screen exists: the system also starts the app in the background, only to hand over a file.
    func begin() {
        guard recovery == nil else { return }
        // Files on their way to a session folder; the Watch keeps its own copy until they have arrived.
        SessionRepository.excludeFromBackup(inbox.folder)
        link.onRecordingChange = { [weak self] ended in Task { await self?.watchRecordingChanged(ended) } }
        link.activate(inbox: inbox)
        let recovery = Task { await closeInterruptedRecordings() }
        self.recovery = recovery
        Task {
            await cloud.recall()
            await repository.rememberDeleted(TransferInbox.deletedSessions)
            await loadTrials()
            await recovery.value
            await inbox.drain()
            await reload()
            Log.note(.app, "opened, \(sessions?.count ?? 0) sessions")
            for card in sessions ?? [] where !card.isCopy { await analysis.refresh(card.id) }
            await inbox.acknowledgeWholeSessions()
            await cloud.start()
        }
    }

    private func makeInbox() -> TransferInbox {
        TransferInbox(folder: support.appendingPathComponent("Inbox", isDirectory: true), repository: repository) { [settings, library] id in
            var info = await settings.newSession(id: id, phoneModel: nil)
            // Recorded before the hands in the settings changed, or on another phone.
            if let copy = await library.copies.session(id) { (info.racketHand, info.watchWrist) = (copy.racketHand, copy.watchWrist) }
            return info
        } onEvent: { [weak self] event in
            switch event {
            case .complete(let ack), .discarded(let ack): WatchLink.acknowledge(ack)
            default: break
            }
            Task { @MainActor in await self?.handle(event) }
        }
    }

    private func loadTrials() async {
        await updateTrials(or: "Không đọc được các phiên thử. File vẫn còn nguyên trong máy; app sẽ không ghi đè lên nó.") { try await $0.load() }
    }

    func reload() async {
        await list()
        cloud.changed()
    }

    private func list() async {
        do {
            sessions = try await SessionCard.all(in: library).filter { !isOnlyBeingRecorded($0) }
        } catch {
            Log.fail(.data, "read the list of sessions", error)
            sessions = sessions ?? []
            self.error = "Không đọc được danh sách buổi chơi."
        }
    }

    /// The first files arrive while the Watch still records. Until it stops there is nothing to open and nothing to wait for.
    private func isOnlyBeingRecorded(_ card: SessionCard) -> Bool { card.id == link.recordingID && !card.hasVideo && !card.hasMotion }

    /// `ended`: the session the Watch no longer records, as far as anyone knows.
    private func watchRecordingChanged(_ ended: String?) async {
        await reload()
        if let ended, sessions?.contains(where: { $0.id == ended }) == true { await analysis.refresh(ended) }
    }

    /// Rows of every session, oldest first, for answers that need more than one.
    func allRows() async -> [SessionRows] { await SessionRows.all(in: library) }

    /// `sessions`: oldest first, see `allRows`.
    func advice(_ sessions: [SessionRows]) async -> SeasonAdvice { await Self.advice(sessions, ways: ways.all(sessions.map(\.info))) }

    /// Not on the main actor: it goes through every stroke.
    nonisolated private static func advice(_ sessions: [SessionRows], ways: StrokeWays.Ways) async -> SeasonAdvice { SeasonAdvice(sessions, ways: ways) }

    /// What the button of its card promises.
    func remove(_ card: SessionCard) async { if card.isCopy { await putAway(card.id) } else { await delete(card.id) } }

    /// A session that is only a copy of the web: it stays there.
    private func putAway(_ id: String) async {
        await cloud.hide(id)
        await list()
    }

    func delete(_ id: String) async {
        guard id != link.recordingID else { return error = "Watch đang ghi buổi này. Dừng trên Watch rồi hãy xoá." }
        do {
            try await analysis.whilePaused(id) { try await inbox.delete(id) }
        } catch {
            Log.fail(.data, "delete a session", error)
            self.error = "Chưa xoá được buổi này. Hãy thử lại."
            return await reload()
        }
        await cloud.drop(id)
        lines.forgetPicture()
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

    func deleteVideo(_ id: String) async {
        do {
            try await analysis.whilePaused(id) { try await repository.deleteVideo(id) }
            lines.forgetPicture()
        } catch {
            Log.fail(.data, "delete the film", error)
            self.error = "Chưa xoá được video. Số liệu vẫn còn nguyên."
        }
        await reload()
    }

    /// The Watch has nothing for this session, so the film goes on alone.
    func doWithoutWatch(_ id: String) async {
        do {
            try await analysis.whilePaused(id) { try await repository.doWithoutWatch(id) }
        } catch {
            Log.fail(.data, "go on without the Watch", error)
            self.error = "Chưa đổi được buổi này. Hãy thử lại."
        }
        await reload()
    }

    /// The film without its rests is ready beside the old one and takes its place. Returns the bytes the session has now.
    func useShortFilm(_ id: String) async throws -> Int64 {
        try await analysis.whilePaused(id) { try await repository.useShortFilm(id) }
        await reload()
        return await repository.size(id)
    }

    /// The parts of its film were left apart, and the player wants another try.
    func joinAgain(_ id: String) async {
        do {
            try await analysis.whilePaused(id) { try await repository.joinAgain(id) }
        } catch {
            Log.fail(.data, "join the parts again", error)
            self.error = "Chưa làm lại được. Hãy thử lại."
        }
    }

    /// Watch-only sessions that could belong to a video-only one: started within three hours of it.
    func watchPartners(of card: SessionCard) -> [SessionCard] {
        guard card.hasVideo, !card.hasMotion else { return [] }
        // Part of its own recording is here already.
        if case .waitingForWatch(let received, _) = analysis.states[card.id], received > 0 { return [] }
        return (sessions ?? [])
            .filter { !$0.isCopy && $0.hasMotion && !$0.hasVideo && !$0.videoRemoved && abs($0.date.timeIntervalSince(card.date)) < 3 * 3600 }
            .sorted { abs($0.date.timeIntervalSince(card.date)) < abs($1.date.timeIntervalSince(card.date)) }
    }

    @discardableResult
    func merge(video phoneID: String, intoWatch watchID: String) async -> Bool {
        do {
            try await analysis.whilePaused(phoneID, watchID) { try await repository.merge(video: phoneID, intoWatch: watchID) }
        } catch {
            Log.fail(.data, "join two recordings", error)
            self.error = "Chưa ghép được hai bản ghi. Dữ liệu vẫn còn nguyên."
            await reload()
            return false
        }
        replaced[phoneID] = watchID
        await updateTrials(or: Self.trialIsBehind) { try await $0.renameSession(phoneID, to: watchID) }
        await reload()
        return true
    }

    /// After a recording ends: join with the session the Watch started alone, if it has already arrived.
    func recordingFinished(_ id: String) async -> String {
        repository.excludeVideoFromBackup(id)
        await reload()
        if let watchID = try? await repository.work(id).watchSessionID, await !repository.hasMotionFiles(id), sessions?.contains(where: { $0.id == watchID && !$0.hasVideo }) == true,
           await merge(video: id, intoWatch: watchID) {
            return watchID
        }
        // The last file of the Watch may have come while the film was being closed; then the two are joined already.
        let id = replaced[id] ?? id
        await analysis.refresh(id)
        return id
    }

    @discardableResult
    func save(_ trial: Trial) async -> Bool {
        await updateTrials(or: "Chưa lưu được phiên thử.") { try await $0.save(trial) }
    }

    func deleteTrial(_ id: String) async {
        await updateTrials(or: "Chưa xoá được phiên thử.") { try await $0.delete(id) }
    }

    /// The session itself is already changed; only its trial is not.
    private static let trialIsBehind = "Chưa cập nhật được phiên thử có buổi này."

    @discardableResult
    private func updateTrials(or message: String, _ change: (TrialStore) async throws -> [Trial]) async -> Bool {
        do {
            trials = try await change(trialStore)
            cloud.changed()
            return true
        } catch {
            Log.fail(.data, "update the trials", error)
            self.error = message
            return false
        }
    }

    /// Every sample of the Watch is here.
    private func use(watch id: String) async {
        await reload()
        // The phone may have finished its video long before this Watch recording arrived.
        for card in sessions ?? [] where card.hasVideo && !card.hasMotion {
            if let work = try? await repository.work(card.id), work.watchSessionID == id, !work.recordingOpen, await !repository.hasMotionFiles(card.id) {
                await merge(video: card.id, intoWatch: id)
                return
            }
        }
        await analysis.refresh(id)
    }

    private func handle(_ event: TransferEvent) async {
        switch event {
        case .progress(let id, let received, let total):
            guard id != link.recordingID else { return }
            // More files than its list names: the Watch went on with the session, and the new list comes last.
            analysis.progress(received: received, total: total.flatMap { received <= $0 ? $0 : nil }, for: id)
            if sessions?.contains(where: { $0.id == id }) != true { await reload() }
        case .readable(let watchID): await use(watch: watchID)
        case .complete(let ack): await use(watch: ack.sessionID)
        case .discarded: break
        case .storageFull:
            error = "iPhone hết bộ nhớ nên chưa nhận được dữ liệu từ Watch. Hãy xoá bớt buổi cũ; app sẽ tự xin Watch gửi lại. Dữ liệu vẫn còn trong Watch."
        case .damaged:
            error = "Một phần dữ liệu từ Watch bị lỗi trên đường truyền. Watch sẽ tự gửi lại khi ở gần."
        }
    }

    private func closeInterruptedRecordings() async {
        let known = (try? await repository.sessions()) ?? []
        for info in known {
            do { try await repository.useShortFilm(info.sessionID) } catch { Log.fail(.session, "put the short film in place", error) }
        }
        for info in known where (try? await repository.work(info.sessionID))?.recordingOpen == true {
            do {
                try await repository.closeInterrupted(info.sessionID, seconds: MovieRecorder.playableSeconds)
            } catch {
                Log.fail(.session, "close an interrupted recording", error)
            }
        }
    }
}
