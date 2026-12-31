import Foundation
import TennisCore

struct LiveName: Equatable, Sendable {
    /// `nil`: the model could not be asked.
    var kind: StrokeKind?
    var confidence: Double?
}

protocol LiveNaming: Sendable {
    /// Loading a model takes a moment that the first stroke must not wait for.
    func warmUp(_ info: SessionInfo) async
    /// Names for settled swings, by id. Every swing gets an entry.
    func names(of strokes: [LiveStroke], in feed: LiveFeed, info: SessionInfo) async -> [Double: LiveName]
    /// Strokes after `done` for a Watch on the other wrist. The ids are their times. `seen`: the newest sample of the scan before.
    func scan(_ samples: [MotionSample], seen: Double, after done: Double, info: SessionInfo) async -> [LiveHit]
}

/// Names the strokes while they come in, with the models that name them again from the files afterwards.
actor LiveNamer: LiveNaming {
    /// Made for this actor alone and never used outside it.
    struct Loaded: @unchecked Sendable { let model: any StrokeClassifying }

    private let load: @Sendable (String) async -> Loaded
    private var known: [String: any StrokeClassifying] = [:]

    init(load: @escaping @Sendable (String) async -> Loaded = { Loaded(model: (try? await CoreMLClassifier.bundled($0)) ?? NoClassifier()) }) {
        self.load = load
    }

    func warmUp(_ info: SessionInfo) async { _ = await classifier(info.measuresSwing ? Wrist.racket : Wrist.other) }

    func names(of strokes: [LiveStroke], in feed: LiveFeed, info: SessionInfo) async -> [Double: LiveName] {
        let model = await classifier(Wrist.racket)
        var names: [Double: LiveName] = [:]
        for stroke in strokes {
            let named = feed.samples(around: stroke).flatMap { try? model.classify(samples: $0, center: stroke.t, info: info) }
            // Without any confidence there was no window or no model.
            names[stroke.id] = named.flatMap { $0.confidence > 0 ? LiveName(kind: $0.kind, confidence: $0.confidence) : nil } ?? LiveName()
        }
        return names
    }

    /// Seconds looked at again each time, enough for the smoothing around a stroke.
    private static let reach = 5.0
    /// The end of the scan before that has to be looked at again, because its last strokes were not settled.
    private static let overlap = 3.0

    func scan(_ samples: [MotionSample], seen: Double, after done: Double, info: SessionInfo) async -> [LiveHit] {
        guard let last = samples.last?.t else { return [] }
        let from = min(last - Self.reach, seen - Self.overlap)
        let recent = Array(samples.drop { $0.t < from })
        // A clearer one right after a stroke could still take its place.
        let settled = last - (Double(TennisConfig.windowSamples) / TennisConfig.windowRate - TennisConfig.windowBefore) - TennisConfig.strokeMinDistance
        let found = try? await classifier(Wrist.other).scan(samples: recent, info: info) { _ in }
        return (found ?? []).filter { $0.t > done + TennisConfig.strokeMinDistance }
            .map { LiveHit(id: $0.t, t: $0.t, kind: $0.kind, confidence: $0.confidence, peakDPS: nil, isSettled: $0.t <= settled) }
    }

    private func classifier(_ name: String) async -> any StrokeClassifying {
        if let model = known[name] { return model }
        let model = await load(name).model
        known[name] = known[name] ?? model
        return known[name] ?? model
    }
}
