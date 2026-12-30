import SwiftUI

extension CourtSignal {
    /// Of the whole screen, while this is all it says.
    var background: Color { tone == .doubt ? Palette.doubt : Palette.alarm }
}

extension FilmingScene {
    /// Around the display, seen from the court while there is a picture to show.
    var rim: Color? {
        switch self {
        case .filming(.waitForWatch, _): return Palette.nightAmber
        case .filming: return Palette.nightJade
        case .busy, .paused, .alarm, .doubt: return nil
        }
    }
}

/// What is wrong, as large as it fits, what to do about it, and the buttons.
@MainActor
struct AlarmView<Buttons: View>: View {
    let signal: CourtSignal
    /// What still works.
    let remark: String?
    @ViewBuilder let buttons: Buttons
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            ViewThatFits(in: .vertical) {
                if height != .compact { words(72) }
                words(56)
                words(44)
                PanelScroll { words(34) }
            }
            .frame(maxHeight: .infinity, alignment: .top)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Space.l) {
                    remarkText
                    Spacer(minLength: 0)
                    buttons.fixedSize()
                }
                VStack(alignment: .leading, spacing: Space.m) {
                    remarkText.fixedSize(horizontal: false, vertical: true)
                    buttons
                }
            }
        }
        .foregroundStyle(.white)
        .dynamicTypeSize(...(height == .compact ? DynamicTypeSize.accessibility1 : .accessibility5))
    }

    @ViewBuilder private var remarkText: some View {
        if let remark { Text(remark).font(.subheadline.weight(.medium)).monospacedDigit() }
    }

    private func words(_ size: CGFloat) -> some View {
        HStack(alignment: .top, spacing: Space.xl) {
            VStack(alignment: .leading, spacing: Space.l) {
                ForEach(signal.problems) { problem in
                    let isFirst = problem == signal.problems.first
                    VStack(alignment: .leading, spacing: Space.s) {
                        // From several metres away only the first two words count.
                        Text(problem.words.joined(separator: "\n"))
                            .font(.system(size: isFirst ? size : size / 2, weight: .bold)).tracking(isFirst ? -2 : 0)
                            .lineLimit(2).minimumScaleFactor(0.5)
                        Text(problem.text).font(isFirst ? .title2.weight(.medium) : .headline.weight(.medium)).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if height == .compact, let symbol = signal.problems.first?.symbol {
                Image(systemName: symbol).font(.system(size: 120, weight: .light)).accessibilityHidden(true)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
