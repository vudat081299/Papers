import Foundation
import Observation
import TennisCore

/// Goes through the blocks of one trial while the session is filmed. Times are on the clock of the film.
@MainActor
@Observable
final class TrialBlocks {
    struct Block: Equatable {
        var trial: Trial
        var index: Int
        /// `nil` between blocks.
        var startedAt: Double?
    }

    /// The trial that is played, also once all its blocks are.
    @ObservationIgnored private var trial: Trial?
    /// The block being played, or the next one.
    private(set) var current: Block?
    @ObservationIgnored private var isSaving = false
    @ObservationIgnored private let repository: SessionRepository
    @ObservationIgnored private let save: @MainActor (Trial) async -> Void

    init(repository: SessionRepository, save: @escaping @MainActor (Trial) async -> Void) {
        self.repository = repository
        self.save = save
    }

    /// `nil`: play without a trial.
    func choose(_ trial: Trial?) {
        self.trial = trial
        current = trial.flatMap { trial in trial.nextIndex.map { Block(trial: trial, index: $0) } }
    }

    func choose(_ id: String?, from trials: [Trial]) { choose(trials.first { $0.id == id }) }

    /// What was played for the trial in one session.
    func played(in session: String) -> PlayedTrial? {
        guard let trial else { return nil }
        return PlayedTrial(id: trial.id, name: trial.name, played: trial.runs.filter { $0.sessionID == session }.count,
                           left: trial.order.count - trial.runs.count)
    }

    /// `nil` without a trial.
    var turn: TrialTurn? {
        guard let cue, let block = current else { return nil }
        let done = Set(block.trial.runs.map(\.index))
        let next = block.trial.order.indices.first { $0 != block.index && !done.contains($0) }
        return TrialTurn(cue: cue, next: next.map(block.trial.armTitle))
    }

    /// The block as the Watch shows it.
    var cue: BlockCue? {
        current.map { block in
            BlockCue(id: block.trial.blockID(block.index), number: block.index + 1, total: block.trial.order.count,
                     title: block.trial.armTitle(block.index), way: block.trial.way(block.index),
                     strokes: block.trial.strokesPerBlock, isRunning: block.startedAt != nil)
        }
    }

    func begin(at time: Double) {
        if current?.startedAt == nil { current?.startedAt = time }
    }

    /// Returns `false` when no block was running. After an error the block has to be played again.
    func finish(at time: Double, session: String) async throws -> Bool {
        guard !isSaving, var block = current, let start = block.startedAt else { return false }
        isSaving = true
        defer { isSaving = false }
        let record = BlockRecord(blockID: block.trial.blockID(block.index), trialID: block.trial.id, startT: start, endT: time,
                                 drill: block.trial.name, arm: block.trial.order[block.index],
                                 plannedStrokes: block.trial.strokesPerBlock, plannedBlocks: block.trial.order.count)
        do {
            try await repository.appendBlock(record, session: session)
        } catch {
            current?.startedAt = nil
            throw error
        }
        block.trial.record(index: block.index, sessionID: session)
        trial = block.trial
        await save(block.trial)
        // Stop may have ended the trial meanwhile.
        if current != nil { choose(block.trial) }
        return true
    }

    /// A press on the Watch. It can come late or more than once; a block that is over stays over. `now` and `unix`: the same instant.
    /// Returns the time the block ended, when the press says so.
    func take(_ press: BlockPress, now: Double, unix: Double) -> Double? {
        guard cue?.id == press.blockID else { return nil }
        func here(_ time: Double) -> Double { now - max(0, unix - time) }
        begin(at: here(press.begin))
        return press.end.map(here)
    }
}
