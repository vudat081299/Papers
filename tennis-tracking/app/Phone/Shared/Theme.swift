import SwiftUI
import TennisCore

enum Theme {
    static let spacing: CGFloat = 16
    static let corner: CGFloat = 16
    static let minTouch: CGFloat = 44

    static func color(_ kind: StrokeKind) -> Color {
        switch kind {
        case .forehand: return .blue
        case .backhand: return .orange
        case .forehandVolley: return .teal
        case .backhandVolley: return .pink
        case .overhead: return .purple
        case .none, .unknown: return .secondary
        }
    }

    static func color(_ outcome: ShotOutcome) -> Color {
        switch outcome {
        case .in: return .green
        case .net: return .red
        case .out: return .orange
        case .unsure: return .secondary
        }
    }
}

@MainActor
struct Card<Content: View>: View {
    var title: String?
    @ViewBuilder var content: Content

    init(_ title: String? = nil, @ViewBuilder content: () -> Content) {
        self.title = title
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let title {
                Text(title)
                    .font(.headline)
                    .accessibilityAddTraits(.isHeader)
            }
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Theme.spacing)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: Theme.corner, style: .continuous))
    }
}

@MainActor
struct KindBadge: View {
    let kind: StrokeKind

    var body: some View {
        Image(systemName: kind.symbol)
            .font(.callout.weight(.semibold))
            .foregroundStyle(Theme.color(kind))
            .frame(width: 36, height: 36)
            .background(Theme.color(kind).opacity(0.15), in: Circle())
            .accessibilityHidden(true)
    }
}

@MainActor
struct Notice: View {
    enum Level { case info, warning, error }
    let level: Level
    let text: String

    private var symbol: String {
        switch level {
        case .info: return "info.circle.fill"
        case .warning: return "exclamationmark.triangle.fill"
        case .error: return "xmark.octagon.fill"
        }
    }

    private var tint: Color {
        switch level {
        case .info: return .accentColor
        case .warning: return .orange
        case .error: return .red
        }
    }

    var body: some View {
        Label {
            Text(text).font(.subheadline)
        } icon: {
            Image(systemName: symbol).foregroundStyle(tint)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(tint.opacity(0.12), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .accessibilityElement(children: .combine)
    }
}

@MainActor
struct PrimaryButtonStyle: ButtonStyle {
    var tint: Color = .accentColor
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 52)
            .padding(.horizontal, 16)
            .background(tint.opacity(isEnabled ? (configuration.isPressed ? 0.75 : 1) : 0.35),
                        in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .contentShape(Rectangle())
    }
}

extension ButtonStyle where Self == PrimaryButtonStyle {
    @MainActor static var primary: PrimaryButtonStyle { PrimaryButtonStyle() }
    @MainActor static func primary(_ tint: Color) -> PrimaryButtonStyle { PrimaryButtonStyle(tint: tint) }
}

extension View {
    /// Shows a one-button alert while `message` holds text.
    func errorAlert(_ title: String, message: Binding<String?>) -> some View {
        alert(title, isPresented: Binding(get: { message.wrappedValue != nil }, set: { if !$0 { message.wrappedValue = nil } })) {
            Button("Đóng", role: .cancel) {}
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }
}

/// Icon close to its text. In a list the standard style leaves room for a column of icons.
@MainActor
struct TightLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 4) {
            configuration.icon
            configuration.title
        }
    }
}

extension LabelStyle where Self == TightLabelStyle {
    @MainActor static var tight: TightLabelStyle { TightLabelStyle() }
}
