import Foundation
import Observation
import TennisCore

/// The live screen: joins what the Watch records or has it start, turns packets into strokes, and waits for the files after Stop.
@MainActor
@Observable
final class LiveModel {
    private enum Step: Equatable { case ready(String?), opening, playing, stopping, over }

    private var step = Step.ready(nil)
    private(set) var feed = LiveFeed()
    private(set) var playhead = LivePlayhead()
    /// Everything found so far, in time order: names and the web page do not wait for the picture.
    private(set) var hits: [LiveHit] = []
    /// The samples the picture has been given.
    private(set) var picture: [MotionSample] = []
    /// The hits the picture has reached.
    private var shown: [LiveHit] = []
    /// The highest speed in the picture so far, for its scale.
    private(set) var top = 0.0
    /// `nil` while nothing is watched.
    private(set) var session: SessionInfo?
    private var joinedLate = false
    private var recordsSince: Date?
    private var heardAt: Double?
    private var hole: (seconds: Double, at: Double)?
    private var openedAt = 0.0

    @ObservationIgnored private let app: AppModel
    @ObservationIgnored private let source: any LiveSource
    @ObservationIgnored private let namer: any LiveNaming
    @ObservationIgnored private let publisher: LivePublisher
    @ObservationIgnored private let clock: @MainActor () -> Double
    @ObservationIgnored private let unix: @MainActor () -> Double
    @ObservationIgnored private var loop: Task<Void, Never>?
    @ObservationIgnored private var pouring: Task<Void, Never>?
    @ObservationIgnored private var every = LiveInterval.standard
    /// Samples the picture has not reached.
    @ObservationIgnored private var drip = LiveDrip()
    @ObservationIgnored private(set) var isNaming = false
    /// By id of the swing.
    @ObservationIgnored private var names: [Double: LiveName] = [:]
    /// Session time of the newest sample when names were last looked for.
    @ObservationIgnored private var lookedAt = -Double.infinity
    @ObservationIgnored private var askedAt = Date.distantPast
    /// The Watch has said that it records this session, so any other word of it means the end.
    @ObservationIgnored private var isConfirmed = false
    /// Unix time since when the Watch says that it does not record a session that is not closed there: its app was killed and may go on.
    @ObservationIgnored private var stoppedAt: Double?
    /// The app is not on the screen. The Watch records on and sends its files; nothing goes the live way.
    @ObservationIgnored private var isAway = false
    /// Nobody watches any more; a name that comes now must not look like play on the web page.
    @ObservationIgnored private var isClosed = false

    static let hold = "live"
    /// A Watch that has to open its app first needs a few seconds.
    private static let openSeconds = 25.0
    /// A part goes to the picture this much before it is needed, and it is asked for twice in that time.
    private static let ahead = 0.2
    private static let pictureSeconds = 10.0

    init(app: AppModel, source: (any LiveSource)? = nil, namer: any LiveNaming = LiveNamer(), publisher: LivePublisher? = nil,
         clock: @escaping @MainActor () -> Double = { ProcessInfo.processInfo.systemUptime },
         unix: @escaping @MainActor () -> Double = { Date().timeIntervalSince1970 }) {
        self.app = app
        self.source = source ?? app.link
        self.namer = namer
        self.publisher = publisher ?? LivePublisher(cloud: app.cloud)
        self.clock = clock
        self.unix = unix
    }

    func now() -> Double { clock() }

    // MARK: The screen opens and closes

    func open() async {
        guard loop == nil else { return }
        isClosed = false
        app.analysis.hold(Self.hold)
        ScreenAwake.set(Self.hold, true)
        source.onLive = { [weak self] in self?.receive($0) }
        loop = Task { [weak self] in
            var round = 0
            while !Task.isCancelled {
                await self?.follow()
                self?.stayAwake()
                if round % Int(TennisConfig.statusIntervalSeconds) == 0 { self?.push(stored: false) }
                round += 1
                try? await Task.sleep(for: .seconds(1))
            }
        }
        pouring = Task { [weak self] in
            while !Task.isCancelled {
                self?.pour()
                try? await Task.sleep(for: .seconds(Self.ahead / 2))
            }
        }
    }

    /// The Watch goes on recording what it records; only an answer that is still awaited is no longer wanted.
    func close() {
        guard loop != nil else { return }
        isClosed = true
        loop?.cancel()
        pouring?.cancel()
        (loop, pouring) = (nil, nil)
        source.onLive = nil
        switch step {
        case .playing:
            push(live: false, stored: true)
            publisher.close()
        case .opening:
            push(wantsRecording: false, live: false, stored: true)
            (step, session) = (.ready(nil), nil)
        case .stopping: publishEnd()
        case .ready, .over: break
        }
        rest()
    }

    /// The iPhone is locked or shows another app.
    func leave() {
        guard !isAway else { return }
        isAway = true
        guard step == .playing else { return }
        push(stored: true)
        publisher.close()
    }

    func comeBack() {
        guard isAway else { return }
        isAway = false
        if step == .playing { push(stored: true) }
    }

    /// Without a picture the iPhone may lock itself as it always does.
    private func stayAwake() {
        guard step != .over, loop != nil else { return }
        ScreenAwake.set(Self.hold, isWorthSeeing)
    }

    var isWorthSeeing: Bool {
        guard step == .playing else { return true }
        switch signal {
        case .lost, .stopped: return false
        case .waiting, .good, .late, .recovered: return true
        }
    }

    private func rest() {
        app.analysis.unhold(Self.hold)
        ScreenAwake.set(Self.hold, false)
        // What had to wait for this screen goes to the web now.
        publisher.cloud.wake()
    }

    // MARK: Start and Stop

    /// A session of the Watch alone, asked for from here.
    func start() async {
        guard case .ready = step else { return }
        step = .opening
        var info = app.settings.newSession(phoneModel: nil)
        if let wrist = source.status?.wrist { info.watchWrist = wrist }
        watch(info, joinedLate: false)
        askedAt = Date()
        push(stored: true)
        var problem = await source.openWatchApp()
        // The first time the player reads a question of Health meanwhile; that is no time of the Watch.
        let askedToOpenAt = Date()
        var repeats = 0
        while isOpening(info.sessionID), Date().timeIntervalSince(askedToOpenAt) < Self.openSeconds {
            if source.availability == .reachable {
                // First what this session is, so that nobody is asked to clap for a camera.
                push(stored: false)
                let reply = await source.start(info, byPlayer: true)
                guard isOpening(info.sessionID) else {
                    // The screen was closed while the Watch said yes.
                    if reply.ok, session == nil { _ = await source.stop(info.sessionID) }
                    return
                }
                if reply.ok { return began(at: Date()) }
                // While it starts, the Watch refuses for a moment. The same words again and again are a real reason.
                repeats = reply.reason == problem && freshStatus?.state != .starting ? repeats + 1 : 0
                problem = reply.reason
                if repeats >= 4 || reply.reason == freshStatus?.problem { break }
            }
            try? await Task.sleep(for: .seconds(1.5))
        }
        guard isOpening(info.sessionID) else { return }
        // A Watch that wakes up later must not record for nobody.
        push(wantsRecording: false, live: false, stored: true)
        step = .ready(problem ?? Self.unreachable(source.availability))
        session = nil
    }

    private func isOpening(_ id: String) -> Bool { step == .opening && session?.sessionID == id }

    func stop() async {
        guard step == .playing, let id = session?.sessionID else { return }
        step = .stopping
        // From now on every word but "recording" means that it has stopped.
        (askedAt, isConfirmed) = (Date(), true)
        push(wantsRecording: false, live: false, stored: true)
        let reply = await source.stop(id)
        if !reply.ok { Log.note(.watch, "did not stop: \(reply.reason)") }
    }

    private static func unreachable(_ availability: WatchLink.Availability) -> String {
        if case .notRecording(let text) = WatchVerdict.judge(status: nil, isFresh: false, availability: availability, sessionID: "", problem: nil) { return text }
        return ""
    }

    // MARK: What the Watch says

    /// Only a word that came after the last change here counts.
    private var freshStatus: WatchStatus? {
        guard let date = source.statusDate, date > askedAt, Date().timeIntervalSince(date) < TennisConfig.statusIntervalSeconds * 3 + 1 else { return nil }
        return source.status
    }

    func follow() async {
        guard let status = freshStatus else { return }
        let recorded = status.state == .recording && !status.sessionID.isEmpty ? status.sessionID : nil
        switch step {
        case .ready:
            if let recorded { await join(recorded) }
        case .opening:
            // It was started on the wrist at the same time and has its own id, or it answered through its status first.
            if let recorded { recorded == session?.sessionID ? began(at: Date()) : await join(recorded) }
        case .playing, .stopping:
            if recorded == session?.sessionID, recorded != nil {
                (isConfirmed, stoppedAt) = (true, nil)
                if let wrist = status.wrist { correct(wrist) }
            } else if let recorded {
                await join(recorded)
            } else if isConfirmed, !mayGoOn(status) {
                await end()
            }
        case .over: break
        }
    }

    /// A session that was stopped is named as the last one, or is just being saved. One whose app was killed stays open on the Watch, which
    /// goes on by itself within `resumeWithinSeconds` of the last sample. That is counted from the first word of it here, so never too short.
    private func mayGoOn(_ status: WatchStatus) -> Bool {
        guard step == .playing, status.state != .saving, status.lastSession != session?.sessionID, status.state != .ready || stoppedAt != nil else { return false }
        let since = stoppedAt ?? unix()
        stoppedAt = since
        return unix() - since < RecordingState.resumeWithinSeconds
    }

    private func join(_ id: String) async {
        var info = app.settings.newSession(id: id, phoneModel: nil)
        if let wrist = source.status?.wrist { info.watchWrist = wrist }
        // Once the first file is here, the Watch itself has said whose hands these are.
        if let known = (try? await app.repository.info(id)) ?? nil { info = known }
        guard step != .over, session?.sessionID != id else { return }
        watch(info, joinedLate: true)
        // The status counts samples from the beginning.
        let recorded = Double(source.status?.sampleCount ?? 0) / TennisConfig.sampleRate
        isConfirmed = true
        began(at: Date().addingTimeInterval(-recorded))
        push(stored: false)
    }

    /// Start was pressed before the Watch had ever said which wrist it is on; peaks of the wrong arm are no strokes.
    /// The samples stay, and the next packet looks at them in the other way.
    private func correct(_ wrist: Hand) {
        guard !joinedLate, let old = session, old.watchWrist != wrist else { return }
        app.settings.watchWrist = wrist
        session?.watchWrist = wrist
        (hits, shown, names, lookedAt) = ([], [], [:], -.infinity)
        let (namer, info) = (namer, session ?? old)
        Task { await namer.warmUp(info) }
    }

    private func watch(_ info: SessionInfo, joinedLate: Bool) {
        session = info
        self.joinedLate = joinedLate
        every = app.settings.liveInterval
        feed = LiveFeed()
        playhead = LivePlayhead(every: every)
        drip = LiveDrip()
        (picture, hits, shown, names, top, hole, heardAt, lookedAt) = ([], [], [], [:], 0, nil, nil, -.infinity)
        let namer = namer
        Task { await namer.warmUp(info) }
        (recordsSince, isConfirmed, stoppedAt) = (nil, false, nil)
        openedAt = clock()
    }

    private func began(at date: Date) {
        askedAt = Date()
        recordsSince = date
        openedAt = clock()
        step = .playing
        // Its folder comes with the first file.
        if let session { Log.file.follow(app.repository.folder(session.sessionID)) }
    }

    private func end() async {
        guard let id = session?.sessionID else { return }
        step = .over
        // For a Stop on the wrist, too: a Start there later is a new session.
        push(wantsRecording: false, live: false, stored: true)
        publishEnd()
        rest()
        await app.analysis.refresh(id)
    }

    // MARK: The web page

    private func publish(isOver: Bool = false) {
        guard !(isClosed || isAway) || isOver, let session, publisher.isOn, feed.firstT != nil || isOver else { return }
        publisher.offer(WebLive(info: session, isOver: isOver, every: every, feed: feed, hits: hits))
    }

    private func publishEnd() {
        guard let session else { return }
        publish(isOver: true)
        publisher.cloud.expect(session.sessionID)
    }

    private func push(wantsRecording: Bool = true, live: Bool = true, stored: Bool) {
        guard let session, stored || step == .playing || step == .opening else { return }
        // While the Watch is still being called, this is also what it is called for.
        let isSeen = !isAway || step == .opening
        source.push(PhoneState(session: session, wantsRecording: wantsRecording, camera: .off, live: live && isSeen ? every : nil), stored: stored)
    }

    // MARK: The wrist

    func receive(_ packet: LivePacket) {
        guard step == .playing, packet.sessionID == session?.sessionID else { return }
        let now = clock()
        let missed = feed.missed
        let known = feed.samples.last?.t ?? -.infinity
        feed.receive(packet)
        if feed.missed > missed { hole = (Double(feed.missed - missed) / TennisConfig.sampleRate, now) }
        (heardAt, stoppedAt) = (now, nil)
        stayAwake()
        guard let newest = feed.samples.last else { return }
        playhead.note(newest: newest.t, at: now)
        drip.add(Array(feed.samples.drop { $0.t <= known }))
        if session?.measuresSwing == true { showSwings() } else { pour() }
        publish()
        Task { await nameNew() }
    }

    /// Gives the picture the parts it is about to reach, and the screen the strokes it has reached. Packets of 0.2 s are such parts already
    /// and are not kept waiting.
    func pour() {
        guard step == .playing, let edge = playhead.time(at: clock()) else { return }
        let isDirect = every == .fifth
        while let part = drip.next(reached: isDirect ? .infinity : edge + Self.ahead) {
            picture += part
            top = max(top, part.lazy.map(\.gyroDPS).max() ?? 0)
            if let last = part.last { picture.removeFirst(picture.partitioningIndex { $0.t >= last.t - Self.pictureSeconds }) }
        }
        let reached = isDirect ? hits : hits.filter { $0.t <= edge }
        if reached != shown { shown = reached }
    }

    /// The speed is on the screen from the first peak on, whether or not a name follows.
    private func showSwings() {
        hits = feed.strokes.map { stroke in
            let name = names[stroke.id]
            return LiveHit(id: stroke.id, t: stroke.t, kind: name?.kind, confidence: name?.confidence, peakDPS: stroke.peakDPS, isSettled: stroke.isSettled && name != nil)
        }
        pour()
    }

    /// One round at a time.
    func nameNew() async {
        guard !isNaming, let session else { return }
        isNaming = true
        defer { isNaming = false }
        if session.measuresSwing { await nameSwings(session) } else { await scan(session) }
    }

    /// Goes on while there are swings without a name: the last packet may have come during the round before.
    private func nameSwings(_ session: SessionInfo) async {
        while true {
            let new = feed.strokes.filter { $0.isSettled && names[$0.id] == nil }
            guard !new.isEmpty else { return }
            let found = await namer.names(of: new, in: feed, info: session)
            guard isWatching(session) else { return }
            // Whatever has no answer is not asked about again.
            for stroke in new { names[stroke.id] = found[stroke.id] ?? LiveName() }
            showSwings()
            publish()
        }
    }

    private func scan(_ session: SessionInfo) async {
        // With every packet: here the model comes first, and half a second between two looks is more than the way to the web can spare.
        while let newest = feed.samples.last?.t, newest > lookedAt {
            let seen = lookedAt
            lookedAt = newest
            let settled = hits.filter(\.isSettled)
            var found = await namer.scan(feed.samples, seen: seen, after: settled.last?.t ?? -.infinity, info: session)
            guard isWatching(session) else { return }
            let ids = LiveStroke.ids(for: found.map(\.t), from: hits.filter { !$0.isSettled }.map { ($0.id, $0.t) })
            for index in found.indices { found[index].id = ids[index] }
            hits = settled + found
            pour()
            publish()
        }
    }

    /// The names came for a session that is still on the screen, with the Watch on the wrist they were made for.
    private func isWatching(_ session: SessionInfo) -> Bool { session == self.session && step != .over }

    // MARK: The screen

    func state() -> LiveState {
        let now = clock()
        // After Stop nothing is drawn any more, and every stroke counts.
        let hits = step == .playing ? shown : hits
        return LiveState(stage: stage, signal: signal, delay: delay(at: now), isReachable: source.availability == .reachable,
                         latest: hits.last, strokes: hits.strokeCount, kinds: hits.kindCounts,
                         joinedLate: joinedLate, bpm: feed.bpm, seconds: recordsSince.map { Date().timeIntervalSince($0) },
                         measuresSwing: session?.measuresSwing ?? true, trouble: signal == .stopped ? nil : WatchTroubles(source.status).urgent, web: web)
    }

    private var signal: LiveSignal {
        stoppedAt != nil ? .stopped : LiveSignal(heardAt: heardAt, openedAt: openedAt, hole: hole, every: every, now: clock())
    }

    private func delay(at now: Double) -> LiveDelay? {
        guard !picture.isEmpty, let held = playhead.held(at: now) else { return nil }
        // `quickest` compares the clock of the samples with the one of this model; both belong to a real time.
        let trip = playhead.quickest.flatMap { lag in feed.clockOffset.map { lag + unix() - now - $0 } }
        return LiveDelay(held: held, trip: trip)
    }

    private var web: LiveWeb? { LiveWeb(publisher.cloud, hasArrived: publisher.hasArrived) }

    private var stage: LiveState.Stage {
        switch step {
        case .ready(let problem): return .ready(problem: problem)
        case .opening: return .opening
        case .playing: return .playing
        case .stopping: return .stopping
        case .over:
            switch session.flatMap({ app.analysis.states[$0.sessionID] }) {
            case .waitingForWatch(let received, let total): return .receiving(received: received, total: total)
            case nil: return .receiving(received: 0, total: nil)
            default: return .finished
            }
        }
    }
}
