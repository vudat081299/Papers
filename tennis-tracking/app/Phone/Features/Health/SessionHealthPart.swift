import SwiftUI
import TennisCore

/// The effort of one session on its own page, and the way to the last weeks.
@MainActor
struct SessionHealthPart: View {
    let app: AppModel
    let session: String
    let onOpen: () -> Void
    @State private var report = HealthReport(waiting: "")

    private struct Basis: Equatable {
        let revision: Int
        let heartMax: Int?
    }

    var body: some View {
        PagePart("Thể lực") {
            CardFrame {
                number("Thời gian chơi", report.played.value, "clock.fill", Palette.signJade)
                number("Năng lượng, ước tính", report.energy.value, "flame.fill", Palette.signAmber)
                number("Nhịp tim trung bình", report.meanHeart, "heart.fill", Palette.signRed)
                number("Nhịp tim cao nhất", report.highestHeart, "arrow.up.heart.fill", Palette.signRed)
                number("Quãng đường theo Watch", report.watchDistance.value, "applewatch", Palette.signBlue)
                number("Quãng đường theo video", report.filmDistance.value, "video.fill", Palette.signBlue)
                Button(action: onOpen) { RowLabel("Xem thêm", "Vùng nhịp tim, 7 ngày, 30 ngày", symbol: "chart.bar.fill") }.buttonStyle(.row)
            }
        }
        .task(id: Basis(revision: app.analysis.revision, heartMax: app.settings.heartMax)) {
            let hrMax = app.settings.heartMax
            guard let health = await app.health.health(of: session, hrMax: hrMax), !Task.isCancelled else { return }
            report = HealthReport([health], span: .session, day: "", hrMax: hrMax)
        }
    }

    private func number(_ title: String, _ value: String, _ symbol: String, _ tint: Color) -> some View {
        RowLabel(title, symbol: symbol, tint: tint, value: value, end: .none)
    }
}
