import SwiftUI

/// How serious a message is; decides its colour and symbol everywhere.
enum Severity {
    case good, info, warning, error

    var symbol: String {
        switch self {
        case .good: return "checkmark.circle.fill"
        case .info: return "info.circle.fill"
        case .warning: return "exclamationmark.triangle.fill"
        case .error: return "xmark.octagon.fill"
        }
    }

    var ink: Color {
        switch self {
        case .good: return Palette.good
        case .info: return Palette.accent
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

    var body: some View {
        HStack(spacing: Space.xs) {
            Image(systemName: symbol ?? severity.symbol)
            Text(text)
        }
        .font(.footnote.weight(.semibold))
        .foregroundStyle(severity.ink)
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(severity.fill, in: Capsule())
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
        .overlay { RoundedRectangle(cornerRadius: Radius.button, style: .continuous).strokeBorder(severity.ink.opacity(0.25), lineWidth: 1) }
        .accessibilityElement(children: .combine)
    }
}
