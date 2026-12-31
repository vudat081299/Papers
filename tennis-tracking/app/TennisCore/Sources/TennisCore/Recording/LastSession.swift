import Foundation

/// The session that was stopped on this Watch a short while ago and can go on. Read from the disk, so it outlives the app.
public struct LastSession: Equatable, Sendable {
    /// As long as the iPhone offers to go on. After that the player has most likely left the court.
    public static let withinSeconds = 1800.0

    public let info: SessionInfo
    /// Unix time of the last sample.
    let endedAt: Double

    public init(info: SessionInfo, endedAt: Double) { self.info = info; self.endedAt = endedAt }
    /// Only the newest one: a session goes on where the player left off.
    public init?(in store: SessionStore) {
        guard let info = (try? store.list())?.first,
              let state = (try? store.read(RecordingState.self, RecordingState.fileName, session: info.sessionID)) ?? nil, !state.isOpen,
              let last = MotionChunkWriter.lastTime(directory: store.directory(info.sessionID)) else { return nil }
        self.init(info: info, endedAt: last + state.clock.offset)
    }

    /// Whether the Watch offers it. One that an iPhone filmed goes on from there, or it would miss the camera; one stopped on the iPhone is over.
    public func canGoOnHere(isFilmed: Bool, stoppedByPhone: Bool) -> Bool { info.phoneModel == nil && !isFilmed && !stoppedByPhone }

    public func canGoOn(at unix: Double) -> Bool { unix - endedAt <= Self.withinSeconds }
}
