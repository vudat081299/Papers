import SwiftUI

/// A row of a card that uncovers one button when it is pushed to the left, as in the lists of the system. A tap on an open row closes it.
/// The push never carries the action out by itself.
@MainActor
struct SwipeRow<ID: Hashable, Label: View>: View {
    let id: ID
    /// The one open row of its card.
    @Binding var opened: ID?
    /// In the menu, and for VoiceOver.
    let title: String
    /// On the button itself.
    let short: String
    let symbol: String
    let action: () -> Void
    let onTap: () -> Void
    @ViewBuilder let label: Label

    private enum Part { case row, button }
    private static var width: CGFloat { 88 }
    private var isOpen: Bool { opened == id }

    var body: some View {
        ScrollViewReader { reader in
            // The scrolling of the system tells a push to the side from one up or down, which moves the page.
            ScrollView(.horizontal) {
                HStack(spacing: 0) {
                    Button { if isOpen { opened = nil } else { onTap() } } label: { label }
                        .buttonStyle(.row)
                        .contextMenu { Button(title, systemImage: symbol, role: .destructive, action: action) }
                        .accessibilityAction(named: title, action)
                        .containerRelativeFrame(.horizontal)
                        .background { place }
                        .id(Part.row)
                    uncovered.id(Part.button)
                }
            }
            .coordinateSpace(name: id)
            .scrollIndicators(.hidden)
            .scrollTargetBehavior(SwipeStops(width: Self.width))
            // Not in `onAppear`: nothing is laid out yet, and it would not move.
            .task { if isOpen { reader.scrollTo(Part.button, anchor: .trailing) } }
            .onChange(of: isOpen) { if !isOpen { withAnimation { reader.scrollTo(Part.row, anchor: .leading) } } }
        }
    }

    private var uncovered: some View {
        Button {
            opened = nil
            action()
        } label: {
            VStack(spacing: Space.xs) {
                Image(systemName: symbol)
                Text(short).font(.footnote.weight(.medium))
            }
            .foregroundStyle(.white)
            .frame(width: Self.width)
            .frame(maxHeight: .infinity)
            .background(Palette.stop)
        }
        .buttonStyle(.plain)
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        // VoiceOver has it as an action of the row.
        .accessibilityHidden(true)
    }

    /// Notices that the row was pushed open, or back.
    private var place: some View {
        GeometryReader { geometry in
            let isPushed = geometry.frame(in: .named(id)).minX < -Self.width / 2
            Color.clear.onChange(of: isPushed) { if isPushed { opened = id } else if isOpen { opened = nil } }
        }
    }
}

/// Comes to rest closed or open, never between.
private struct SwipeStops: ScrollTargetBehavior {
    let width: CGFloat

    func updateTarget(_ target: inout ScrollTarget, context: TargetContext) {
        target.rect.origin.x = target.rect.minX > width / 2 ? width : 0
    }
}
