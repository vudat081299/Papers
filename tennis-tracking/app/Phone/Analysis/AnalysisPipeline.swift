import Foundation
import TennisCore

enum AnalysisStep: Int, CaseIterable, Sendable {
    case sync, detect, locate

    var title: String {
        switch self {
        case .sync: return "Khớp giờ Watch và video"
        case .detect: return "Tìm cú và đoán loại"
        case .locate: return "Tìm vị trí trên sân"
        }
    }
}

enum AnalysisState: Equatable, Sendable {
    /// Counts of motion files; `total` is unknown until the Watch has sent its list.
    case waitingForWatch(received: Int, total: Int?)
    case noVideo
    case queued
    case running(AnalysisStep, Double)
    case needsCalibration
    /// The video times to show. One while the analysis waits for the first answer, any number once it is finished.
    case needsWearer([Double])
    case blocked(String)
    case paused
    case failed(String)
    case done
}

/// Steps after a session. Each one reads the files of the step before and writes its own,
/// so a stopped run continues at the step whose file is missing.
struct AnalysisPipeline: Sendable {
    let repository: SessionRepository
    /// Versions of the two models in this build; a session analysed with another one is named again.
    private let versions = Task {
        (racket: try? await CoreMLClassifier.bundled(Wrist.racket).version, other: try? await CoreMLClassifier.bundled(Wrist.other).version)
    }

    /// What can be done next, without doing it.
    func state(_ id: String) async throws -> AnalysisState {
        guard await repository.hasAllMotion(id) else {
            let progress = await repository.motionProgress(id)
            return .waitingForWatch(received: progress.received, total: progress.total)
        }
        let bundle = try await repository.bundle(id)
        guard let strokes = bundle.strokes else { return .queued }
        let models = await versions.value
        if let version = bundle.info.measuresSwing ? models.racket : models.other, version != strokes.modelVersion || strokes.config != StrokeFile.currentConfig { return .queued }
        if bundle.work.namesStale { return .queued }
        if !bundle.hasVideo { return .noVideo }
        guard let sync = bundle.sync else { return .queued }
        if sync.status == .failed { return .blocked(Self.message(for: bundle.work.syncFailure ?? .clapsDisagree)) }
        if bundle.work.positionsDone || bundle.work.positionsSkipped { return finished(bundle.work) }
        if bundle.calibrations.isEmpty { return .needsCalibration }
        if let until = bundle.work.locatedUntil, let ask = pendingQuestion(bundle, at: until) { return .needsWearer([ask]) }
        return .queued
    }

    func run(_ id: String, progress: @escaping @Sendable (AnalysisStep, Double) -> Void) async throws -> AnalysisState {
        guard await repository.hasAllMotion(id) else { return try await state(id) }
        var bundle = try await repository.bundle(id)
        let samples = try await repository.motion(id)
        let t = samples.map(\.t)
        let dps = samples.map(\.gyroDPS)
        let peaks = StrokeDetector.peaks(t: t, dps: dps)
        var clockChanged = false

        if bundle.hasVideo, bundle.sync == nil || bundle.sync?.status == .failed {
            progress(.sync, 0)
            let result = try await synchronise(bundle, samples: samples, strokes: peaks.map { t[$0] }) { progress(.sync, $0) }
            try await repository.write(result.record, SessionStore.File.sync, session: id)
            try await repository.updateWork(id) { $0.syncFailure = result.failure }
            Log.note(.analysis, "clocks \(result.record.status.rawValue), \(result.record.anchors.count) anchors" + (result.failure.map { ", \($0.rawValue)" } ?? ""))
            bundle.sync = result.record
            clockChanged = true
        }

        let classifier = try await CoreMLClassifier.bundled(bundle.info.measuresSwing ? Wrist.racket : Wrist.other)
        if clockChanged || bundle.work.namesStale || bundle.strokes?.modelVersion != classifier.version
            || bundle.strokes?.config != StrokeFile.currentConfig {
            progress(.detect, 0)
            let events = try strokes(peaks: peaks, samples: samples, dps: dps, bundle: bundle, classifier: classifier) { progress(.detect, $0) }
            try await repository.saveStrokes(StrokeFile(modelVersion: classifier.version, strokes: events), from: bundle)
            Log.note(.analysis, "\(events.count) strokes, model \(classifier.version)")
        }
        await repository.releaseMotion()
        guard bundle.hasVideo else { return .noVideo }

        bundle = try await repository.bundle(id)
        if bundle.sync?.status == .failed { return .blocked(Self.message(for: bundle.work.syncFailure ?? .clapsDisagree)) }
        if bundle.work.positionsDone || bundle.work.positionsSkipped { return finished(bundle.work) }
        if bundle.calibrations.isEmpty { return .needsCalibration }
        return try await locate(bundle) { progress(.locate, $0) }
    }

    // MARK: Steps

    private func synchronise(_ bundle: SessionBundle, samples: [MotionSample], strokes: [Double],
                             progress: @Sendable (Double) -> Void) async throws -> (record: SyncRecord, failure: SyncFailure?) {
        guard let videoStart = bundle.videoStart, let watchStart = samples.first?.t else { throw CocoaError(.fileReadCorruptFile) }
        let watchClaps = ClapFinder.watch(samples: samples)
        let sounds = try await AudioTrackReader.sounds(in: repository.videoURL(bundle.info.sessionID), startTime: videoStart, progress: progress)
        try Task.checkCancellation()
        return SyncResolver.resolve(watchClaps: watchClaps, videoClaps: sounds.claps, watchStrokes: strokes, videoHits: sounds.hits,
                                    watchStart: watchStart, videoStart: videoStart)
    }

    /// Finds and names the strokes; how depends on the wrist the Watch was on.
    private func strokes(peaks: [Int], samples: [MotionSample], dps: [Double], bundle: SessionBundle, classifier: any StrokeClassifying,
                         progress: (Double) -> Void) throws -> [StrokeEvent] {
        let found = try bundle.info.measuresSwing ? nil : classifier.scan(samples: samples, info: bundle.info, progress: progress)
        let all: [(t: Double, kind: StrokeKind, confidence: Double)]
        if let found {
            all = found
        } else {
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
        if let until = bundle.work.locatedUntil, let ask = pendingQuestion(bundle, at: until) { return .needsWearer([ask]) }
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
        return finished(try await repository.work(id))
    }

    /// Places the app was not sure about are asked for together, and only once everything else is worked out.
    private func finished(_ work: SessionWork) -> AnalysisState {
        work.positionsSkipped || work.unsure.isEmpty ? .done : .needsWearer(work.unsure.map(\.tVideo))
    }

    private func pendingQuestion(_ bundle: SessionBundle, at until: Double) -> Double? {
        guard let asking = bundle.work.askingAt, asking == until,
              !bundle.work.wearer.contains(where: { $0.tVideo == asking }) else { return nil }
        return asking
    }

    static func message(for failure: SyncFailure) -> String {
        switch failure {
        case .noClaps:
            return "App chưa nghe rõ ba tiếng vỗ ở cả hai máy. Gió, tiếng ồn hay khoảng cách đều có thể che mất. Bạn chỉ cho app một cú trên video là khớp được, mất khoảng một phút."
        case .clapsDisagree:
            return "App nghe thấy vài cụm tiếng vỗ nhưng không chắc cụm nào ứng với cụm nào. Bạn chỉ cho app một cú trên video là khớp được, mất khoảng một phút."
        case .noVideoSound:
            return "Video này không có tiếng nên app không tự khớp được. Bạn chỉ cho app một cú trên video là khớp được, mất khoảng một phút. Để lần sau app tự khớp, hãy bật quyền micro."
        }
    }
}
