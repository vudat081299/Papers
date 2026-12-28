import SwiftUI

extension Palette {
    /// Fills the screen when nobody knows whether the Watch still records. White text on it can be read.
    static let doubt = Color(hex: 0x8A4B00)
}

extension CourtSignal {
    var background: Color {
        switch tone {
        case .fine, .waiting: return .black
        case .doubt: return Palette.doubt
        case .alarm: return Palette.alarm
        }
    }

    /// Seen from the court while there is a picture to show.
    var rim: Color? {
        switch tone {
        case .fine: return Palette.good
        case .waiting: return Palette.warning
        case .doubt, .alarm: return nil
        }
    }
}

/// A symbol and a few words, as large as they fit, to be read from the court.
@MainActor
struct SignalView: View {
    let signal: CourtSignal

    var body: some View {
        ViewThatFits(in: .vertical) {
            content(symbol: 120, words: 64)
            content(symbol: 96, words: 56)
            content(symbol: 72, words: 44)
            content(symbol: 48, words: 32)
        }
        .multilineTextAlignment(.center)
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private func content(symbol: CGFloat, words: CGFloat) -> some View {
        if let first = signal.problems.first {
            VStack(spacing: Space.s) {
                Image(systemName: first.symbol).font(.system(size: symbol, weight: .bold)).accessibilityHidden(true)
                Text(first.words).font(.system(size: words, weight: .heavy, design: .rounded)).minimumScaleFactor(0.6).lineLimit(2)
                ForEach(signal.problems.dropFirst()) { Text($0.words).font(.system(size: words / 2, weight: .bold, design: .rounded)) }
            }
        }
    }
}

/// The screen while it is switched off to stay cool: almost nothing, or the alarm.
@MainActor
struct DimmedView: View {
    let state: RecordingState
    let onWake: () -> Void

    var body: some View {
        let signal = state.signal
        VStack(spacing: Space.m) {
            if signal.isLoud {
                SignalView(signal: signal)
            } else {
                Label("Vẫn đang quay", systemImage: "record.circle").font(.title2.bold())
                if let warning = state.warning { Label(warning, systemImage: Severity.warning.symbol).font(.title3.bold()).foregroundStyle(Palette.warning) }
                Text("Đừng bấm nút khoá máy: khoá là ngừng quay.")
            }
            ForEach(signal.problems) { Text($0.text) }
            Text("Chạm để sáng lại").font(.headline)
        }
        .font(.subheadline)
        .multilineTextAlignment(.center)
        .padding(Space.xl)
        .fieldScreen(signal.background)
        .edgeFrame(signal.rim)
        .contentShape(Rectangle())
        .onTapGesture(perform: onWake)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { onWake() }
    }
}
