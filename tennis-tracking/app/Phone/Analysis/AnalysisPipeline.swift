import Foundation
import TennisCore

/// Steps after a session. Each one reads the files of the step before and writes its own,
/// so a stopped run continues at the step whose file is missing.
struct AnalysisPipeline: Sendable {
    let repository: SessionRepository
    let joining: FilmJoining
    /// Versions of the two models in this build; a session analysed with another one is named again.
    private let versions = Task {
        (racket: try? await CoreMLClassifier.bundled(Wrist.racket).version, other: try? await CoreMLClassifier.bundled(Wrist.other).version)
    }

    func exists(_ id: String) async -> Bool { await (try? repository.info(id)) != nil }

    init(repository: SessionRepository, joining: @escaping FilmJoining) {
        self.repository = repository
        self.joining = joining
    }

    /// Nothing more has to arrive.
    private func isReady(_ id: String) async -> Bool {
        if await repository.hasAllMotion(id) { return true }
        return await repository.isFilmOnly(id)
    }

    /// What can be done next, without doing it.
    func state(_ id: String) async throws -> AnalysisState {
        if try await mustJoin(id) { return .queued }
        guard await isReady(id) else {
            let progress = await repository.motionProgress(id)
            return .waitingForWatch(received: progress.received, total: progress.total)
        }
        let bundle = try await repository.bundle(id)
        if case .rest(let state) = NextStep(bundle, model: await version(for: bundle)) { return state }
        return .queued
    }

    /// Step after step until the app cannot go on alone.
    func run(_ id: String, progress: @escaping @Sendable (AnalysisStep, Double) -> Void) async throws -> AnalysisState {
        if try await mustJoin(id) { try await joinFilm(id) { progress(.join, $0) } }
        var mayMatchAgain = true
        // Asked again before every step: the Watch may have sent more of the recording meanwhile.
        while await isReady(id) {
            try Task.checkCancellation()
            let bundle = try await repository.bundle(id)
            var step = NextStep(bundle, model: await version(for: bundle))
            // A run is also how the player asks for another try.
            if mayMatchAgain, bundle.hasVideo, !bundle.isFilmOnly, bundle.sync?.status == .failed { step = .matchClocks }
            switch step {
            case .matchClocks:
                mayMatchAgain = false
                try await matchClocks(bundle) { progress(.sync, $0) }
            case .findStrokes:
                try await findStrokes(bundle) { progress(.detect, $0) }
                await repository.releaseMotion()
            case .findPlays:
                try await findPlays(bundle) { progress(.plays, $0) }
            case .locate:
                return try await locate(bundle) { progress(.locate, $0) }
            // Decided before the loop; it depends on more than the bundle.
            case .joinFilm: return .queued
            case .rest(let state):
                return state
            }
        }
        return try await state(id)
    }

    private func version(for bundle: SessionBundle) async -> String? {
        bundle.info.measuresSwing ? await versions.value.racket : await versions.value.other
    }

    // MARK: Steps

    private func mustJoin(_ id: String) async throws -> Bool {
        let films = await repository.films(id)
        // Most sessions have one part, and then nothing else has to be read.
        guard films != [1], !films.isEmpty else { return false }
        return NextStep.join(films: films, work: try await repository.work(id), freeBytes: Device.freeBytes) != nil
    }

    private func joinFilm(_ id: String, progress: @escaping @Sendable (Double) -> Void) async throws {
        progress(0)
        let plan = try await joining(repository.folder(id), progress)
        try await repository.settleParts(id, plan)
        Log.note(.analysis, "parts of the film: \(plan)")
    }

    private func matchClocks(_ bundle: SessionBundle, progress: @Sendable (Double) -> Void) async throws {
        progress(0)
        let id = bundle.info.sessionID
        let samples = try await repository.motion(id)
        guard let watchStart = samples.first?.t else { throw CocoaError(.fileReadCorruptFile) }
        // Otherwise a damaged film would take the strokes of the Watch with it.
        guard let videoStart = bundle.videoStart, let sounds = try await heard(bundle, from: videoStart, progress: progress) else {
            return try await settle(SyncRecord(a: 1, b: 0, status: .failed), .noVideoSound, session: id)
        }
        let peaks = StrokeDetector.peaks(t: samples.map(\.t), dps: samples.map(\.gyroDPS))
        // Heard once for both steps; with the strokes the plays are worked out again.
        if let plays = PlaySearch.file(hits: sounds.hits, in: bundle) { try await repository.write(plays, SessionStore.File.plays, session: id) }
        let starts = SyncResolver.Starts(watch: watchStart, video: videoStart, watchClock: bundle.manifest?.clockOffset, videoClock: bundle.work.clock)
        let result = SyncResolver.resolve(watchClaps: ClapFinder.watch(samples: samples), videoClaps: sounds.claps, watchStrokes: peaks.map { samples[$0].t },
                                          videoHits: sounds.hits, starts: starts)
        try await settle(result.record, result.failure, session: id)
    }

    private func settle(_ record: SyncRecord, _ failure: SyncFailure?, session id: String) async throws {
        // First, because the strokes on disk still carry the video times of the old match.
        try await repository.updateWork(id) {
            $0.syncFailure = failure
            $0.namesStale = true
        }
        try await repository.write(record, SessionStore.File.sync, session: id)
        Log.note(.analysis, "clocks \(record.status.rawValue), \(record.anchors.count) anchors" + (failure.map { ", \($0.rawValue)" } ?? ""))
    }

    /// `nil` when the film cannot be read: the strokes tell most of it, and the player may try again.
    private func heard(_ bundle: SessionBundle, from start: Double, progress: @Sendable (Double) -> Void) async throws -> AudioTrackReader.Sounds? {
        do {
            return try await listen(bundle, from: start, progress: progress)
        } catch where !(error is CancellationError) && !Task.isCancelled {
            Log.fail(.analysis, "listen to the film", error)
            return nil
        }
    }

    private func listen(_ bundle: SessionBundle, from start: Double, progress: @Sendable (Double) -> Void) async throws -> AudioTrackReader.Sounds {
        let holes = FilmSpans(frames: bundle.frames, keeps: bundle.film?.keeps).holes.map { $0.lowerBound - start ... $0.upperBound - start }
        let sounds = try await AudioTrackReader.sounds(in: repository.videoURL(bundle.info.sessionID), startTime: start, holes: holes, progress: progress)
        try Task.checkCancellation()
        return sounds
    }

    private func findPlays(_ bundle: SessionBundle, progress: @Sendable (Double) -> Void) async throws {
        progress(0)
        guard let start = bundle.videoStart else { return }
        var hits = bundle.plays?.hits
        if hits == nil {
            hits = bundle.isFilmOnly ? try await listen(bundle, from: start, progress: progress).hits : try await heard(bundle, from: start, progress: progress)?.hits
        }
        guard let plays = PlaySearch.file(hits: hits ?? [], in: bundle) else { return }
        try await repository.write(plays, SessionStore.File.plays, session: bundle.info.sessionID)
        Log.note(.analysis, "\(plays.plays.count) plays, \(plays.hits.count) hits")
    }

    private func findStrokes(_ bundle: SessionBundle, progress: @Sendable (Double) -> Void) async throws {
        progress(0)
        let classifier = try await CoreMLClassifier.bundled(bundle.info.measuresSwing ? Wrist.racket : Wrist.other)
        let samples = try await repository.motion(bundle.info.sessionID)
        let events = try strokes(samples: samples, bundle: bundle, classifier: classifier, progress: progress)
        let racket = bundle.info.measuresSwing ? classifier : try await CoreMLClassifier.bundled(Wrist.racket)
        let hands = try racket.handVerdict(samples: samples, info: bundle.info)
        try await repository.saveStrokes(StrokeFile(modelVersion: classifier.version, strokes: events), hands: hands, from: bundle)
        // While the samples are at hand.
        _ = await repository.curves(try await repository.bundle(bundle.info.sessionID))
        Log.note(.analysis, "\(events.count) strokes, model \(classifier.version), hands \(hands.rawValue)")
    }

    /// Finds and names the strokes; how depends on the wrist the Watch was on.
    private func strokes(samples: [MotionSample], bundle: SessionBundle, classifier: any StrokeClassifying, progress: (Double) -> Void) throws -> [StrokeEvent] {
        let dps = samples.map(\.gyroDPS)
        let found = try bundle.info.measuresSwing ? nil : classifier.scan(samples: samples, info: bundle.info, progress: progress)
        let all: [(t: Double, kind: StrokeKind, confidence: Double)]
        if let found {
            all = found
        } else {
            let peaks = StrokeDetector.peaks(t: samples.map(\.t), dps: dps)
            all = try peaks.enumerated().map { position, index in
                try Task.checkCancellation()
                let time = samples[index].t
                let reach = TennisConfig.windowBefore + 0.2
                let from = samples.partitioningIndex { $0.t >= time - reach }
                let to = samples.partitioningIndex { $0.t > time + reach }
                let result = try classifier.classify(samples: Array(samples[from..<to]), center: time, info: bundle.info)
                if position % 20 == 0 { progress(Double(position) / Double(peaks.count)) }
                return (time, result.kind, result.confidence)
            }
        }
        // Another model, or the other wrist, puts the same stroke at another instant.
        let isSameWay = bundle.strokes?.modelVersion == classifier.version
        let ids = StrokeIdentity.ids(for: all.map(\.t), known: known(bundle),
                                     within: isSameWay ? TennisConfig.eventMatchSeconds : TennisConfig.eventRematchSeconds)
        return zip(all, ids).map { stroke, id in
            let from = samples.partitioningIndex { $0.t >= stroke.t - TennisConfig.swingHalfWindow }
            let to = samples.partitioningIndex { $0.t > stroke.t + TennisConfig.swingHalfWindow }
            return StrokeEvent(eventID: id, tWatch: stroke.t, tVideo: bundle.sync.flatMap { $0.status == .failed ? nil : $0.toVideo(stroke.t) },
                               peakDPS: dps[from..<to].max() ?? 0, kind: stroke.kind, confidence: stroke.confidence)
        }
    }

    private func known(_ bundle: SessionBundle) -> [(id: String, t: Double)] {
        var all: [(id: String, t: Double)] = (bundle.strokes?.strokes ?? []).map { ($0.eventID, $0.tWatch) }
        all += bundle.labels.map { ($0.eventID, $0.tWatch) }
        all += bundle.outcomes.compactMap { outcome in outcome.tWatch.map { (outcome.eventID, $0) } }
        var ids: Set<String> = []
        return all.filter { ids.insert($0.id).inserted }
    }

    private func locate(_ bundle: SessionBundle, progress: @Sendable (Double) -> Void) async throws -> AnalysisState {
        let id = bundle.info.sessionID
        progress(0)
        let reader = try await VideoFrameReader(url: repository.videoURL(id))
        guard let locator = PlayerLocator(bundle: bundle, reader: reader) else { return .done }
        let ask = try await locator.run(progress: progress) { point in
            // More of the recording arrived: the strokes come first, then the places are worked out from the start.
            if try await repository.work(id).namesStale { throw CancellationError() }
            try await repository.write(point.records, SessionStore.File.positions, session: id)
            try await repository.updateWork(id) {
                $0.locatedUntil = point.until
                $0.reducedDetail = point.reducedDetail
                $0.unsure = point.unsure
                $0.company = point.company
                $0.readFrames = point.readFrames
                $0.unreadableFrames = point.unreadableFrames
            }
        }
        Log.note(.analysis, ask == nil ? "positions done" : "asking who the wearer is")
        if let ask {
            try await repository.updateWork(id) { $0.askingAt = ask }
            return .needsWearer([ask])
        }
        try await repository.updateWork(id) { $0.positionsDone = true }
        return NextStep.finished(try await repository.work(id))
    }
}
