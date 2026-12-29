import Foundation
import Network

/// Says when the phone is on a network again.
@MainActor
final class NetworkWatch {
    private let monitor = NWPathMonitor()
    private var isOnline = true

    func start(_ onReturn: @escaping @MainActor () -> Void) {
        monitor.pathUpdateHandler = { path in
            let isOnline = path.status == .satisfied
            Task { @MainActor [weak self] in
                guard let self else { return }
                if isOnline, !self.isOnline { onReturn() }
                self.isOnline = isOnline
            }
        }
        monitor.start(queue: .main)
    }
}
