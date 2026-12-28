import Foundation

/// One piece of work that blocks its thread, such as a Vision request, and that can be given up at any moment.
/// Swift shares one thread per core among all tasks. A few of them blocked at once stop every other task of the app, even one that
/// only sleeps, so this work gets a queue of its own.
final class BlockingWork<Value: Sendable>: @unchecked Sendable {
    private let lock = NSLock()
    private var waiting: CheckedContinuation<Value?, Never>?
    private var isOver = false

    /// `nil` after `seconds`, and at once when the task is cancelled. `work` should ask now and then whether it still goes on.
    static func run(on queue: DispatchQueue, for seconds: Double, _ work: @escaping @Sendable (_ goesOn: () -> Bool) -> Value?) async -> Value? {
        let run = BlockingWork()
        return await withTaskCancellationHandler {
            await withCheckedContinuation { continuation in
                guard run.start(continuation) else { return }
                queue.async { if run.goesOn { run.finish(work { run.goesOn }) } }
                DispatchQueue.global().asyncAfter(deadline: .now() + seconds) { run.finish(nil) }
            }
        } onCancel: {
            run.finish(nil)
        }
    }

    private var goesOn: Bool { lock.withLock { !isOver } }

    /// `false` when the task was cancelled before it began.
    private func start(_ continuation: CheckedContinuation<Value?, Never>) -> Bool {
        let begins = lock.withLock {
            if !isOver { waiting = continuation }
            return !isOver
        }
        if !begins { continuation.resume(returning: nil) }
        return begins
    }

    /// Only the first one counts: the work, the clock or the cancellation.
    private func finish(_ value: Value?) {
        let continuation = lock.withLock {
            defer { (isOver, waiting) = (true, nil) }
            return waiting
        }
        continuation?.resume(returning: value)
    }
}
