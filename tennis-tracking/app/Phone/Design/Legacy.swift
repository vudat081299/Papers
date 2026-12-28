import SwiftUI
import TennisCore

// Old names for screens not redrawn yet. Delete this file with the last of them.
enum Theme {
    static let minTouch = Touch.small

    static func color(_ kind: StrokeKind) -> Color { kind.color }
    static func color(_ outcome: ShotOutcome) -> Color { outcome.ink }
}

typealias KindBadge = KindMark

extension KindMark {
    init(kind: StrokeKind) { self.init(kind, side: 16) }
}

extension Notice {
    init(level: Severity, text: String) { self.init(level, text: text) }
}

extension ButtonStyle where Self == PrimaryButtonStyle {
    static func primary(_ tint: Color) -> PrimaryButtonStyle { tint == .red ? .stop : .primary }
}

/// Icon close to its text. In a list the standard style leaves room for a column of icons.
struct TightLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: Space.xs) {
            configuration.icon
            configuration.title
        }
    }
}

extension LabelStyle where Self == TightLabelStyle {
    static var tight: TightLabelStyle { TightLabelStyle() }
}
