import Foundation
import TennisCore

enum AnalysisStep: Int, CaseIterable, Sendable {
    case sync, detect, locate

    var title: String {
        switch self {
        case .sync: return "Khớp giờ Watch và video"
        case .detect: return "Tìm và nhận loại cú"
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
    case needsWearer(Double)
    case blocked(String)
    case paused
    case failed(String)
    case done
}

/// Steps after a session. Each one reads the files of the step before and writes its own,
/// so a stopped run continues at the step whose file is missing.
struct AnalysisPipeline: Sendable {
    let repository: SessionRepository
    /// Version of the model in this build; a session analysed with another one is named again.
    private let modelVersion = Task { try? await CoreMLClassifier.bundled().version }

    /// What can be done next, without doing it.
    func state(_ id: String) async throws -> AnalysisState {
        guard await repository.hasAllMotion(id) else {
            let progress = await repository.motionProgress(id)
            return .waitingForWatch(received: progress.received, total: progress.total)
        }
        let bundle = try await repository.bundle(id)
        guard let strokes = bundle.strokes else { return .queued }
        if let version = await modelVersion.value, version != strokes.modelVersion { return .queued }
        if !bundle.hasVideo { return .noVideo }
        guard let sync = bundle.sync else { return .queued }
        if sync.status == .failed { return .blocked(Self.message(for: bundle.work.syncFailure ?? .clapsDisagree)) }
        if bundle.work.positionsDone || bundle.work.positionsSkipped { return .done }
        if bundle.calibrations.isEmpty { return .needsCalibration }
        if let until = bundle.work.locatedUntil, let ask = pendingQuestion(bundle, at: until) { return .needsWearer(ask) }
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
            bundle.sync = result.record
            clockChanged = true
        }

        let classifier = try await CoreMLClassifier.bundled()
        if clockChanged || bundle.strokes?.modelVersion != classifier.version {
            progress(.detect, 0)
            let events = try name(peaks: peaks, samples: samples, dps: dps, bundle: bundle, classifier: classifier) { progress(.detect, $0) }
            let file = StrokeFile(modelVersion: classifier.version, strokes: events)
            try await repository.write(file, SessionStore.File.strokes, session: id)
        }
        await repository.releaseMotion()
        guard bundle.hasVideo else { return .noVideo }

        bundle = try await repository.bundle(id)
        if bundle.sync?.status == .failed { return .blocked(Self.message(for: bundle.work.syncFailure ?? .clapsDisagree)) }
        if bundle.work.positionsDone || bundle.work.positionsSkipped { return .done }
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

    private func name(peaks: [Int], samples: [MotionSample], dps: [Double], bundle: SessionBundle, classifier: any StrokeClassifying,
                      progress: (Double) -> Void) throws -> [StrokeEvent] {
        let ids = StrokeIdentity.ids(for: peaks.map { samples[$0].t }, known: known(bundle), within: TennisConfig.eventMatchSeconds)
        return try peaks.enumerated().map { position, index in
            try Task.checkCancellation()
            let time = samples[index].t
            let reach = TennisConfig.windowBefore + 0.2
            let from = samples.partitioningIndex { $0.t >= time - reach }
            let to = samples.partitioningIndex { $0.t > time + reach }
            let result = try classifier.classify(samples: Array(samples[from..<to]), center: time, info: bundle.info)
            if position % 20 == 0 { progress(Double(position) / Double(peaks.count)) }
            return StrokeEvent(eventID: ids[position], tWatch: time, tVideo: bundle.sync.flatMap { $0.status == .failed ? nil : $0.toVideo(time) }, peakDPS: dps[index],
                               kind: result.kind, confidence: result.confidence)
        }
    }

    private func known(_ bundle: SessionBundle) -> [(id: String, t: Double)] {
        let old = (bundle.strokes?.strokes ?? []).map { (id: $0.eventID, t: $0.tWatch) }
        let ids = Set(old.map(\.id))
        return old + bundle.labels.filter { !ids.contains($0.eventID) }.map { (id: $0.eventID, t: $0.tWatch) }
    }

    private func locate(_ bundle: SessionBundle, progress: @Sendable (Double) -> Void) async throws -> AnalysisState {
        let id = bundle.info.sessionID
        if let until = bundle.work.locatedUntil, let ask = pendingQuestion(bundle, at: until) { return .needsWearer(ask) }
        progress(0)
        let reader = try await VideoFrameReader(url: repository.videoURL(id))
        guard let locator = PlayerLocator(bundle: bundle, reader: reader) else { return .done }
        let ask = try await locator.run(progress: progress) { point in
            try await repository.write(point.records, SessionStore.File.positions, session: id)
            try await repository.updateWork(id) {
                $0.locatedUntil = point.until
                $0.reducedDetail = point.reducedDetail
            }
        }
        if let ask {
            try await repository.updateWork(id) { $0.askingAt = ask }
            return .needsWearer(ask)
        }
        try await repository.updateWork(id) { $0.positionsDone = true }
        return .done
    }

    private func pendingQuestion(_ bundle: SessionBundle, at until: Double) -> Double? {
        guard let asking = bundle.work.askingAt, asking == until,
              !bundle.work.wearer.contains(where: { $0.tVideo == asking }) else { return nil }
        return asking
    }

    static func message(for failure: SyncFailure) -> String {
        switch failure {
        case .noClaps:
            return "Không tìm thấy ba tiếng vỗ tay khớp nhau ở Watch và video, và cũng không đủ cú đánh để khớp thay. Bạn vẫn xem và sửa được từng cú; chỉ thiếu video và vị trí trên sân."
        case .clapsDisagree:
            return "Các cụm vỗ tay ở Watch và trong video không khớp nhau, nên app không biết tin cụm nào. Bạn vẫn xem và sửa được từng cú; chỉ thiếu video và vị trí trên sân."
        case .noVideoSound:
            return "Video không có tiếng nên không khớp được giờ với Watch. Bạn vẫn xem và sửa được từng cú; chỉ thiếu video và vị trí trên sân. Hãy kiểm tra quyền micro cho lần quay sau."
        }
    }
}
