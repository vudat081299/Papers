import Foundation
import Observation

/// Why a piece of work with a film ended without one.
struct FilmProblem: Equatable, Sendable {
    let text: String
    /// `false`: the same would happen again.
    var canRetry = true
}

/// One long piece of work with a film: how far it is, and what came out. It ends when its screen is closed.
@MainActor
@Observable
final class LongWork<Output: Sendable> {
    enum Phase {
        case idle
        case running(Double)
        case done(Output)
        case failed(FilmProblem)
    }

    typealias Progress = @Sendable (Double) -> Void

    private(set) var phase = Phase.idle
    @ObservationIgnored private var task: Task<Void, Never>?

    var isRunning: Bool { if case .running = phase { return true } else { return false } }
    var output: Output? { if case .done(let output) = phase { return output } else { return nil } }

    func start(problem: @escaping (Error) -> FilmProblem, _ work: @escaping @Sendable (@escaping Progress) async throws -> Output) {
        guard task == nil else { return }
        phase = .running(0)
        ScreenAwake.set("film", true)
        task = Task {
            let result: Phase
            do {
                result = .done(try await work { share in Task { @MainActor in self.show(share) } })
            } catch is CancellationError {
                result = .idle
            } catch {
                Log.fail(.writer, "work on a film", error)
                result = .failed(problem(error))
            }
            task = nil
            ScreenAwake.set("film", false)
            phase = result
        }
    }

    func cancel() { task?.cancel() }

    /// Returns once it is over: some steps cannot be stopped any more.
    func end() async {
        cancel()
        await task?.value
    }

    private func show(_ share: Double) {
        // Reports may arrive out of order, and after the end.
        guard case .running(let old) = phase, share >= old else { return }
        phase = .running(min(1, share))
    }
}
