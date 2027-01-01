import SwiftUI
import TennisCore

/// What a dial says before a word is read: the light behind it, and the colour of its ring where that is not the usual one.
enum DialMood {
    case ready, play, mark, stop, over, doubt, alarm

    init(_ severity: Severity) { self = severity == .error ? .alarm : .doubt }

    fileprivate var glow: Color {
        switch self {
        case .ready: return Palette.glowReady
        case .play: return Palette.glowPlay
        case .mark: return Palette.glowMark
        case .stop: return Palette.glowStop
        case .over: return Palette.glowOver
        case .doubt: return Palette.glowDoubt
        case .alarm: return Palette.glowAlarm
        }
    }

    /// How far the light reaches. An alarm is seen from the corner of the eye.
    fileprivate var reach: CGFloat { tint == nil ? 0.8 : 0.95 }

    var tint: Color? {
        switch self {
        case .doubt: return Palette.nightAmber
        case .alarm: return Palette.nightCoral
        case .ready, .play, .mark, .stop, .over: return nil
        }
    }

    /// How much of the ring is left when something else matters more.
    fileprivate var ringStrength: Double {
        switch self {
        case .mark: return 0.55
        case .stop: return 0.38
        case .ready, .play, .over, .doubt, .alarm: return 1
        }
    }
}

enum DialRing: Equatable {
    /// Waits for the first minute.
    case empty
    case session(MinuteSeries, isLive: Bool)
    /// One part for each stroke of a block.
    case block(done: Int, of: Int)

    /// What the ring takes of the width, on each side.
    fileprivate var margin: CGFloat {
        switch self {
        case .empty: return 0.05
        case .session: return 0.15
        case .block: return 0.09
        }
    }
}

/// The face of every screen around a session: a ring along the edge and a few lines inside it.
/// Very large text needs the room of the ring, so then only the light and the lines are left.
struct Dial<Lines: View>: View {
    let mood: DialMood
    let ring: DialRing
    @ViewBuilder let lines: Lines
    @Environment(\.isLuminanceReduced) private var isDimmed
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Group {
            if typeSize > .xxLarge {
                DialColumn { lines }
            } else {
                ZStack {
                    ringPicture.opacity(isDimmed ? 0.6 : 1)
                    DialColumn(margin: ring.margin) { lines }
                }
                .aspectRatio(1, contentMode: .fit)
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.4)
        .multilineTextAlignment(.center)
        .fillsScreen()
        .background(light)
    }

    /// Always On stays black.
    private var light: EllipticalGradient {
        EllipticalGradient(colors: [isDimmed ? .black : mood.glow, .black], center: UnitPoint(x: 0.5, y: 0.56),
                           startRadiusFraction: 0, endRadiusFraction: mood.reach)
    }

    @ViewBuilder
    private var ringPicture: some View {
        switch ring {
        case .empty:
            SessionRing(series: .empty, reach: 0.02)
        case .session(let series, let isLive):
            SessionRing(series: series, tint: mood.tint, isLive: isLive, reach: 0.1, strength: mood.ringStrength, showsNewMark: mood == .mark)
        case .block(let done, let total):
            SegmentRing(segments: (0..<max(1, total)).map { .init(color: $0 < done ? mood.tint ?? Palette.accent : Palette.sunken) }, thickness: 0.055)
        }
    }
}

/// The small line of a dial: a sign and a word or two. It keeps its place when there is nothing to say, so nothing else on the face moves.
struct DialNote: View {
    var symbol: String?
    let text: String
    var color = Palette.faint

    var body: some View {
        HStack(spacing: Space.xs) {
            if let symbol { Image(systemName: symbol).imageScale(.small).accessibilityHidden(true) }
            Text(text.isEmpty ? " " : text)
        }
        .font(.footnote.weight(.semibold))
        .foregroundStyle(color)
        .accessibilityHidden(text.isEmpty)
    }
}

extension View {
    /// The largest words of a dial. The empty room above and below them goes to the other lines.
    func dialTitle(size: CGFloat) -> some View { modifier(DialTitle(size: size)) }
}

private struct DialTitle: ViewModifier {
    @ScaledMetric private var size: CGFloat

    init(size: CGFloat) { _size = ScaledMetric(wrappedValue: size, relativeTo: .largeTitle) }

    func body(content: Content) -> some View {
        content
            .font(.system(size: size * ScreenLayout.scale, weight: .bold))
            .monospacedDigit()
            .padding(.vertical, -Space.xs)
    }
}
