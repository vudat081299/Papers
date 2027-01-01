import Foundation
import Observation
import TennisCore

/// Matching the clocks by hand, step by step: a stroke, its picture on the video, a second one to check, then saving.
@MainActor
@Observable
final class ClockMatch {
    let review: ReviewModel
    /// The stroke being looked for on the video.
    var chosen: StrokeItem?
    private(set) var first: ManualClock.Pick?
    /// Set once the second stroke is confirmed too.
    private(set) var checked: SyncRecord?
    private(set) var isSaving = false
    var showsAll = false

    init(review: ReviewModel) { self.review = review }

    var candidates: [StrokeItem] {
        let far = review.items.filter { item in first.map { abs(item.tWatch - $0.tWatch) >= ManualClock.minimumSpan } ?? true }
        guard !showsAll else { return far }
        let ids = Set(ManualClock.suggestions(far.map { ($0.id, $0.tWatch, $0.peakDPS ?? 0) }))
        return far.filter { ids.contains($0.id) }
    }

    /// The pauses around a stroke are what the player can recognise on the video.
    func hint(_ item: StrokeItem) -> String {
        let items = review.items
        guard let index = items.firstIndex(where: { $0.id == item.id }) else { return "" }
        let before = index == 0 ? "Cú đầu tiên" : "Sau cú trước \(Format.number(item.tWatch - items[index - 1].tWatch, digits: 1)) giây"
        let after = index + 1 == items.count ? "cú cuối cùng" : "trước cú sau \(Format.number(items[index + 1].tWatch - item.tWatch, digits: 1)) giây"
        return "\(before), \(after)."
    }

    /// Where on the video to begin looking, in movie seconds.
    func guess(_ item: StrokeItem) -> Double {
        // Without any match yet, both devices most likely started together.
        let known = first.map { ManualClock.record($0).toVideo(item.tWatch) - review.videoStart } ?? review.videoTime(of: item)
        return min(review.duration, max(0, known ?? item.minute * 60))
    }

    /// The chosen stroke is the one seen at `time`, in movie seconds.
    func confirm(at time: Double) {
        guard let item = chosen else { return }
        let host = review.videoStart + time
        let pick = ManualClock.Pick(tWatch: item.tWatch, tVideo: FrameSchedule.nearest(host, in: review.bundle?.frames ?? []) ?? host)
        if let first { checked = ManualClock.record(first, check: pick) } else { first = pick }
        chosen = nil
    }

    func retrySecond() { checked = nil }

    func startOver() {
        checked = nil
        first = nil
    }

    /// With the checked match, or with the first stroke alone. Returns whether it is saved.
    func save() async -> Bool {
        guard !isSaving, let record = checked ?? first.map({ ManualClock.record($0) }) else { return false }
        isSaving = true
        defer { isSaving = false }
        return await review.setClock(record)
    }
}
