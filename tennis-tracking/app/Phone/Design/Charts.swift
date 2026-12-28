import SwiftUI

/// Sessions in their order, the last one large, on the band of what is usual for the player. No axis: the two ends of the band are written beside it.
@MainActor
struct BandChart: View {
    let values: [Double]
    let band: ClosedRange<Double>?
    /// The names of the ends of the band. `nil` in a small picture beside an answer.
    var label: ((Double) -> String)?
    var height: CGFloat = 82

    private var range: ClosedRange<Double> {
        let all = values + (band.map { [$0.lowerBound, $0.upperBound] } ?? [])
        let (low, high) = (all.min() ?? 0, all.max() ?? 1)
        let room = max((high - low) * 0.12, 0.001)
        return (low - room)...(high + room)
    }

    var body: some View {
        HStack(spacing: Space.s) {
            Canvas { context, size in draw(&context, size) }
            if let label, let band {
                GeometryReader { proxy in
                    let height = proxy.size.height
                    ZStack(alignment: .topTrailing) {
                        text(label(band.upperBound), at: place(band.upperBound, height), height)
                        text(label(band.lowerBound), at: place(band.lowerBound, height), height)
                    }
                    .frame(maxWidth: .infinity, alignment: .trailing)
                }
                .frame(width: 44)
            }
        }
        .frame(height: height)
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityHidden(true)
    }

    private func text(_ text: String, at y: CGFloat, _ height: CGFloat) -> some View {
        Text(text).font(.caption.weight(.medium)).monospacedDigit().foregroundStyle(Palette.faint).lineLimit(1).fixedSize()
            .frame(height: 16).offset(y: min(height - 16, max(0, y - 8)))
    }

    private func place(_ value: Double, _ height: CGFloat) -> CGFloat {
        height * CGFloat((range.upperBound - value) / (range.upperBound - range.lowerBound))
    }

    private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
        let last: CGFloat = label == nil ? 5 : 7
        if let band {
            let top = place(band.upperBound, size.height)
            let box = CGRect(x: 0, y: top, width: size.width, height: place(band.lowerBound, size.height) - top)
            context.fill(Path(roundedRect: box, cornerRadius: 8, style: .continuous), with: .color(Palette.jade.opacity(0.16)))
        }
        let step = values.count > 1 ? (size.width - last * 3) / CGFloat(values.count - 1) : 0
        let points = values.enumerated().map { index, value in
            CGPoint(x: values.count > 1 ? last * 1.2 + CGFloat(index) * step : size.width / 2, y: place(value, size.height))
        }
        context.stroke(Path { $0.addLines(points) }, with: .color(Palette.jade.opacity(0.5)), style: StrokeStyle(lineWidth: 2, lineJoin: .round))
        for (index, point) in points.enumerated() {
            let isLast = index == points.count - 1
            let radius = isLast ? last : last / 2
            let dot = Path(ellipseIn: CGRect(x: point.x - radius, y: point.y - radius, width: radius * 2, height: radius * 2))
            context.fill(dot, with: .color(Palette.jade))
            if isLast { context.stroke(dot, with: .color(Palette.background), lineWidth: 2.5) }
        }
    }
}

/// How often each value comes up, and which part of it is the middle half. The columns of the middle half are whole: its two ends are where columns begin.
struct Histogram: Equatable {
    let counts: [Int]
    /// Of `counts`.
    let middle: Range<Int>
    let quartiles: ClosedRange<Double>

    /// `nil` when the middle half has no width.
    init?(_ values: [Double], quartiles: ClosedRange<Double>, columns: Int = 14, inMiddle: Int = 3) {
        let width = (quartiles.upperBound - quartiles.lowerBound) / Double(inMiddle)
        guard width > 0, !values.isEmpty else { return nil }
        let first = (columns - inMiddle) / 2
        let start = quartiles.lowerBound - Double(first) * width
        var counts = [Int](repeating: 0, count: columns)
        // The ends hold everything beyond them.
        for value in values where value.isFinite { counts[min(columns - 1, max(0, Int(((value - start) / width).rounded(.down))))] += 1 }
        self.counts = counts
        self.quartiles = quartiles
        middle = first..<(first + inMiddle)
    }
}

@MainActor
struct HistogramChart: View {
    let histogram: Histogram
    /// Names the two ends of the middle half. `nil` in a small picture beside an answer.
    var label: ((Double) -> String)?
    var height: CGFloat = 84

    var body: some View {
        VStack(spacing: Space.xs) {
            Canvas { context, size in
                let most = CGFloat(max(1, histogram.counts.max() ?? 1))
                let step = size.width / CGFloat(histogram.counts.count)
                for (index, count) in histogram.counts.enumerated() where count > 0 {
                    let tall = max(2, size.height * CGFloat(count) / most)
                    let box = CGRect(x: CGFloat(index) * step + 1.2, y: size.height - tall, width: step - 2.4, height: tall)
                    context.fill(Path(roundedRect: box, cornerRadius: 2), with: .color(histogram.middle.contains(index) ? Palette.jade : Palette.muted))
                }
            }
            .frame(height: height)
            if let label { ends(label) }
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityHidden(true)
    }

    private func ends(_ label: @escaping (Double) -> String) -> some View {
        GeometryReader { proxy in
            let step = proxy.size.width / CGFloat(histogram.counts.count)
            ForEach([(histogram.middle.lowerBound, histogram.quartiles.lowerBound), (histogram.middle.upperBound, histogram.quartiles.upperBound)], id: \.0) { column, value in
                Text(label(value)).font(.caption.weight(.medium)).monospacedDigit().foregroundStyle(Palette.faint).fixedSize()
                    .position(x: CGFloat(column) * step, y: 8)
            }
        }
        .frame(height: 16)
    }
}

/// Square metres of the near half, darker where more strokes were hit. The thick line is the baseline.
@MainActor
struct SquaresChart: View {
    struct Square: Equatable {
        /// Whole metres in front of the baseline, negative behind it, and from the left doubles line.
        let ahead: Int
        let across: Int
        let count: Int
    }
    let squares: [Square]

    /// All that holds a stroke, and never less than the ground around the baseline.
    private var rows: Range<Int> { min(-2, squares.map(\.ahead).min() ?? -2)..<max(3, (squares.map(\.ahead).max() ?? 0) + 1) }
    private var columns: Range<Int> { min(0, squares.map(\.across).min() ?? 0)..<max(11, (squares.map(\.across).max() ?? 0) + 1) }

    var body: some View {
        let (rows, columns) = (rows, columns)
        Canvas { context, size in
            let side = size.width / CGFloat(columns.count)
            let most = Double(max(1, squares.map(\.count).max() ?? 1))
            let counts = Dictionary(squares.map { ([$0.ahead, $0.across], $0.count) }, uniquingKeysWith: +)
            for row in rows {
                for column in columns {
                    let count = counts[[row, column]] ?? 0
                    let box = CGRect(x: CGFloat(column - columns.lowerBound) * side + 0.7, y: CGFloat(rows.upperBound - 1 - row) * side + 0.7, width: side - 1.4, height: side - 1.4)
                    context.fill(Path(roundedRect: box, cornerRadius: min(3, side * 0.2)), with: .color(count == 0 ? Palette.sunken : Palette.density(Double(count) / most)))
                }
            }
            let baseline = CGFloat(rows.upperBound) * side
            context.fill(Path(CGRect(x: 0, y: baseline - 1, width: size.width, height: 2)), with: .color(Palette.ink))
        }
        .aspectRatio(CGFloat(columns.count) / CGFloat(rows.count), contentMode: .fit)
        .accessibilityHidden(true)
    }
}
