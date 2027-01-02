import SwiftUI
import TennisCore

/// Before the first session: what the app is for, and the three things it takes. Or a new phone, whose sessions are still on their way from the web.
@MainActor
struct FirstDayPage: View {
    let menu: HomeMenu
    /// `nil` without a Watch.
    var live: LiveDoor?
    var isFetching = false
    let onFilm: () -> Void

    /// A drawing of what the Watch brings, not a measurement.
    private static let example = MinuteSeries(minutes: 48, strokes: (0..<96).map { (minute: Double($0 * 37 % 48), isMiss: false) })

    var body: some View {
        HeroPage {
            VStack(spacing: Space.l) {
                HStack(alignment: .top, spacing: Space.m) {
                    if isFetching { HeroTitle("Buổi mới nhất hiện trước", "Đang tải các buổi của bạn") } else { HeroTitle("Chào bạn", "Bạn hay hỏng cú khi nào?") }
                    menu
                }
                .padding(.horizontal, Space.page)
                RingFrame(width: 181) { GoalRing(share: 0) } middle: {
                    if isFetching {
                        ProgressView().tint(Palette.onNight)
                    } else {
                        Text("Chưa có buổi nào").font(.title2.bold()).multilineTextAlignment(.center).minimumScaleFactor(0.6)
                            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                    }
                }
            }
            .padding(.top, Space.s)
        } content: {
            VStack(alignment: .leading, spacing: Space.l) {
                if isFetching { Text("Trong lúc tải, bạn cứ dùng app như thường.").font(.subheadline) } else { steps }
                Button("Đặt máy và quay", action: onFilm).buttonStyle(.primary)
                Text("Chỉ có iPhone hay chỉ có Watch cũng dùng được.").smallPrint()
                if let live { CardFrame { LiveRow(door: live) } }
            }
        }
        .tint(Palette.accent)
    }

    @ViewBuilder private var steps: some View {
        StepRow("Đặt iPhone cạnh sân", "App chỉ chỗ tốt nhất và cách kéo vạch") { CourtGlyph(showsPhone: true) }
        StepRow("Đeo Watch rồi chơi", "App tự tìm ra từng cú") {
            SessionRing(series: Self.example).padding(5).frame(maxWidth: .infinity).background(Palette.night)
        }
        StepRow("Chấm vào hay hỏng", "Chỉ cần bấm cú hỏng") { ResultKeys() }
    }
}

/// The four buttons of a result, small.
@MainActor
private struct ResultKeys: View {
    var body: some View {
        VStack(spacing: Space.xs) {
            HStack(spacing: Space.xs) { key(.in); key(.out) }
            HStack(spacing: Space.xs) { key(.net); key(.unsure) }
        }
        .padding(7)
        .background(Palette.night)
    }

    private func key(_ outcome: ShotOutcome) -> some View {
        let isTapped = outcome == .out
        return Image(systemName: outcome.symbol)
            .font(.system(size: 11, weight: .bold))
            .foregroundStyle(isTapped ? Palette.onNightCoral : Palette.onNight)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(isTapped ? Palette.nightCoral : Palette.nightGlass, in: RoundedRectangle(cornerRadius: 6, style: .continuous))
    }
}
