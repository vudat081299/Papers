@preconcurrency import AVFoundation
import Observation

/// Plays time ranges of the original video. Times are movie seconds.
/// It holds a player only while its screen is visible: see `View.plays`.
@MainActor
@Observable
final class ClipPlayer {
    private(set) var player: AVPlayer?
    private(set) var time = 0.0
    private(set) var isPlaying = false
    private(set) var failed = false
    var speed: Float = 1 { didSet { if isPlaying { player?.rate = speed } } }

    @ObservationIgnored private var ranges: [ClosedRange<Double>] = []
    @ObservationIgnored private var index = 0
    @ObservationIgnored private var loops = true
    /// Asked to play before the player was there.
    @ObservationIgnored private var playsWhenOpen = false
    @ObservationIgnored private var observer: Any?
    @ObservationIgnored private var statusWatch: NSKeyValueObservation?
    /// Only the newest target matters while a finger is dragging.
    @ObservationIgnored private var isSeeking = false
    @ObservationIgnored private var wanted: Double?

    var isOpen: Bool { player != nil }

    /// Goes on where the screen was left.
    func open(_ url: URL) {
        guard player == nil else { return }
        let item = AVPlayerItem(url: url)
        let player = AVPlayer(playerItem: item)
        player.actionAtItemEnd = .pause
        observer = player.addPeriodicTimeObserver(forInterval: CMTime(value: 1, timescale: 30), queue: .main) { [weak self] time in
            MainActor.assumeIsolated { self?.tick(time.seconds) }
        }
        statusWatch = item.observe(\.status) { [weak self] item, _ in
            let failed = item.status == .failed
            Task { @MainActor in self?.failed = failed }
        }
        self.player = player
        failed = false
        seek(to: time)
        if playsWhenOpen { play() }
        playsWhenOpen = false
    }

    func close() {
        pause()
        // The observer must go before the player does.
        if let observer { player?.removeTimeObserver(observer) }
        observer = nil
        statusWatch = nil
        player = nil
        isSeeking = false
    }

    /// Plays one range again and again; `nil` when there is nothing to see.
    func show(_ range: ClosedRange<Double>?) { show(range.map { [$0] } ?? [], loops: true) }

    func show(_ ranges: [ClosedRange<Double>], loops: Bool) {
        self.ranges = ranges
        self.loops = loops
        index = 0
        guard let first = ranges.first else { return pause() }
        seek(to: first.lowerBound)
        play()
    }

    /// The whole video, standing still, to look for one instant.
    func search(_ duration: Double) {
        guard ranges.isEmpty else { return }
        ranges = [0...max(1, duration)]
        loops = false
    }

    func play() {
        guard let player else { return playsWhenOpen = true }
        if let last = ranges.last, time >= last.upperBound - 0.05 { index = 0; seek(to: ranges[0].lowerBound) }
        isPlaying = true
        player.rate = speed
    }

    func pause() {
        playsWhenOpen = false
        isPlaying = false
        player?.pause()
    }

    func toggle() { if isPlaying { pause() } else { play() } }

    func scrub(to time: Double) {
        pause()
        seek(to: time)
    }

    private func seek(to target: Double) {
        time = target
        wanted = target
        guard !isSeeking else { return }
        runSeek()
    }

    private func runSeek() {
        guard let player, let target = wanted else { return }
        wanted = nil
        isSeeking = true
        player.seek(to: CMTime(seconds: target, preferredTimescale: 90_000), toleranceBefore: .zero, toleranceAfter: .zero) { [weak self, weak player] _ in
            Task { @MainActor in
                // An answer of the player before says nothing about this one.
                guard let self, let player, self.player === player else { return }
                self.isSeeking = false
                self.runSeek()
            }
        }
    }

    private func tick(_ now: Double) {
        guard isPlaying, !isSeeking, now.isFinite else { return }
        time = now
        guard ranges.indices.contains(index), now >= ranges[index].upperBound else { return }
        if index + 1 < ranges.count {
            index += 1
            seek(to: ranges[index].lowerBound)
        } else if loops {
            index = 0
            seek(to: ranges[0].lowerBound)
        } else {
            pause()
        }
    }
}
