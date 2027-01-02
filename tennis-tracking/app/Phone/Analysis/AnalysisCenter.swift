import Foundation
import Observation

/// Runs one session at a time, away from the main actor, and tells the screens how far it is.
@MainActor
@Observable
final class AnalysisCenter {
    private(set) var states: [String: AnalysisState] = [:]
    /// Grows whenever a session has new results to show.
    private(set) var revision = 0
    private(set) var current: String?
    private var pace = AnalysisPace()

    @ObservationIgnored private let pipeline: AnalysisPipeline
    @ObservationIgnored private var queue: [String] = []
    @ObservationIgnored private var task: Task<Void, Never>?
    /// Recording or the background: nothing may run, but the queue is kept.
    @ObservationIgnored private var holds: Set<String> = []
    /// Stopped by the player; starts again only when the player asks.
    @ObservationIgnored private var stopped: Set<String> = []

    /// Something new arrived for the running session; looked at when the run is over.
    @ObservationIgnored private var changed: Set<String> = []
    /// How many changes of their files are under way; nothing may start before the last one is over.
    @ObservationIgnored private var editing: [String: Int] = [:]

    init(repository: SessionRepository, joining: @escaping FilmJoining) { pipeline = AnalysisPipeline(repository: repository, joining: joining) }

    /// How long the running step still takes; `nil` while that cannot be said.
    func timeLeft(_ id: String) -> String? { current == id ? pace.text : nil }

    func progress(received: Int, total: Int?, for id: String) {
        guard current != id else { return }
        states[id] = .waitingForWatch(received: received, total: total)
    }

    /// Sessions changed in a way no analysis has anything to do with, as on the web.
    func noteChange() { revision += 1 }

    /// Reads where a session stands and continues it when nothing is asked of the player.
    func refresh(_ id: String) async {
        guard editing[id] == nil else { return }
        guard current != id else {
            changed.insert(id)
            return
        }
        do {
            let state = try await pipeline.state(id)
            guard current != id else { return }
            states[id] = state == .queued && stopped.contains(id) ? .paused : state
            if state == .queued { enqueue(id) }
        } catch {
            Log.fail(.analysis, "read where a session stands", error)
            states[id] = .failed("Không đọc được dữ liệu của buổi này. " + ErrorText.advice(error))
        }
    }

    /// The player's own request to start or go on.
    func start(_ id: String) {
        stopped.remove(id)
        states[id] = .queued
        enqueue(id)
    }

    func stop(_ id: String) {
        stopped.insert(id)
        queue.removeAll { $0 == id }
        if current == id { task?.cancel() } else { states[id] = .paused }
    }

    /// Changes files the analysis works with. It is stopped first and goes on afterwards, also when the change failed.
    func whilePaused(_ ids: String..., edit: () async throws -> Void) async throws {
        for id in ids { editing[id, default: 0] += 1 }
        for id in ids { await release(id) }
        let result: Result<Void, Error>
        do { result = .success(try await edit()) } catch { result = .failure(error) }
        for id in ids { editing[id] = editing[id].flatMap { $0 > 1 ? $0 - 1 : nil } }
        // A session that was deleted or joined with another has nothing left to look at.
        for id in ids where await pipeline.exists(id) { await refresh(id) }
        try result.get()
    }

    /// Returns once nothing writes to the session any more.
    private func release(_ id: String) async {
        queue.removeAll { $0 == id }
        if current == id {
            stopped.insert(id)
            task?.cancel()
            await task?.value
        }
        stopped.remove(id)
        changed.remove(id)
        states[id] = nil
    }

    /// Held for the camera, not only because the app is out of sight: then nothing else may work the phone either.
    var isMakingRoom: Bool { !holds.isSubset(of: ["background"]) }

    func hold(_ reason: String) {
        holds.insert(reason)
        task?.cancel()
    }

    func unhold(_ reason: String) {
        holds.remove(reason)
        next()
    }

    private func enqueue(_ id: String) {
        guard !stopped.contains(id), editing[id] == nil, current != id, !queue.contains(id) else { return }
        queue.append(id)
        next()
    }

    private func next() {
        guard task == nil, holds.isEmpty, !queue.isEmpty else { return }
        let id = queue.removeFirst()
        current = id
        ScreenAwake.set("analysis", true)
        Log.file.follow(pipeline.repository.folder(id))
        Log.note(.analysis, "started")
        let pipeline = pipeline
        task = Task { [weak self] in
            let result: AnalysisState
            do {
                result = try await pipeline.run(id) { step, fraction in
                    Task { @MainActor in self?.show(id, step, fraction) }
                }
            } catch is CancellationError {
                result = .paused
            } catch {
                if Task.isCancelled {
                    result = .paused
                } else {
                    Log.fail(.analysis, "analyse", error)
                    result = .failed((error as? PlayerLocator.Unreadable)?.message ?? "Phân tích bị dừng. " + ErrorText.advice(error))
                }
            }
            self?.finish(id, result)
        }
    }

    private func show(_ id: String, _ step: AnalysisStep, _ fraction: Double) {
        guard current == id else { return }
        if case .running(let old, _) = states[id], old != step { revision += 1 }
        states[id] = .running(step, fraction)
        pace.note(states[id], at: Date())
    }

    private func finish(_ id: String, _ result: AnalysisState) {
        task = nil
        current = nil
        pace = AnalysisPace()
        ScreenAwake.set("analysis", false)
        Log.note(.analysis, "ended: \(result)")
        states[id] = result
        revision += 1
        if result == .paused, !stopped.contains(id) {
            states[id] = .queued
            queue.insert(id, at: 0)
        }
        if changed.remove(id) != nil { Task { await refresh(id) } }
        next()
    }
}
