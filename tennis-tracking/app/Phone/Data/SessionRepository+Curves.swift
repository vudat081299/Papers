import Foundation
import TennisCore

/// One swing of the racket arm, to be drawn among others.
struct Swing: Equatable, Sendable {
    var id: String
    var tWatch: Double
    var peakDPS: Double
    /// As in `CurveFile`, but with the jolt of the hit in the middle, or the fastest turn when there was none.
    var curve: [Int?]
}

/// The way of the wrist in one stroke that has a jolt: enough to tell its group.
struct SwingWay: Equatable, Sendable {
    var session: String
    var stroke: String
    var wrist: String
}

/// One session, for the groups that go over all of them.
struct SessionWays: Sendable {
    /// Sessions are read by date.
    var order: (startedAt: String, id: String)
    /// In time order.
    var ways: [StrokeKind: [SwingWay]]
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
        let records = file.byStroke
        return namedStrokes.compactMap { stroke, own in
            guard own == kind, let record = records[stroke.eventID], record.curve.contains(where: { $0 != nil }) else { return nil }
            return Swing(id: stroke.eventID, tWatch: stroke.tWatch, peakDPS: stroke.peakDPS, curve: SwingCurve.centered(record.curve, at: record.path.snapS ?? 0))
        }
    }

    func ways(in file: CurveFile) -> SessionWays {
        let records = file.byStroke
        let known = namedStrokes.compactMap { stroke, kind -> (kind: StrokeKind, way: SwingWay)? in
            guard let path = records[stroke.eventID]?.path, path.snapS != nil, let wrist = path.wrist else { return nil }
            return (kind, SwingWay(session: info.sessionID, stroke: stroke.eventID, wrist: wrist))
        }
        return SessionWays(order: (info.startedAt, info.sessionID), ways: Dictionary(grouping: known, by: \.kind).mapValues { $0.map(\.way) })
    }
}

extension CurveFile {
    var byStroke: [String: Record] { Dictionary(curves.map { ($0.eventID, $0) }, uniquingKeysWith: { first, _ in first }) }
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
        let file = CurveFile(strokes: strokes, samples: samples, hand: bundle.info.racketHand, measuresPath: bundle.capabilities.has(.kinds))
        await saveCurves(file, from: bundle)
        return file
    }

    /// Of the kept curves only the sign of the roll depends on the racket hand, so this also works when the recording is gone.
    func mirrorRolls(_ id: String) {
        guard var file = (try? store.read(CurveFile.self, SessionStore.File.curves, session: id)) ?? nil else { return }
        for index in file.curves.indices { file.curves[index].path.rollDeg = file.curves[index].path.rollDeg.map { -$0 } }
        keep(file, session: id)
    }

    /// While the rest of a recording is still on its way the last curves are cut short, so they are not kept.
    private func saveCurves(_ file: CurveFile, from bundle: SessionBundle) {
        let id = bundle.info.sessionID
        guard hasAllMotion(id), (try? store.read(MotionManifest.self, SessionStore.File.manifest, session: id)) == bundle.manifest else { return }
        keep(file, session: id)
    }

    /// On one line: with a line for every number the file would be three times as long.
    private func keep(_ file: CurveFile, session id: String) {
        try? JSONEncoder().encode(file).write(to: store.url(SessionStore.File.curves, session: id), options: .atomic)
    }

    /// Every other session of the same racket hand and the same sensor, the oldest first.
    nonisolated func ways(beside info: SessionInfo, at place: SwingPlace) async -> [SessionWays] {
        let sessions = ((try? store.list()) ?? []).filter { $0.sessionID != info.sessionID && $0.racketHand == info.racketHand && $0.measuresSwing }
        var found: [SessionWays] = []
        for session in sessions.reversed() where !Task.isCancelled {
            guard let bundle = try? await bundle(session.sessionID), bundle.swingPlace == place, let file = await curves(bundle) else { continue }
            found.append(bundle.ways(in: file))
        }
        return found
    }

    /// The strokes behind `ways`, in the same order.
    nonisolated func swings(_ ways: [SwingWay], of kind: StrokeKind) async -> [Swing] {
        var found: [String: Swing] = [:]
        for id in Set(ways.map(\.session)) {
            guard let bundle = try? await bundle(id), let file = await curves(bundle) else { continue }
            let wanted = Set(ways.filter { $0.session == id }.map(\.stroke))
            for swing in bundle.swings(of: kind, in: file) where wanted.contains(swing.id) { found[swing.id] = swing }
        }
        return ways.compactMap { found[$0.stroke] }
    }
}
