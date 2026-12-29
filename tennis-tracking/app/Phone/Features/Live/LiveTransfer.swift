import SwiftUI
import TennisCore

/// After Stop: how far the last files are, what was hit while somebody watched, and the way to the session.
@MainActor
struct LiveTransfer: View {
    let state: LiveState
    let onOpen: () -> Void
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        let isWide = height == .compact
        let layout = isWide ? AnyLayout(HStackLayout(spacing: Space.xl)) : AnyLayout(VStackLayout(spacing: Space.l))
        layout {
            PanelScroll {
                VStack(alignment: .leading, spacing: Space.xl) {
                    if let transfer = state.transfer { LiveWords(title: transfer.title) { Text(transfer.detail) } }
                    ShareBar(share: state.share ?? 0, color: Palette.nightJade)
                    if state.strokes > 0 { LiveTally(state: state) }
                }
                .padding(.top, isWide ? 0 : Space.l)
            }
            Group { if state.stage == .finished { Button("Mở buổi", action: onOpen).buttonStyle(.field) } else { LiveWait() } }
                .frame(maxWidth: isWide ? 260 : .infinity)
        }
    }
}

/// The strokes of the live view by kind.
@MainActor
private struct LiveTally: View {
    let state: LiveState

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            Text("\(state.strokes) cú").font(.title2.bold().monospacedDigit()).accessibilityAddTraits(.isHeader)
            SplitBar(parts: state.kinds.map { .init(id: $0.kind.rawValue, count: $0.count, swatch: Swatch($0.kind.color)) })
            ForEach(state.kinds, id: \.kind) { row in
                HStack(spacing: Space.m) {
                    KindMark(row.kind, side: 14)
                    Text(row.kind.title)
                    Spacer(minLength: Space.s)
                    Text("\(row.count)").monospacedDigit()
                }
                .font(.headline)
                .accessibilityElement(children: .combine)
            }
            Text(state.joinedLate ? "Chỉ đếm từ lúc mở màn này. Mở buổi để xem đủ." : "Đếm trong lúc xem. Số trong buổi có thể khác đôi chút.")
                .font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint)
        }
    }
}
