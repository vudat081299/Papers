import SwiftUI
import TennisCore

/// Where the player stood for balls that landed and for misses, on one line from inside the court to behind the baseline.
@MainActor
struct StandingPlaces: View {
    let places: EarlyLook.Places

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            Text("Bạn thường đứng").font(.subheadline.weight(.semibold)).accessibilityAddTraits(.isHeader)
            row("Khi vào", places.landed, ShotOutcome.in.fill)
            row("Khi hỏng", places.missed, ShotOutcome.net.fill)
        }
    }

    private func row(_ title: String, _ place: EarlyLook.Place, _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            HStack(alignment: .firstTextBaseline) {
                Text("\(title) · \(place.strokes) cú").foregroundStyle(Palette.faint)
                Spacer(minLength: Space.s)
                Text(Format.depth(place.depth)).fontWeight(.semibold).monospacedDigit()
            }
            .font(.subheadline)
            ruler(place.depth, color)
        }
        .accessibilityElement(children: .combine)
    }

    private func ruler(_ depth: Double, _ color: Color) -> some View {
        GeometryReader { proxy in
            let dot: CGFloat = 14
            let room = proxy.size.width - dot
            ZStack(alignment: .leading) {
                Capsule().fill(Palette.sunken).frame(height: 6)
                Rectangle().fill(Palette.ink).frame(width: 2).offset(x: room * share(0) + dot / 2 - 1)
                Circle().fill(color).frame(width: dot, height: dot).offset(x: room * share(depth))
            }
        }
        .frame(height: 18)
        .accessibilityHidden(true)
    }

    /// Both rows share one scale, so their dots can be compared.
    private func share(_ depth: Double) -> CGFloat {
        let depths = [places.landed.depth, places.missed.depth]
        let low = min(-1.5, (depths.min() ?? 0) - 0.5)
        let high = max(3, (depths.max() ?? 0) + 0.5)
        return CGFloat((depth - low) / (high - low))
    }
}
