import Foundation
import Observation
import TennisCore
import WatchKit

/// Asks for the three claps right after Start and shows which of them the Watch felt. It ends by itself after a while.
@MainActor
@Observable
final class ClapPrompt {
    /// Claps felt so far, `nil` while nobody is asked to clap.
    private(set) var felt: Int?
    @ObservationIgnored private let recorder: Recorder
    @ObservationIgnored private var timeout: Task<Void, Never>?

    init(recorder: Recorder) { self.recorder = recorder }

    func begin() {
        felt = 0
        recorder.listenForClaps { [weak self] rhythm in
            Task { @MainActor in self?.take(rhythm) }
        }
        timeout = Task { [weak self] in
            try? await Task.sleep(for: .seconds(RecorderLimits.clapSeconds))
            if !Task.isCancelled { self?.end() }
        }
    }

    func end() {
        guard felt != nil else { return }
        felt = nil
        timeout?.cancel()
        recorder.stopListening()
    }

    private func take(_ rhythm: ClapListener.Rhythm) {
        guard felt != nil else { return }
        felt = rhythm.claps
        guard rhythm.isComplete else { return }
        WKInterfaceDevice.current().play(.success)
        end()
    }
}

#if targetEnvironment(simulator)
extension ClapPrompt {
    func pose(felt: Int) { self.felt = felt }
}
#endif
