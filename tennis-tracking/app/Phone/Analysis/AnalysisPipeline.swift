import Foundation
import TennisCore

/// Steps after a session. Each one reads the files of the step before and writes its own,
/// so a stopped run continues at the step whose file is missing.
struct AnalysisPipeline: Sendable {
    let repository: SessionRepository
    /// Versions of the two models in this build; a session analysed with another one is named again.
    private let versions = Task {
        (racket: try? await CoreMLClassifier.bundled(Wrist.racket).version, other: try? await CoreMLClassifier.bundled(Wrist.other).version)
    }

    func exists(_ id: String) async -> Bool { await (try? repository.info(id)) != nil }

    /// What can be done next, without doing it.
    func state(_ id: String) async throws -> AnalysisState {
        guard await repository.hasAllMotion(id) else {
            let progress = await repository.motionProgress(id)
            return .waitingForWatch(received: progress.received, total: progress.total)
        }
        let bundle = try await repository.bundle(id)
        if case .rest(let state) = NextStep(bundle, model: await version(for: bundle)) { return state }
        return .queued
    }

    /// Step after step until the app cannot go on alone.
    func run(_ id: String, progress: @escaping @Sendable (AnalysisStep, Double) -> Void) async throws -> AnalysisState {
        var mayMatchAgain = true
        // Asked again before every step: the Watch may have sent more of the recording meanwhile.
        while await repository.hasAllMotion(id) {
            try Task.checkCancellation()
            let bundle = try await repository.bundle(id)
            var step = NextStep(bundle, model: await version(for: bundle))
            // A run is also how the player asks for another try.
            if mayMatchAgain, bundle.hasVideo, bundle.sync?.status == .failed { step = .matchClocks }
            switch step {
            case .matchClocks:
                mayMatchAgain = false
                try await matchClocks(bundle) { progress(.sync, $0) }
            case .findStrokes:
                try await findStrokes(bundle) { progress(.detect, $0) }
                await repository.releaseMotion()
            case .locate:
                return try await locate(bundle) { progress(.locate, $0) }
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

    private func matchClocks(_ bundle: SessionBundle, progress: @Sendable (Double) -> Void) async throws {
        progress(0)
        let id = bundle.info.sessionID
        let samples = try await repository.motion(id)
        guard let videoStart = bundle.videoStart, let watchStart = samples.first?.t else { throw CocoaError(.fileReadCorruptFile) }
        let peaks = StrokeDetector.peaks(t: samples.map(\.t), dps: samples.map(\.gyroDPS))
        let sounds = try await AudioTrackReader.sounds(in: repository.videoURL(id), startTime: videoStart, progress: progress)
        try Task.checkCancellation()
        let starts = SyncResolver.Starts(watch: watchStart, video: videoStart, watchClock: bundle.manifest?.clockOffset, videoClock: bundle.work.clock)
        let result = SyncResolver.resolve(watchClaps: ClapFinder.watch(samples: samples), videoClaps: sounds.claps, watchStrokes: peaks.map { samples[$0].t },
                                          videoHits: sounds.hits, starts: starts)
        // First, because the strokes on disk still carry the video times of the old match.
        try await repository.updateWork(id) {
            $0.syncFailure = result.failure
            $0.namesStale = true
        }
        try await repository.write(result.record, SessionStore.File.sync, session: id)
        Log.note(.analysis, "clocks \(result.record.status.rawValue), \(result.record.anchors.count) anchors" + (result.failure.map { ", \($0.rawValue)" } ?? ""))
    }

    private func findStrokes(_ bundle: SessionBundle, progress: @Sendable (Double) -> Void) async throws {
        progress(0)
        let classifier = try await CoreMLClassifier.bundled(bundle.info.measuresSwing ? Wrist.racket : Wrist.other)
        let samples = try await repository.motion(bundle.info.sessionID)
        let events = try strokes(samples: samples, bundle: bundle, classifier: classifier, progress: progress)
        let racket = bundle.info.measuresSwing ? classifier : try await CoreMLClassifier.bundled(Wrist.racket)
        let hands = try racket.handVerdict(samples: samples, info: bundle.info)
        try await repository.saveStrokes(StrokeFile(modelVersion: classifier.version, strokes: events), hands: hands, from: bundle)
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
