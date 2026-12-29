import Foundation
import TennisCore

/// One swing of the racket arm, to be drawn among others.
struct Swing: Equatable, Sendable {
    var id: String
    var tWatch: Double
    var peakDPS: Double
    /// As in `CurveFile`.
    var curve: [Int?]
}

/// Where the sensor turned with the swing. A racket turns differently from a wrist, so the two are never drawn over each other.
enum SwingPlace: Equatable, Sendable { case wrist, racket }

extension SessionBundle {
    /// `nil` when nothing measured the racket arm.
    var swingPlace: SwingPlace? {
        guard info.measuresSwing, capabilities.has(.swingSpeed) else { return nil }
        return manifest?.device?.placement == .racketHandle ? .racket : .wrist
    }

    /// What is no stroke is left out, by the same rule as in `ShotTable`.
    var namedStrokes: [(stroke: StrokeEvent, kind: StrokeKind)] {
        let label = Dictionary(labels.map { ($0.eventID, $0) }, uniquingKeysWith: { $1.updatedAt >= $0.updatedAt ? $1 : $0 })
        return events.compactMap { stroke in
            let own = label[stroke.eventID]
            let kind = own?.kind ?? stroke.kind
            return own?.deleted == true || kind == .none ? nil : (stroke, kind)
        }
    }

    func swings(of kind: StrokeKind, in file: CurveFile) -> [Swing] {
        let curves = Dictionary(file.curves.map { ($0.eventID, $0.curve) }, uniquingKeysWith: { first, _ in first })
        return namedStrokes.compactMap { stroke, own in
            guard own == kind, let curve = curves[stroke.eventID], curve.contains(where: { $0 != nil }) else { return nil }
            return Swing(id: stroke.eventID, tWatch: stroke.tWatch, peakDPS: stroke.peakDPS, curve: curve)
        }
    }
}

/// `curves.json`: worked out from the samples once, then read.
extension SessionRepository {
    /// `nil` when the Watch was on the other wrist or its recording cannot be read.
    nonisolated func curves(_ bundle: SessionBundle) async -> CurveFile? {
        let id = bundle.info.sessionID
        guard bundle.info.measuresSwing else { return nil }
        let strokes = bundle.namedStrokes.map(\.stroke)
        let kept = (try? store.read(CurveFile.self, SessionStore.File.curves, session: id)) ?? nil
        if let kept, kept.holds(strokes) { return kept }
        // A recording that is gone, or not whole any more, must not take away what was once worked out from it.
        let left = kept?.remainder(for: strokes)
        // Straight from the disk, so that the samples of the session on screen stay at hand.
        let atHand = await motionAtHand(id)
        if let left, atHand == nil, await !hasAllMotion(id) { return left }
        guard let samples = atHand ?? (try? store.motion(session: id)), !samples.isEmpty else { return left }
        let file = CurveFile(strokes: strokes, samples: samples, measuresArm: bundle.capabilities.has(.kinds))
        await saveCurves(file, from: bundle)
        return file
    }

    /// While the rest of a recording is still on its way the last curves are cut short, so they are not kept.
    private func saveCurves(_ file: CurveFile, from bundle: SessionBundle) {
        let id = bundle.info.sessionID
        guard hasAllMotion(id), (try? store.read(MotionManifest.self, SessionStore.File.manifest, session: id)) == bundle.manifest else { return }
        // On one line: with a line for every number the file would be three times as long.
        try? JSONEncoder().encode(file).write(to: store.url(SessionStore.File.curves, session: id), options: .atomic)
    }

    /// The last `count` strokes of one kind in the sessions before this one, the oldest first.
    nonisolated func swings(of kind: StrokeKind, at place: SwingPlace, before info: SessionInfo, count: Int) async -> [Swing] {
        let sessions = ((try? store.list()) ?? []).filter { ($0.startedAt, $0.sessionID) < (info.startedAt, info.sessionID) && $0.measuresSwing }
        var found: [Swing] = []
        for session in sessions where found.count < count && !Task.isCancelled && mayHold(kind, session.sessionID) {
            guard let bundle = try? await bundle(session.sessionID), bundle.swingPlace == place, let file = await curves(bundle) else { continue }
            found = bundle.swings(of: kind, in: file).suffix(count - found.count) + found
        }
        return found
    }

    /// Looked up in two small files, because most sessions have no overhead at all.
    private nonisolated func mayHold(_ kind: StrokeKind, _ id: String) -> Bool {
        let strokes = (try? store.read(StrokeFile.self, SessionStore.File.strokes, session: id)) ?? nil
        guard let strokes else { return false }
        let labels = (try? store.read([StrokeLabel].self, SessionStore.File.labels, session: id)) ?? nil
        return strokes.strokes.contains { $0.kind == kind } || labels?.contains { $0.kind == kind } == true
    }
}
