import Foundation
import TennisCore

/// Every session there is to look at: those recorded on this phone, and the copies from the web. It changes nothing; that is what `SessionRepository` is for.
struct SessionLibrary: Sendable {
    let own: SessionRepository
    let copies: CopyStore

    /// Newest first. A recording hides the copy of the same session, also while it is not analysed yet.
    func sessions() async throws -> [SessionInfo] {
        let recorded = try await own.sessions()
        return try await (recorded + copied(beside: recorded).map { SessionInfo($0) }).sorted { ($0.startedAt, $0.sessionID) > ($1.startedAt, $1.sessionID) }
    }

    /// Those without a recording here.
    func copied() async throws -> [WebSession] { try await copied(beside: own.sessions()) }

    private func copied(beside recorded: [SessionInfo]) async -> [WebSession] {
        let known = Set(recorded.map(\.sessionID))
        return await copies.all().values.filter { !known.contains($0.sessionID) }
    }

    func bundle(_ id: String) async throws -> SessionBundle {
        if try await own.info(id) == nil, let copy = await copies.session(id) { return SessionBundle(copy: copy) }
        return try await own.bundle(id)
    }

    /// `nil` when the Watch was on the other wrist or nothing is left of its recording.
    func curves(_ bundle: SessionBundle) async -> CurveFile? {
        guard bundle.isCopy else { return await own.curves(bundle) }
        guard bundle.info.measuresSwing else { return nil }
        return await copies.curves(bundle.info.sessionID)?.remainder(for: bundle.namedStrokes.map(\.stroke))
    }

    /// Changes with everything that is read of a session.
    func version(_ id: String) async -> String { own.exists(id) ? own.fingerprint(id) : await copies.version(id) }

    /// Every other session of the same racket hand and the same sensor, the oldest first.
    func ways(beside info: SessionInfo, at place: SwingPlace) async -> [SessionWays] {
        let sessions = ((try? await sessions()) ?? []).filter { $0.sessionID != info.sessionID && $0.racketHand == info.racketHand && $0.measuresSwing }
        var found: [SessionWays] = []
        for session in sessions.reversed() where !Task.isCancelled {
            guard let bundle = try? await bundle(session.sessionID), bundle.swingPlace == place, let file = await curves(bundle) else { continue }
            found.append(bundle.ways(in: file))
        }
        return found
    }

    /// The strokes behind `ways`, in the same order.
    func swings(_ ways: [SwingWay], of kind: StrokeKind) async -> [Swing] {
        var found: [String: Swing] = [:]
        for id in Set(ways.map(\.session)) {
            guard let bundle = try? await bundle(id), let file = await curves(bundle) else { continue }
            let wanted = Set(ways.filter { $0.session == id }.map(\.stroke))
            for swing in bundle.swings(of: kind, in: file) where wanted.contains(swing.id) { found[swing.id] = swing }
        }
        return ways.compactMap { found[$0.stroke] }
    }
}
