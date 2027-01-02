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
    /// Which of the ranges is on screen.
    private(set) var index = 0
    /// How often ranges that do not repeat were played to their end.
    private(set) var finishes = 0
    /// A quarter of the real speed.
    var isSlow = false { didSet { if isPlaying { player?.rate = rate } } }
    /// Twice the real speed, while a finger rests on the picture.
    private(set) var isFast = false
    /// It has played to the end and was not touched since.
    var isAtEnd: Bool { !isPlaying && ranges.last.map { time >= $0.upperBound - 0.05 } == true }
    private var rate: Float { isFast ? 2 : isSlow ? 0.25 : 1 }

    @ObservationIgnored private var ranges: [ClosedRange<Double>] = []
    /// Everything that is stored, for sliding through what is not among the ranges.
    @ObservationIgnored private var film: [ClosedRange<Double>] = []
    @ObservationIgnored private var loops = true
    @ObservationIgnored private var isSliding = false
    /// It played before the finger came.
    @ObservationIgnored private var goesOn = false
    /// Asked to play before the player was there.
    @ObservationIgnored private var playsWhenOpen = false
    @ObservationIgnored private var observer: Any?
    @ObservationIgnored private var statusWatch: NSKeyValueObservation?
    /// Only the newest target matters while a finger is dragging.
    @ObservationIgnored private var isSeeking = false
    @ObservationIgnored private var wanted: Double?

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
        (isFast, isSliding) = (false, false)
    }

    /// Plays one range again and again; `nil` when there is nothing to see.
    func show(_ range: ClosedRange<Double>?) { show(range.map { [$0] } ?? [], loops: true) }

    func show(_ ranges: [ClosedRange<Double>], loops: Bool, film: [ClosedRange<Double>] = []) {
        self.ranges = ranges
        self.film = film
        self.loops = loops
        guard !ranges.isEmpty else { return pause() }
        play(range: 0)
    }

    /// From its first frame.
    func play(range: Int) {
        guard ranges.indices.contains(range) else { return }
        index = range
        seek(to: ranges[range].lowerBound)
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
        isSliding = false
        player.rate = rate
    }

    func pause() {
        playsWhenOpen = false
        isPlaying = false
        player?.pause()
    }

    /// The system stopped the picture: a call, or the app was out of sight.
    func comeBack() { if isPlaying { player?.rate = rate } }

    func toggle() { if isPlaying { pause() } else { play() } }

    /// Stands still at one moment of the range on screen.
    func scrub(to time: Double) {
        pause()
        guard ranges.indices.contains(index) else { return }
        seek(to: min(ranges[index].upperBound, max(ranges[index].lowerBound, time)))
    }

    /// Anywhere between the first and the last range. It stands still under the finger and goes on after `endSlide` if it played before.
    func slide(to time: Double) {
        guard let stop = ClipRoute.stop(at: time, among: ranges, film: film) else { return }
        if !isSliding {
            goesOn = isPlaying
            pause()
            isSliding = true
        }
        index = stop.index
        seek(to: stop.time)
    }

    func endSlide() {
        guard isSliding else { return }
        isSliding = false
        // At the very end there is nothing to go on with, and playing would begin again.
        if goesOn, !isAtEnd { play() }
    }

    func speedUp() {
        guard player != nil, !ranges.isEmpty, !isFast, !isSliding else { return }
        goesOn = isPlaying
        isFast = true
        play()
    }

    /// Back to how it was: playing at its speed, or standing still.
    func endSpeedUp() {
        guard isFast else { return }
        isFast = false
        if !goesOn { pause() } else if isPlaying { player?.rate = rate }
    }

    func step(_ seconds: Double) { scrub(to: time + seconds) }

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
            finishes += 1
        }
    }
}
