import SwiftUI

/// Whether what is shown is happening now.
@MainActor
struct LiveSignalLine: View {
    let signal: LiveSignal

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Image(systemName: symbol).foregroundStyle(ink).accessibilityHidden(true)
            // One line: a second one would push the whole screen down while somebody reads it.
            Text(signal.text).lineLimit(1).minimumScaleFactor(0.7)
        }
        .font(.subheadline.weight(.semibold))
        .monospacedDigit()
        .accessibilityElement(children: .combine)
    }

    private var symbol: String {
        switch signal {
        case .waiting: return "applewatch.radiowaves.left.and.right"
        case .good: return "circle.fill"
        case .recovered: return "checkmark.circle.fill"
        case .lost: return "applewatch.slash"
        }
    }

    private var ink: Color {
        switch signal {
        case .waiting: return Palette.onNightFaint
        case .good: return Palette.recording
        case .recovered: return Palette.nightJade
        case .lost: return Palette.nightAmber
        }
    }
}

/// Whether the strokes reach the web page, and the way to the account when only that is missing.
@MainActor
struct LiveWebLine: View {
    let web: LiveWeb
    let onAccount: () -> Void

    var body: some View {
        if web.leadsToAccount {
            Button(action: onAccount) {
                HStack(spacing: Space.s) {
                    line
                    Image(systemName: "chevron.right").font(.footnote.weight(.bold)).accessibilityHidden(true)
                }
                .frame(minHeight: Touch.small)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            line.frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var line: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Image(systemName: web.symbol).accessibilityHidden(true)
            Text(web.text).fixedSize(horizontal: false, vertical: true)
        }
        .font(.footnote.weight(.semibold))
        .foregroundStyle(web == .failing ? Palette.nightAmber : Palette.onNightFaint)
        .accessibilityElement(children: .combine)
    }
}
