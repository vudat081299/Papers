import Foundation

/// Many strokes in one go. Overlapping clips are shown once, with every stroke in them named.
struct Reel: Sendable {
    let ranges: [ClipRange]
    /// Only the filmed ones, in the order they are played.
    let items: [StrokeItem]
    /// Movie seconds of each stroke.
    private let times: [String: Double]

    @MainActor
    init(_ items: [StrokeItem], of model: ReviewModel) {
        ranges = model.reel(items)
        let filmed = Set(ranges.flatMap(\.eventIDs))
        self.items = items.filter { filmed.contains($0.id) }.sorted { $0.tWatch < $1.tWatch }
        times = Dictionary(self.items.compactMap { item in model.videoTime(of: item).map { (item.id, $0) } }, uniquingKeysWith: { first, _ in first })
    }

    /// The stroke of one range that is nearest to this moment of the video.
    func stroke(at time: Double, in range: Int) -> StrokeItem? {
        guard ranges.indices.contains(range) else { return nil }
        let ids = ranges[range].eventIDs
        func distance(_ item: StrokeItem) -> Double { abs((times[item.id] ?? .infinity) - time) }
        return items.filter { ids.contains($0.id) }.min { distance($0) < distance($1) }
    }

    func range(of item: StrokeItem) -> Int? { ranges.firstIndex { $0.eventIDs.contains(item.id) } }
}
