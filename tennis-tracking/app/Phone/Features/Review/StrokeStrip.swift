import SwiftUI
import TennisCore

/// The strokes before and after the one on screen, out of the same list.
@MainActor
struct StrokeStrip: View {
    let items: [StrokeItem]
    let current: String?
    let videoURL: URL?
    /// Movie seconds of a stroke; `nil` when it was not filmed.
    let time: (StrokeItem) -> Double?
    let onPick: (String) -> Void

    private static let size = CGSize(width: 92, height: 56)
    private let shape = RoundedRectangle(cornerRadius: 10, style: .continuous)

    var body: some View {
        ScrollViewReader { reader in
            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 11) { ForEach(items) { cell($0) } }.padding(.horizontal, Space.page)
            }
            .frame(height: Self.size.height + 12)
            .onAppear { reader.scrollTo(current, anchor: .center) }
            .onChange(of: current) { withAnimation { reader.scrollTo(current, anchor: .center) } }
        }
        // The pictures have one size for every text size.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }

    private func cell(_ item: StrokeItem) -> some View {
        let isOn = item.id == current
        return Button { onPick(item.id) } label: {
            picture(item)
                .overlay(alignment: .bottomTrailing) { if let outcome = item.outcome { result(outcome) } }
                .clipShape(shape)
                .opacity(isOn ? 1 : 0.75)
                .padding(3)
                .overlay { if isOn { RoundedRectangle(cornerRadius: 13, style: .continuous).strokeBorder(Palette.ink, lineWidth: 2.5) } }
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .id(item.id)
        .accessibilityLabel(item.spoken())
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    @ViewBuilder private func picture(_ item: StrokeItem) -> some View {
        if let videoURL, let time = time(item) {
            VideoThumbnail(url: videoURL, second: time).frame(width: Self.size.width, height: Self.size.height)
        } else {
            VStack(spacing: Space.xs) {
                KindMark(item.kind)
                Text(Format.clock(item.minute * 60)).font(.caption.monospacedDigit())
            }
            .foregroundStyle(Palette.ink)
            .frame(width: Self.size.width, height: Self.size.height)
            .background(Palette.tile)
        }
    }

    private func result(_ outcome: ShotOutcome) -> some View {
        Image(systemName: outcome.symbol)
            .font(.system(size: 10, weight: .bold))
            .foregroundStyle(outcome.ink)
            .frame(width: 20, height: 20)
            .background(Palette.background, in: Circle())
            .padding(Space.xs)
    }
}
