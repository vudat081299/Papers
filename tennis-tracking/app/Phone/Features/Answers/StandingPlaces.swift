import SwiftUI
import TennisCore

/// Where the player stood for balls that landed and for misses, on one strip of ground from inside the court to behind the baseline.
@MainActor
struct StandingPlaces: View {
    let places: EarlyLook.Places

    var body: some View {
        VStack(alignment: .leading, spacing: Space.s) {
            Text("Bạn thường đứng").font(.subheadline.weight(.semibold)).accessibilityAddTraits(.isHeader)
            row("Khi vào", places.landed, Palette.jade)
            row("Khi hỏng", places.missed, Palette.coral)
            strip
            Text("Dải màu: nơi đánh một nửa số cú. Chấm: chỗ ở giữa.").font(.footnote).foregroundStyle(Palette.faint)
        }
    }

    private func row(_ title: String, _ place: EarlyLook.Place, _ color: Color) -> some View {
        SideBySide {
            HStack(spacing: Space.s) {
                Circle().fill(color).frame(width: 10, height: 10).accessibilityHidden(true)
                Text("\(title) · \(place.strokes) cú").foregroundStyle(Palette.faint)
            }
        } trailing: {
            Text(Format.depth(place.depth)).fontWeight(.semibold).monospacedDigit()
        }
        .font(.subheadline)
        .accessibilityElement(children: .combine)
    }

    private var strip: some View {
        VStack(spacing: Space.xs) {
            GeometryReader { proxy in
                let width = proxy.size.width
                let baseline = width * share(0)
                ZStack(alignment: .topLeading) {
                    FigureGround()
                    Palette.courtFloor.frame(width: baseline)
                    Palette.net.frame(width: 2).offset(x: baseline - 1)
                    spread(places.landed, Palette.jade, width).offset(y: 10)
                    spread(places.missed, Palette.coral, width).offset(y: 30)
                }
            }
            .frame(height: 54)
            .clipShape(RoundedRectangle(cornerRadius: Radius.bar, style: .continuous))
            HStack {
                Text("← phía lưới")
                Spacer()
                Text("Vạch dọc: vạch cuối")
                Spacer()
                Text("sau vạch →")
            }
            .font(.caption2).foregroundStyle(Palette.faint)
            .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        }
        .accessibilityHidden(true)
    }

    private func spread(_ place: EarlyLook.Place, _ color: Color, _ width: CGFloat) -> some View {
        let dot: CGFloat = 14
        let (start, end) = (width * share(place.half.lowerBound), width * share(place.half.upperBound))
        return ZStack(alignment: .leading) {
            Capsule().fill(color.opacity(0.3)).frame(width: max(dot, end - start), height: 8).offset(x: start)
            Circle().fill(color).frame(width: dot, height: dot).offset(x: width * share(place.depth) - dot / 2)
        }
        .frame(height: dot)
    }

    /// Both share one scale, so they can be compared.
    private func share(_ depth: Double) -> CGFloat {
        let low = min(-1.5, places.landed.half.lowerBound - 0.5, places.missed.half.lowerBound - 0.5)
        let high = max(3, places.landed.half.upperBound + 0.5, places.missed.half.upperBound + 0.5)
        return CGFloat((depth - low) / (high - low))
    }
}
