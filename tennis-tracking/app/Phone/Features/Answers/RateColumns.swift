import SwiftUI

/// Two shares of missed strokes as columns: their heights are the shares, the higher one is red. Each opens its missed strokes.
@MainActor
struct RateColumns: View {
    struct Column: Identifiable {
        let title: String
        let rate: MissAnswer.Rate
        /// Where its missed strokes can be watched; `nil` when no film is left.
        let route: AnswersRoute?
        var id: String { title }
    }

    let columns: [Column]
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .largeTitle) private var wordsHeight: CGFloat = 122
    private static let height: CGFloat = 236

    private var highest: Double { max(0.01, columns.map(\.rate.missed).max() ?? 0) }

    var body: some View {
        if typeSize.isAccessibilitySize {
            VStack(spacing: Space.s) { ForEach(columns) { column in link(column) { row(column) } } }
        } else {
            HStack(alignment: .bottom, spacing: 9) { ForEach(columns) { column in link(column) { standing(column) } } }
        }
    }

    @ViewBuilder private func link<Label: View>(_ column: Column, @ViewBuilder label: () -> Label) -> some View {
        let spoken = "\(column.title): hỏng \(Format.percent(column.rate.missed)), trên \(column.rate.strokes) cú"
        if let route = column.route {
            NavigationLink(value: route, label: label).buttonStyle(.plain)
                .accessibilityElement(children: .ignore).accessibilityLabel(spoken).accessibilityHint("Mở các cú hỏng").accessibilityAddTraits(.isButton)
        } else {
            label().accessibilityElement(children: .ignore).accessibilityLabel(spoken)
        }
    }

    /// The words stand above a column that is too low for them, so that its height stays true.
    private func standing(_ column: Column) -> some View {
        let height = max(Radius.bar, Self.height * CGFloat(column.rate.missed / highest))
        let isInside = height >= wordsHeight
        return VStack(spacing: Space.s) {
            if !isInside { words(column, ink: Palette.onNight).frame(height: wordsHeight) }
            RoundedRectangle(cornerRadius: min(Radius.card, height / 2), style: .continuous).fill(fill(column)).frame(height: height)
                .overlay { if isInside { words(column, ink: ink(column)).padding(Space.l) } }
        }
        .contentShape(Rectangle())
    }

    private func words(_ column: Column, ink: Color) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top) {
                BigShare(share: column.rate.missed)
                Spacer(minLength: 0)
                chevron(column)
            }
            Spacer(minLength: Space.xs)
            names(column)
        }
        .foregroundStyle(ink)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func row(_ column: Column) -> some View {
        VStack(alignment: .leading, spacing: Space.s) {
            HStack(alignment: .top) {
                BigShare(share: column.rate.missed)
                Spacer(minLength: 0)
                chevron(column)
            }
            names(column)
            GeometryReader { proxy in
                Capsule().fill(isHighest(column) ? Palette.nightCoral : Palette.onNight).frame(width: proxy.size.width * CGFloat(column.rate.missed / highest))
            }
            .frame(height: 12)
        }
        .foregroundStyle(Palette.onNight)
        .padding(Space.l)
        .background(Palette.nightGlass, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .contentShape(Rectangle())
    }

    private func names(_ column: Column) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(column.title).font(.headline)
            Text("hỏng, trên \(Format.count(column.rate.strokes)) cú").font(.footnote.weight(.medium)).opacity(0.85)
        }
    }

    @ViewBuilder private func chevron(_ column: Column) -> some View {
        if column.route != nil { Image(systemName: "chevron.right").font(.headline.weight(.bold)) }
    }

    private func isHighest(_ column: Column) -> Bool { column.rate.missed == highest }
    private func fill(_ column: Column) -> Color { isHighest(column) ? Palette.nightCoral : Palette.nightGlass }
    private func ink(_ column: Column) -> Color { isHighest(column) ? Palette.onNightCoral : Palette.onNight }
}

@MainActor
private struct BigShare: View {
    let share: Double
    @ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 50

    var body: some View {
        (Text(Format.number(share * 100)).font(.system(size: size, weight: .bold)).tracking(-2) + Text("%").font(.title.bold()))
            .monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
    }
}
