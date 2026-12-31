import SwiftUI

extension View {
    /// A page that is only read or filled in: our ground, its name in the middle of the bar.
    func plainPage(_ title: String) -> some View {
        // iOS 26 draws the scroll indicator over the bar.
        screenBackground().scrollIndicators(.hidden).navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }
}

/// The way out of a sheet.
enum SheetExit: String {
    case close = "Đóng", done = "Xong"
    /// Nothing is kept.
    case cancel = "Huỷ"
}

/// The other button in the bar of a sheet.
struct SheetAction {
    let title: String
    var isEnabled = true
    let run: () -> Void
}

/// A sheet: a title, one way out, maybe one more button, and what scrolls between them.
@MainActor
struct SheetPage<Content: View, Below: View>: View {
    private let title: String
    private let exit: SheetExit
    private let other: SheetAction?
    private let detents: Set<PresentationDetent>
    private let content: Content
    private let below: Below
    @Environment(\.dismiss) private var dismiss

    /// `below`: stays at the lower edge while the rest scrolls.
    init(_ title: String, exit: SheetExit, other: SheetAction? = nil, detents: Set<PresentationDetent> = [.medium, .large],
         @ViewBuilder content: () -> Content, @ViewBuilder below: () -> Below) {
        self.title = title
        self.exit = exit
        self.other = other
        self.detents = detents
        self.content = content()
        self.below = below()
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.l) { content }
                    .foregroundStyle(Palette.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(Space.l)
            }
            .scrollDismissesKeyboard(.interactively)
            .plainPage(title)
            .safeAreaInset(edge: .bottom, spacing: 0) { below }
            .toolbar {
                ToolbarItem(placement: exit == .cancel ? .cancellationAction : .confirmationAction) { Button(exit.rawValue) { dismiss() } }
                if let other {
                    ToolbarItem(placement: exit == .cancel ? .confirmationAction : .cancellationAction) { Button(other.title, action: other.run).disabled(!other.isEnabled) }
                }
            }
        }
        .presentationDetents(detents)
    }
}

extension SheetPage where Below == EmptyView {
    init(_ title: String, exit: SheetExit, other: SheetAction? = nil, detents: Set<PresentationDetent> = [.medium, .large], @ViewBuilder content: () -> Content) {
        self.init(title, exit: exit, other: other, detents: detents, content: content, below: { EmptyView() })
    }
}
