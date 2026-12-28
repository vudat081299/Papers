import SwiftUI
import TennisCore

/// One stroke: picture, wrist speed, result, correction. Works through the list it was opened from.
@MainActor
struct StrokeDetailView: View {
    let model: ReviewModel
    /// Fixed when the screen opens, so correcting a kind does not make the stroke jump out of a filtered list.
    let ids: [String]
    @State private var index: Int
    @State private var clip = ClipPlayer()
    @State private var curve: [CurvePoint] = []
    @State private var asksToReject = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, ids: [String], start: String) {
        self.model = model
        self.ids = ids
        _index = State(initialValue: ids.firstIndex(of: start) ?? 0)
    }

    private var item: StrokeItem? { ids.indices.contains(index) ? model.item(ids[index]) : nil }

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                video
                if let item { details(item).padding(.horizontal, 16) }
            }
            .padding(.bottom, 24)
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle("Cú \(index + 1) trên \(ids.count)")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItemGroup(placement: .bottomBar) {
                Button("Cú trước", systemImage: "chevron.left") { index -= 1 }.disabled(index <= 0)
                Spacer()
                if let item { Text(item.kind.title).font(.subheadline.weight(.semibold)) }
                Spacer()
                Button("Cú sau", systemImage: "chevron.right") { index += 1 }.disabled(index + 1 >= ids.count)
            }
        }
        .plays(model.videoURL, on: clip)
        .task(id: index) { await show() }
        .errorAlert("Có lỗi", message: Bindable(model).error)
        .confirmationDialog("Không phải cú đánh?", isPresented: $asksToReject, titleVisibility: .visible) {
            Button("Bỏ khỏi danh sách", role: .destructive) {
                guard let item else { return }
                Task {
                    await model.reject(item)
                    advance()
                }
            }
        } message: {
            Text("Bạn có thể lấy lại trong mục Nhịp bị loại.")
        }
    }

    // MARK: Parts

    @ViewBuilder private var video: some View {
        if clip.isOpen, range != nil {
            ClipPlayerView(clip: clip)
        } else {
            ContentUnavailableView("Không có hình cho cú này", systemImage: "video.slash",
                                   description: Text(model.videoURL == nil ? "Buổi này chỉ có dữ liệu từ Watch." : "Cú này nằm ngoài đoạn đã quay."))
                .frame(maxWidth: .infinity)
                .frame(height: 200)
        }
    }

    @ViewBuilder private func details(_ item: StrokeItem) -> some View {
        Card("Tốc độ xoay cổ tay") {
            SpeedCurve(points: curve, cursor: cursor(item), others: model.neighbours(of: item), onScrub: range == nil ? nil : { scrub(item, $0) })
            Text(item.peakDPS.map { "Đỉnh \(Format.swing($0)). Đây là tốc độ xoay cổ tay, không phải tốc độ bóng." }
                 ?? HandText.noSwingSpeed)
                .font(.footnote).foregroundStyle(.secondary)
        }
        if item.kind != .none {
            Card("Kết quả") {
                OutcomeButtons(selected: item.outcome) { outcome in
                    UISelectionFeedbackGenerator().selectionChanged()
                    Task {
                        // Tapping the chosen one again clears it and stays here.
                        let clears = item.outcome == outcome
                        await model.setOutcome(clears ? nil : outcome, for: item)
                        if !clears, model.error == nil { advance() }
                    }
                }
            }
        }
        Card("Loại cú") {
            HStack(spacing: 12) {
                KindBadge(kind: item.kind)
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.kind.title).font(.headline)
                    Text(source(item)).font(.footnote).foregroundStyle(.secondary)
                    if item.isMarked { Label("Bạn đã đánh dấu", systemImage: "flag.fill").font(.footnote).foregroundStyle(.orange) }
                }
                Spacer()
                Menu("Sửa") {
                    ForEach(StrokeKind.playable, id: \.self) { kind in
                        Button(kind.title, systemImage: kind == item.kind ? "checkmark" : kind.symbol) {
                            Task { await model.setKind(kind, for: [item]) }
                        }
                    }
                }
                .buttonStyle(.bordered)
                .frame(minHeight: Theme.minTouch)
            }
            if item.kind != .none {
                Button("Không phải cú đánh", systemImage: "nosign", role: .destructive) { asksToReject = true }
                    .frame(minHeight: Theme.minTouch)
            }
        }
        Card("Chi tiết") {
            row("Thời điểm", "phút \(Format.clock(item.minute * 60))")
            row("Chỗ đứng", item.depth.map(Format.depth) ?? "Không thấy trong hình")
            // Knowing it beforehand would colour the judgement of a doubtful ball.
            row("Tốc độ chạy trước cú", item.outcome == nil ? "Hiện sau khi ghi kết quả"
                : item.runMPS.map { Format.number($0, digits: 1) + " m/s" } ?? "Chưa rõ")
        }
    }

    private func row(_ title: String, _ value: String) -> some View {
        LabeledContent(title, value: value).font(.subheadline).accessibilityElement(children: .combine)
    }

    private func source(_ item: StrokeItem) -> String {
        if item.isAdded { return "Bạn đã thêm cú này" }
        if item.isCorrected { return "Bạn đã sửa" }
        if item.kind == .unknown { return "App chưa chắc, bạn chọn giúp" }
        return "App đoán. Sai thì bấm Sửa."
    }

    // MARK: Playback

    /// `nil` when the stroke was not filmed.
    private var range: ClosedRange<Double>? { item.flatMap(model.clip) }

    private func show() async {
        guard let item else { return }
        clip.show(range)
        curve = []
        let loaded = await model.curve(around: item.tWatch)
        if !Task.isCancelled { curve = loaded }
    }

    private func cursor(_ item: StrokeItem) -> Double? {
        guard range != nil else { return nil }
        return model.videoTime(of: item).map { clip.time - $0 }
    }

    private func scrub(_ item: StrokeItem, _ offset: Double) {
        guard let time = model.videoTime(of: item), let range else { return }
        clip.scrub(to: min(range.upperBound, max(range.lowerBound, time + offset)))
    }

    private func advance() {
        if index + 1 < ids.count {
            withAnimation { index += 1 }
        } else {
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            dismiss()
        }
    }
}
