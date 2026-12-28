@preconcurrency import AVFoundation
import Observation

/// Plays time ranges of the original video. Times are movie seconds.
@MainActor
@Observable
final class ClipPlayer {
    let player: AVPlayer
    private(set) var time = 0.0
    private(set) var isPlaying = false
    private(set) var failed = false
    var speed: Float = 1 { didSet { if isPlaying { player.rate = speed } } }

    @ObservationIgnored private var ranges: [ClosedRange<Double>] = []
    @ObservationIgnored private var index = 0
    @ObservationIgnored private var loops = true
    @ObservationIgnored private var observer: Any?
    @ObservationIgnored private var statusWatch: NSKeyValueObservation?
    /// Only the newest target matters while a finger is dragging.
    @ObservationIgnored private var isSeeking = false
    @ObservationIgnored private var wanted: Double?

    init(url: URL) {
        let item = AVPlayerItem(url: url)
        player = AVPlayer(playerItem: item)
        player.actionAtItemEnd = .pause
        observer = player.addPeriodicTimeObserver(forInterval: CMTime(value: 1, timescale: 30), queue: .main) { [weak self] time in
            MainActor.assumeIsolated { self?.tick(time.seconds) }
        }
        statusWatch = item.observe(\.status) { [weak self] item, _ in
            let failed = item.status == .failed
            Task { @MainActor in self?.failed = failed }
        }
    }

    /// The observer must go before the player does.
    func close() {
        player.pause()
        isPlaying = false
        if let observer { player.removeTimeObserver(observer) }
        observer = nil
        statusWatch = nil
    }

    func show(_ ranges: [ClosedRange<Double>], loops: Bool = true, autoplay: Bool = true) {
        self.ranges = ranges
        self.loops = loops
        index = 0
        guard let first = ranges.first else { return pause() }
        seek(to: first.lowerBound)
        if autoplay { play() }
    }

    func play() {
        if let last = ranges.last, time >= last.upperBound - 0.05 { index = 0; seek(to: ranges[0].lowerBound) }
        isPlaying = true
        player.rate = speed
    }

    func pause() {
        isPlaying = false
        player.pause()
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
        guard let target = wanted else { return }
        wanted = nil
        isSeeking = true
        player.seek(to: CMTime(seconds: target, preferredTimescale: 90_000), toleranceBefore: .zero, toleranceAfter: .zero) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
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
