import SwiftUI
import TennisCore

/// For a moment after Mark: the ball in the very middle of the ring, and where it fell on the ring.
struct MarkedFace: View {
    let summary: PlaySummary
    private var side: CGFloat { 58 * ScreenLayout.scale }
    /// Of a whole turn: the waves are open at the bottom, where the words stand.
    private var opening: CGFloat { 0.24 }

    var body: some View {
        Dial(mood: .mark, ring: .session(summary.series, isLive: true)) {
            // One line of the dial, so that the ball has the centre of the ring; the words hang below it.
            ball.overlay(alignment: .bottom) {
                Text("Mark \(summary.marks)")
                    .font(.headline)
                    .foregroundStyle(Palette.ink)
                    .fixedSize()
                    .alignmentGuide(.bottom) { $0[.top] - Space.xs }
            }
        }
    }

    private var ball: some View {
        Canvas { context, size in
            context.drawBall(at: CGPoint(x: size.width / 2, y: size.height / 2), radius: size.width / 2)
        }
        .frame(width: side, height: side)
        .background {
            ForEach(1..<4) { wave in
                Circle()
                    .trim(from: opening / 2, to: 1 - opening / 2)
                    .stroke(Palette.ball.opacity(0.66 - 0.16 * Double(wave)), style: StrokeStyle(lineWidth: 2, lineCap: .round))
                    // A circle begins at its right side.
                    .rotationEffect(.degrees(90))
                    .padding(-side * 0.19 * CGFloat(wave))
            }
        }
        .accessibilityHidden(true)
    }
}
