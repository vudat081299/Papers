import SwiftUI
import TennisCore

@MainActor
struct SummaryView: View {
    let model: ReviewModel
    @State private var mapKind: StrokeKind?
    @State private var comparisons: [SessionComparison]?

    var body: some View {
        VStack(spacing: 16) {
            counts
            outcomes
            swing
            Card("Chỗ đứng khi đánh") {
                Picker("Loại cú trên bản đồ", selection: $mapKind) {
                    Text("Mọi loại").tag(StrokeKind?.none)
                    ForEach(kinds, id: \.self) { Text($0.title).tag(StrokeKind?.some($0)) }
                }
                .frame(minHeight: Theme.minTouch)
                CourtMapView(model: model, items: mapKind.map { kind in model.items.filter { $0.kind == kind } } ?? model.items)
            }
            comparison
            quality
        }
        .task(id: model.rows) {
            let sessions = await model.app.allRows()
            comparisons = SessionComparison.make(current: model.sessionID, sessions: sessions)
        }
    }

    private var tally: [StrokeKind: Int] { SessionSummary.counts(model.rows) }
    private var kinds: [StrokeKind] { (StrokeKind.playable + [.unknown]).filter { tally[$0] != nil } }

    private var counts: some View {
        Card("Số cú") {
            number("Tất cả", model.items.count, .accentColor, StrokeFilter())
            ForEach(kinds, id: \.self) { kind in
                number(kind.title, tally[kind] ?? 0, Theme.color(kind), StrokeFilter(kinds: [kind]))
            }
            if tally[.unknown] != nil {
                Text("“Chưa rõ” là cú app chưa đủ chắc. Mở ra và chọn loại giúp app.").font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private var outcomes: some View {
        Card("Kết quả đã ghi") {
            let recorded = Dictionary(grouping: model.items.compactMap(\.outcome), by: { $0 }).mapValues(\.count)
            ForEach(ShotOutcome.buttons, id: \.self) { outcome in
                number(outcome.title, recorded[outcome] ?? 0, Theme.color(outcome), StrokeFilter(results: [.recorded(outcome)]))
            }
            let missing = model.items.filter { $0.outcome == nil }.count
            number("Chưa ghi", missing, .secondary, StrokeFilter(results: [.missing]))
        }
    }

    private func number(_ title: String, _ count: Int, _ tint: Color, _ filter: StrokeFilter) -> some View {
        NavigationLink {
            StrokeListView(title: title, model: model, filter: filter)
        } label: {
            HStack {
                Circle().fill(tint).frame(width: 10, height: 10).accessibilityHidden(true)
                Text(title).foregroundStyle(Color.primary)
                Spacer()
                Text("\(count)").font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(Color.primary)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(.tertiary).accessibilityHidden(true)
            }
            .frame(minHeight: Theme.minTouch)
            .contentShape(Rectangle())
        }
        .disabled(count == 0)
        .accessibilityLabel("\(title): \(count) cú")
    }

    @ViewBuilder private var swing: some View {
        if model.bundle?.info.measuresSwing == true {
            Card("Tốc độ xoay cổ tay") {
                ForEach(kinds.filter { $0 != .unknown }, id: \.self) { kind in
                    NavigationLink {
                        StrokeListView(title: kind.title, model: model, filter: StrokeFilter(kinds: [kind]))
                    } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("\(kind.title) · \(tally[kind] ?? 0) cú").font(.subheadline.weight(.semibold)).foregroundStyle(Color.primary)
                            Text(swingText(kind)).font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.leading)
                        }
                        .frame(maxWidth: .infinity, minHeight: Theme.minTouch, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                }
                Text("Khoảng càng hẹp thì vung càng đều tay. Đây không phải tốc độ bóng.").font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private func swingText(_ kind: StrokeKind) -> String {
        guard let spread = SessionSummary.swing(model.rows.filter { $0.kind == kind }) else {
            return "Chưa rõ: cần \(TennisConfig.swingMinStrokes) cú cùng loại."
        }
        return "Ở giữa \(Format.swing(spread.median)); một nửa số cú nằm trong \(Format.number(spread.q1))–\(Format.number(spread.q3)) °/s."
    }

    @ViewBuilder private var comparison: some View {
        Card("So với các buổi trước") {
            if let comparisons {
                ForEach(comparisons) { comparison in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(comparison.metric.title).font(.subheadline.weight(.semibold))
                        Text(comparison.sentence).font(.subheadline).foregroundStyle(.secondary)
                        if !comparison.earlier.isEmpty { ComparisonChart(comparison: comparison) }
                    }
                }
            } else {
                ProgressView().frame(maxWidth: .infinity)
            }
        }
    }

    private var quality: some View {
        Card("Chất lượng dữ liệu") {
            if let bundle = model.bundle {
                if !bundle.info.measuresSwing {
                    Text("Watch không đeo ở tay cầm vợt, nên app không hiện tốc độ vung của buổi này.").font(.footnote).foregroundStyle(.secondary)
                }
                if let manifest = bundle.manifest {
                    line("Mẫu từ Watch", manifest.completeness.map { "đủ \(Format.number($0 * 100, digits: 1))%" } ?? "\(manifest.sampleCount) mẫu")
                    line("Khoảng trống", manifest.gaps.isEmpty ? "không có"
                         : "\(manifest.gaps.count) chỗ, tổng \(Format.number(manifest.gaps.reduce(0) { $0 + $1.seconds }, digits: 1)) giây")
                }
                if bundle.hasVideo {
                    line("Khung hình bị rớt", "\(bundle.work.droppedFrames)")
                    line("Khớp giờ hai máy", syncText(bundle.sync))
                    if let calibration = bundle.calibrations.last {
                        line("Hiệu chuẩn sân", "\(calibration.points.count) điểm, lệch \(Format.number(calibration.rmsM * 100)) cm")
                    }
                    if !bundle.positions.isEmpty {
                        let seen = Double(bundle.positions.filter(\.seen).count) / Double(bundle.positions.count)
                        line("Thấy bạn trong hình", Format.percent(seen) + " số khung đã xem")
                    }
                    if bundle.work.reducedDetail {
                        Text("Máy nóng khi phân tích nên app xem ít khung hơn quanh mỗi cú; tốc độ chạy có thể thô hơn.").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                if let version = bundle.strokes?.modelVersion { line("Model nhận cú", version == "none" ? "chưa có, bạn tự chọn loại" : version) }
                if let reason = bundle.work.stopReason { Notice(level: .info, text: reason) }
            }
        }
    }

    private func line(_ title: String, _ value: String) -> some View {
        LabeledContent(title, value: value).font(.subheadline).accessibilityElement(children: .combine)
    }

    private func syncText(_ sync: SyncRecord?) -> String {
        guard let sync else { return "chưa làm" }
        switch sync.status {
        case .ok: return sync.holdoutErrorS.map { "tốt, lệch \(Format.number($0 * 1000)) ms" } ?? "tốt"
        case .unverified: return sync.anchors.isEmpty ? "theo nhịp cú đánh, chưa kiểm lại" : "theo vỗ tay, chưa kiểm lại"
        case .failed: return "chưa khớp"
        }
    }
}
