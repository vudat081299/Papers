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
            VStack(alignment: .leading, spacing: Space.s) {
                ValueRow("Thời gian chơi", report.played.value)
                ValueRow("Năng lượng, ước tính", report.energy.value)
                ValueRow("Nhịp tim trung bình", report.meanHeart)
                ValueRow("Nhịp tim cao nhất", report.highestHeart)
                ValueRow("Quãng đường theo Watch", report.watchDistance.value)
                ValueRow("Quãng đường theo video", report.filmDistance.value)
            }
            .font(.subheadline)
            Button(action: onOpen) { RowLabel("Vùng nhịp tim, 7 ngày, 30 ngày", symbol: "heart") }.buttonStyle(.plain)
        }
        .task(id: Basis(revision: app.analysis.revision, heartMax: app.settings.heartMax)) {
            let hrMax = app.settings.heartMax
            guard let health = await app.health.health(of: session, hrMax: hrMax), !Task.isCancelled else { return }
            report = HealthReport([health], span: .session, day: "", hrMax: hrMax)
        }
    }
}
