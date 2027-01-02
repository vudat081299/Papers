import Foundation
import Observation

/// The account and the way of the sessions to the web. Everything else in the app works without it.
@MainActor
@Observable
final class CloudCenter {
    enum Activity: Equatable {
        case idle
        case running(CloudProgress)
        /// It tries again by itself, except when nobody is signed in any more.
        case failed(CloudError)
    }

    private(set) var ledger = CloudLedger()
    private(set) var standings: [String: CloudStanding] = [:]
    private(set) var activity = Activity.idle
    /// The server ended the login; the player has not signed in again yet.
    private(set) var hasLostLogin = false
    /// The sessions that are only on the web.
    private(set) var shelf = Shelf()

    /// Copies of the account, counted.
    struct Shelf: Equatable, Sendable {
        /// Can be looked at here.
        var shown = 0
        /// Written by an app that knows more than this one.
        var unread = 0
        /// The player does not want them on this phone.
        var hidden = 0
        /// There was no room for them.
        var unfetched = 0
    }

    /// What the rest of the app has to say about a pass.
    struct Surroundings {
        var isBusy: @MainActor () -> Bool = { false }
        var skipping: @MainActor () -> Set<String> = { [] }
        var answers: @MainActor () -> any WebAnswerSource
        /// Something on this phone is not as it was shown.
        var onNews: @MainActor () async -> Void = {}
    }

    @ObservationIgnored let client: CloudClient?
    @ObservationIgnored var surroundings: Surroundings?
    @ObservationIgnored private let repository: SessionRepository
    @ObservationIgnored private let copies: CopyStore
    @ObservationIgnored private let freeBytes: @Sendable () -> Int64?
    @ObservationIgnored private let store: CloudLedgerStore
    @ObservationIgnored private let wait: @Sendable (Double) async throws -> Void
    @ObservationIgnored private let now: @Sendable () -> Double
    @ObservationIgnored private let network = NetworkWatch()
    @ObservationIgnored private var mayStart = false
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var timer: Task<Void, Never>?
    @ObservationIgnored private var running: Task<Void, Never>?
    /// Something changed during a pass.
    @ObservationIgnored private var isBehind = false
    /// The last pass left copies for the next one.
    @ObservationIgnored private var hasMore = false
    /// When the first change came that no pass has taken along.
    @ObservationIgnored private var changedSince: Double?
    @ObservationIgnored private var failures = 0
    /// Sessions somebody waits for at the web page.
    @ObservationIgnored private var awaited: Set<String> = []

    init(client: CloudClient?, repository: SessionRepository, copies: CopyStore, ledger: URL, freeBytes: @escaping @Sendable () -> Int64? = { Device.freeBytes },
         wait: @escaping @Sendable (Double) async throws -> Void = { try await Task.sleep(for: .seconds($0)) },
         now: @escaping @Sendable () -> Double = { Date().timeIntervalSince1970 }) {
        self.client = client
        self.repository = repository
        self.copies = copies
        self.freeBytes = freeBytes
        self.wait = wait
        self.now = now
        store = CloudLedgerStore(url: ledger)
    }

    // MARK: What the screens read

    /// The owner of the app has a server.
    var isOpen: Bool { client != nil }
    var account: CloudAccount? { ledger.account }
    /// The player has read what is sent and wants it.
    var hasAgreed: Bool { account.map { ledger.agreed.contains($0.userID) } ?? false }
    /// Whose live row may be written now.
    var liveUser: String? { client != nil && hasAgreed && ledger.isAutomatic ? account?.userID : nil }
    var isFetching: Bool { if case .running(let progress) = activity { return progress.isFetching } else { return false } }
    func count(_ standing: CloudStanding) -> Int { standings.values.filter { $0 == standing }.count }

    // MARK: When to send

    /// Who is signed in, before everything else of a launch: the live screen may be opened at once.
    func recall() async { ledger = (try? await store.read()) ?? ledger }

    /// After the sessions and the trials were read. Called again when the app comes back, in case the phone was still locked the first time.
    func start() async {
        guard let client, !hasStarted else { return }
        mayStart = true
        do {
            ledger = try await store.read()
            // The keychain outlives the app: after a new installation nobody is signed in.
            if await store.wasDamaged {
                await client.forget()
                await loseLogin()
            } else if account == nil { await client.forget() } else if try await client.login() == nil { await loseLogin() }
        } catch CloudError.locked {
            // Still signed in, only not before the phone is unlocked.
        } catch {
            return Log.fail(.cloud, "open the ledger", error)
        }
        // Two of them may have waited for the same file.
        guard !hasStarted else { return }
        hasStarted = true
        network.start { [weak self] in self?.wake() }
        await look()
        wake()
    }

    /// Every upload carries a whole session, so edits wait until the player has made none for this long…
    private static let quiet = 30.0
    /// …but never longer than this.
    private static let patience = 120.0

    /// A session, a result or a trial changed.
    func changed() {
        guard hasStarted, account != nil else { return }
        isBehind = running != nil
        changedSince = changedSince ?? now()
        // Planned before anything is read: the player may leave the app right now.
        if failures == 0, timer == nil, hasAgreed { schedule(after: Self.quiet) }
        Task {
            await look()
            plan()
        }
    }

    /// This session was watched live on the web, so it goes there as soon as its analysis is over, whatever failed before.
    func expect(_ id: String) { awaited.insert(id) }

    /// When what changed goes out.
    private func plan() {
        guard hasAgreed else { return }
        let skipped = surroundings?.skipping() ?? []
        let waiting = standings.filter { $0.value == .waiting && !skipped.contains($0.key) }.keys
        if waiting.contains(where: awaited.contains) {
            failures = 0
            schedule(after: 0)
        } else if failures > 0 {
            // While the server is away, the next try has its time already.
        } else if waiting.contains(where: { ledger.sessions[$0]?.hash == nil }) {
            // New to the web. A little later, because several may arrive one after the other.
            schedule(after: 4)
        } else if let changedSince {
            schedule(after: max(0, min(Self.quiet, changedSince + Self.patience - now())))
        }
    }

    /// The app is on screen again, or the network is back.
    func wake() {
        guard hasStarted else {
            if mayStart { Task { await start() } }
            return
        }
        failures = 0
        schedule(after: 0)
    }

    private func schedule(after seconds: Double) {
        timer?.cancel()
        timer = nil
        guard account != nil, ledger.isAutomatic else { return }
        timer = Task { [weak self, wait] in
            guard (try? await wait(seconds)) != nil, !Task.isCancelled else { return }
            self?.timer = nil
            await self?.sync()
        }
    }

    /// Doubles up to an hour.
    nonisolated static func pause(afterFailures count: Int) -> Double { min(3600, 30 * pow(2, Double(max(0, count - 1)))) }

    // MARK: Sending

    /// "Đồng bộ ngay"
    func syncNow() async {
        failures = 0
        repeat {
            timer?.cancel()
            timer = nil
            // The pass under way leaves out what was refused before.
            await running?.value
            await sync(isAsked: true)
        } while hasMore && activity == .idle && account != nil
    }

    /// Before the app goes to sleep: what still waits for its turn goes now.
    func hurry() async {
        guard timer != nil || running != nil else { return }
        timer?.cancel()
        timer = nil
        await sync()
    }

    /// One that was deleted on the web page goes there again.
    func restore(_ session: String) async {
        guard let account else { return }
        await change { $0.sessions[session] = .init(owner: account.userID, isWanted: true) }
        await syncNow()
    }

    func stop() { running?.cancel() }

    /// One pass at a time: whoever comes during one waits for its end.
    private func sync(isAsked: Bool = false) async {
        if let running { return await running.value }
        hasMore = false
        guard let client, let account, let surroundings else { return }
        if surroundings.isBusy() { return schedule(after: Self.quiet) }
        let pass = CloudSyncRun(userID: account.userID, client: client, repository: repository, copies: copies, ledger: store, answers: surroundings.answers(),
                                skipping: surroundings.skipping(), isAsked: isAsked, maySend: hasAgreed, freeBytes: freeBytes)
        (isBehind, changedSince) = (false, nil)
        activity = .running(CloudProgress(done: 0, total: 0))
        let task = Task { await carryOut(pass) }
        running = task
        await task.value
    }

    private func carryOut(_ pass: CloudSyncRun) async {
        let report = await pass.run { progress in
            Task { @MainActor [weak self] in self?.show(progress) }
        }
        (hasMore, shelf.unfetched) = (report.hasMore, report.unfetched)
        do {
            if let error = report.error { throw error }
            let date = Date().timeIntervalSince1970
            if pass.maySend { _ = try await store.update { $0.lastSync = date } }
            failures = 0
            activity = .idle
        } catch is CancellationError {
            activity = .idle
        } catch CloudError.signedOut {
            await loseLogin()
        } catch {
            if !(error is CloudError) { Log.fail(.cloud, "send the sessions", error) }
            failures += 1
            activity = .failed(error as? CloudError ?? .unreadable)
        }
        running = nil
        await look()
        if report.hasNews { await surroundings?.onNews() }
        if failures > 0 {
            let pause = awaited.isEmpty || failures > 5 ? Self.pause(afterFailures: failures) : 3
            schedule(after: pause * .random(in: 0.8...1.2))
        } else if hasMore || hasAgreed && !pass.maySend {
            // Copies are left, or the player has agreed since it began.
            schedule(after: 0)
        } else if isBehind {
            plan()
        }
    }

    private func show(_ progress: CloudProgress) {
        // Reports may come after the end, and one after a later one.
        guard running != nil, case .running(let old) = activity, old.isFetching == progress.isFetching ? progress.done >= old.done : progress.isFetching else { return }
        activity = .running(progress)
    }

    private func look() async {
        ledger = (try? await store.read()) ?? ledger
        await count()
        guard let account else { return standings = [:] }
        guard let survey = try? await CloudSurvey.read(repository, ledger, for: account.userID), self.account == account else { return }
        standings = survey.standings
        awaited = awaited.filter { standings[$0] == nil || standings[$0] == .waiting || standings[$0] == .unfinished }
    }

    private func count() async {
        let owner = await copies.owner
        let shown = (try? await SessionLibrary(own: repository, copies: copies).copied().count) ?? 0
        shelf = Shelf(shown: shown, unread: await copies.unread, hidden: ledger.hidden.values.filter { $0 == owner }.count, unfetched: shelf.unfetched)
    }

    // MARK: Copies

    /// "Bỏ khỏi iPhone này": the session stays on the web.
    func hide(_ session: String) async {
        guard let owner = await copies.owner else { return }
        await change { $0.hidden[session] = owner }
        await copies.remove([session])
        await count()
    }

    /// "Hiện lại"
    func showHidden() async {
        guard let account else { return }
        await change { ledger in ledger.hidden = ledger.hidden.filter { $0.value != account.userID } }
        await syncNow()
    }

    /// The recording was deleted, so its copy must not come forward.
    func drop(_ session: String) async { await copies.remove([session]) }

    /// Nobody is signed in any more, or somebody else is.
    private func clearCopies(for next: CloudAccount? = nil) async {
        let hadAny = await !copies.ids.isEmpty
        do { if let next { try await copies.belong(to: next.userID) } else { try await copies.clear() } } catch { Log.fail(.cloud, "clear the copies", error) }
        shelf = Shelf()
        if hadAny, await copies.ids.isEmpty { await surroundings?.onNews() }
    }

    func loseLogin() async {
        await change { $0.account = nil }
        activity = .failed(.signedOut)
        hasLostLogin = true
    }

    private func change(_ change: @Sendable (inout CloudLedger) -> Void) async {
        do { ledger = try await store.update(change) } catch { Log.fail(.cloud, "write the ledger", error) }
    }

    /// Nothing is sent any more once this returns.
    private func settle() async {
        timer?.cancel()
        timer = nil
        running?.cancel()
        await running?.value
        timer?.cancel()
        timer = nil
        (failures, isBehind, changedSince) = (0, false, nil)
    }

    // MARK: Account

    func signedIn(_ account: CloudAccount) async {
        await settle()
        // The address belongs to a new user, so its old account was deleted, perhaps on the web page.
        for (user, email) in ledger.known where email == account.email && user != account.userID { await release(user) }
        await change {
            $0.account = account
            $0.known[account.userID] = account.email
        }
        (activity, hasLostLogin) = (.idle, false)
        await clearCopies(for: account)
        await look()
        schedule(after: 0)
    }

    func agree() async {
        guard let account else { return }
        await change { $0.agreed.insert(account.userID); $0.isAutomatic = true }
        schedule(after: 0)
    }

    func setAutomatic(_ isOn: Bool) async {
        await change { $0.isAutomatic = isOn }
        if isOn { wake() } else { timer?.cancel(); timer = nil }
    }

    /// Everything on the phone stays, and so does what is on the web.
    func signOut() async {
        guard let client, let account else { return }
        await leave()
        await client.signOut(account.userID)
    }

    /// Throws when the server did not do it; then nothing has changed.
    func deleteAccount() async throws {
        guard let client, let account else { return }
        await settle()
        do {
            try await client.deleteAccount(account.userID)
        } catch CloudError.signedOut {
            await loseLogin()
            throw CloudError.signedOut
        }
        await leave()
        await release(account.userID)
    }

    /// The account does not exist any more: the next one may send its sessions.
    private func release(_ userID: String) async {
        do { try await repository.release(owner: userID) } catch { Log.fail(.cloud, "release the sessions", error) }
        await change { $0.forget(userID); $0.lastSync = nil }
    }

    /// The account goes first: whatever wakes the app meanwhile fetches nothing.
    private func leave() async {
        await change { $0.account = nil }
        await settle()
        await clearCopies()
        (standings, activity, hasLostLogin) = ([:], .idle, false)
    }
}
