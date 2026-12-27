import Foundation

/// Launched with `-rehearse` on the simulator, which has neither motion nor a workout to end: made-up samples go through the real recorder.
/// Always off on a real Watch.
enum Rehearsal {
    #if targetEnvironment(simulator)
    static let isOn = ProcessInfo.processInfo.arguments.contains("-rehearse")
    #else
    static let isOn = false
    #endif
}

#if targetEnvironment(simulator)
extension WatchModel {
    /// Ready, Start, two marks, Stop, then the list of what waits for the iPhone. The pauses leave time for pictures.
    func rehearse() async {
        guard Rehearsal.isOn else { return }
        while phase != .ready { try? await Task.sleep(for: .milliseconds(200)) }
        try? await Task.sleep(for: .seconds(15))
        await start()
        try? await Task.sleep(for: .seconds(5))
        mark()
        try? await Task.sleep(for: .seconds(2))
        mark()
        try? await Task.sleep(for: .seconds(63))
        await stop()
        page = .sync
    }
}
#endif
