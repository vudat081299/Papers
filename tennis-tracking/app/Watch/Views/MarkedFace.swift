import SwiftUI
import TennisCore

/// For a moment after Mark: the ball, and where it fell on the ring.
struct MarkedFace: View {
    let summary: PlaySummary

    var body: some View {
        Dial(mood: .mark, ring: .session(summary.series, isLive: true)) {
            ball
            Text("Đã đánh dấu \(summary.marks)").font(.headline).foregroundStyle(Palette.ink)
        }
    }

    private var ball: some View {
        let side = 68 * ScreenLayout.scale
        return Canvas { context, size in
            context.drawBall(at: CGPoint(x: size.width / 2, y: size.height / 2), radius: size.width / 2)
        }
        .frame(width: side, height: side)
        .background {
            // Waves around it, which take no room from the words.
            ForEach(1..<4) { wave in
                Circle()
                    .stroke(Palette.ball.opacity(0.66 - 0.16 * Double(wave)), lineWidth: 2)
                    .padding(-side * 0.17 * CGFloat(wave))
            }
        }
        .accessibilityHidden(true)
    }
}
