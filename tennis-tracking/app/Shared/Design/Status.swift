import SwiftUI

extension Severity {
    var ink: Color {
        switch self {
        case .good: return Palette.good
        case .info: return Palette.good
        case .warning: return Palette.warning
        case .error: return Palette.danger
        }
    }

    var fill: Color {
        switch self {
        case .good, .info: return Palette.jadePale
        case .warning: return Palette.warningFill
        case .error: return Palette.dangerFill
        }
    }
}

/// A few words with a symbol: “Đang ghi”, “Đã nhận đủ”.
@MainActor
struct StatusPill: View {
    let severity: Severity
    let text: String
    var symbol: String?

    var body: some View { CapsuleTag(text: text, symbol: symbol ?? severity.symbol, ink: severity.ink, fill: severity.fill) }
}

/// A word or two with a symbol in a capsule.
@MainActor
struct CapsuleTag: View {
    let text: String
    let symbol: String
    let ink: Color
    let fill: Color

    var body: some View {
        HStack(spacing: Space.xs) {
            Image(systemName: symbol)
            Text(text)
        }
        .font(.footnote.weight(.semibold))
        .foregroundStyle(ink)
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(fill, in: Capsule())
        .accessibilityElement(children: .combine)
    }
}

/// A message the player should act on or know about: one bold line, one plain line.
@MainActor
struct Notice: View {
    let severity: Severity
    var title: String?
    let text: String

    init(_ severity: Severity, title: String? = nil, text: String) {
        self.severity = severity
        self.title = title
        self.text = text
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Image(systemName: severity.symbol).foregroundStyle(severity.ink)
            VStack(alignment: .leading, spacing: 2) {
                if let title { Text(title).font(.subheadline.weight(.semibold)) }
                Text(text).font(.subheadline)
            }
            .foregroundStyle(Palette.ink)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Space.m)
        .background(severity.fill, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        .accessibilityElement(children: .combine)
    }
}
