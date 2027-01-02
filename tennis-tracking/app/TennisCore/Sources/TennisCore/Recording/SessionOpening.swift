/// Marks a session as being recorded, in `recording.json`, until it is clear that the recording got under way.
public struct SessionOpening: Sendable {
    private let id: String
    private let store: SessionStore
    private let before: RecordingState?

    public init(_ id: String, clock: ClockAnchor, in store: SessionStore) throws {
        self.id = id
        self.store = store
        before = try store.read(RecordingState.self, RecordingState.fileName, session: id)
        try store.write(RecordingState(isOpen: true, clock: clock), RecordingState.fileName, session: id)
    }

    /// The recording failed to start: a session that was stopped is stopped again, one that was cut off can still go on by itself.
    /// Does nothing for a new session, whose folder goes.
    public func takeBack() throws {
        if let before { try store.write(before, RecordingState.fileName, session: id) }
    }
}
