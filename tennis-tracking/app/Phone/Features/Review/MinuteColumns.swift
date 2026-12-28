import Foundation

/// Results in stretches of five minutes, longer ones for a session that would not fit.
struct MinuteColumns: Equatable, Sendable {
    struct Column: Equatable, Sendable {
        var made = 0
        var missed = 0
        /// Without a result, or with one that nobody could see.
        var unclear = 0
    }

    private static let shortest = 5
    private static let most = 16

    let columns: [Column]
    let minutesPerColumn: Int

    /// `nil` when the session is a single stretch, or has no strokes: there is nothing to compare.
    init?(_ items: [StrokeItem], minutes: Double) {
        guard !items.isEmpty else { return nil }
        let length = max(minutes, items.map(\.minute).max() ?? 0)
        var step = Self.shortest
        while length > Double(step * Self.most) { step += Self.shortest }
        let count = Int((length / Double(step)).rounded(.up))
        guard count > 1 else { return nil }
        var columns = [Column](repeating: Column(), count: count)
        for item in items {
            let index = min(count - 1, max(0, Int(item.minute / Double(step))))
            switch item.outcome {
            case .in: columns[index].made += 1
            case .net, .out: columns[index].missed += 1
            case .unsure, nil: columns[index].unclear += 1
            }
        }
        self.columns = columns
        minutesPerColumn = step
    }

    /// The columns end here, not the session.
    var lastMinute: Int { columns.count * minutesPerColumn }
    /// Of a column above the line, and below it.
    var tallest: (above: Int, below: Int) { (columns.map { $0.made + $0.unclear }.max() ?? 0, columns.map(\.missed).max() ?? 0) }
    var hasUnclear: Bool { columns.contains { $0.unclear > 0 } }
}
