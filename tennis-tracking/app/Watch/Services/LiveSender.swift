import Foundation
import TennisCore

/// Sends the newest samples to the iPhone while somebody watches there. Only for the eye: the files bring all of it again.
final class LiveSender: @unchecked Sendable {
    private let sessionID: String
    /// Unix time minus session time.
    private let clockOffset: Double
    private let link: PhoneLink
    private let lock = NSLock()
    private var outlet: LiveOutlet
    private var window: LiveWindow
    private var bpm: Int?

    init(sessionID: String, clockOffset: Double, every: LiveInterval, link: PhoneLink) {
        self.sessionID = sessionID
        self.clockOffset = clockOffset
        self.link = link
        outlet = LiveOutlet(every: every)
        window = LiveWindow(every: every)
    }

    /// The player may choose another one while the Watch records.
    func set(_ every: LiveInterval) {
        lock.withLock {
            outlet.every = every
            window.every = every
        }
    }

    func note(bpm new: Int) { lock.withLock { bpm = new } }

    /// Called five times a second, however rarely packets leave. What still waits when the recording ends is dropped: the files have it.
    func add(_ samples: [MotionSample]) {
        lock.withLock { outlet.add(samples) }
        while link.isReachable, let (ticket, data) = nextPacket() {
            link.sendLive(data) { [weak self] in self?.close(ticket) }
        }
    }

    private func close(_ ticket: Int) { lock.withLock { window.close(ticket) } }

    private func nextPacket() -> (ticket: Int, data: Data)? {
        lock.withLock {
            guard let ticket = window.open(now: ProcessInfo.processInfo.systemUptime) else { return nil }
            guard let samples = outlet.next(),
                  let data = LivePacket.encode(LivePacket(sessionID: sessionID, clockOffset: clockOffset, samples: samples, bpm: bpm)) else {
                window.close(ticket)
                return nil
            }
            return (ticket, data)
        }
    }
}
