import SwiftUI
import TennisCore

/// Matches the two clocks by hand: a stroke from the Watch, and the same swing on the video.
@MainActor
struct ManualClockView: View {
    let url: URL
    @State private var match: ClockMatch
    @State private var clip = ClipPlayer()
    @State private var curve: [CurvePoint] = []
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL) {
        self.url = url
        _match = State(initialValue: ClockMatch(review: model))
    }

    private var model: ReviewModel { match.review }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if let checked = match.checked { result(checked) } else { picking }
                }
                .padding(.bottom, 24)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Khớp giờ bằng tay")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } } }
        }
        .interactiveDismissDisabled(match.first != nil)
        .onAppear { clip.search(model.duration) }
        .plays(url, on: clip)
        .task(id: match.chosen?.id) {
            curve = []
            guard let chosen = match.chosen else { return }
            let loaded = await model.curve(around: chosen.tWatch)
            if !Task.isCancelled { curve = loaded }
        }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    // MARK: Steps

    @ViewBuilder private var picking: some View {
        if match.first != nil {
            Notice(level: .info, text: "Đã khớp bằng một cú. Nên kiểm lại bằng một cú nữa ở xa: nếu hai cú khớp nhau thì giờ đáng tin.")
                .padding(.horizontal, 16)
            Button("Chỉ dùng một cú này") { save() }
                .frame(minHeight: Theme.minTouch)
                .disabled(match.isSaving)
        }
        if let chosen = match.chosen {
            if clip.isOpen {
                ClipPlayerView(clip: clip)
                VStack(spacing: 12) { ScrubBar(clip: clip, duration: model.duration) }.padding(.horizontal, 16)
            }
            VStack(spacing: 16) {
                Card("Tìm cú này trên video") {
                    StrokeRow(item: chosen)
                    Text(match.hint(chosen)).font(.subheadline)
                    SpeedCurve(points: curve, cursor: nil, others: model.neighbours(of: chosen))
                    Text("Kéo video tới đúng khung hình cánh tay vung nhanh nhất, thường là lúc vợt chạm bóng.").font(.subheadline).foregroundStyle(.secondary)
                }
                Button("Đúng khung hình này") { confirm() }.buttonStyle(.primary).disabled(match.isSaving)
                Button("Chọn cú khác") { match.chosen = nil }.frame(minHeight: Theme.minTouch)
            }
            .padding(.horizontal, 16)
        } else {
            Card(match.first == nil ? "Chọn một cú dễ nhận ra" : "Chọn cú thứ hai") {
                Text("Giao bóng, hoặc cú đầu tiên sau một lúc nghỉ, là dễ tìm nhất trên video.").font(.subheadline).foregroundStyle(.secondary)
                let shown = match.candidates
                if shown.isEmpty { Text("Buổi này không có cú nào khác cách đủ xa để kiểm lại.").font(.subheadline) }
                LazyVStack(spacing: 10) {
                    ForEach(shown) { item in
                        Divider()
                        Button { pick(item) } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                StrokeRow(item: item)
                                Text(match.hint(item)).font(.footnote).foregroundStyle(Color.secondary)
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
                Toggle("Hiện mọi cú", isOn: Bindable(match).showsAll).frame(minHeight: Theme.minTouch)
            }
            .padding(16)
        }
    }

    private func result(_ record: SyncRecord) -> some View {
        let error = Format.number((record.holdoutErrorS ?? 0) * 1000)
        return Card(record.status == .ok ? "Hai cú khớp nhau" : "Hai cú chưa khớp nhau") {
            if record.status == .ok {
                Text("Lệch \(error) ms. Giờ hai máy coi như đã kiểm.").font(.subheadline)
                Button("Lưu") { save() }.buttonStyle(.primary).disabled(match.isSaving)
            } else {
                Text("Lệch \(error) ms, quá \(Format.number(TennisConfig.syncMaxHoldout * 1000)) ms. Thường là do một trong hai cú được ghép với một lần vung khác. Hãy chọn lại.")
                    .font(.subheadline)
                Button("Chọn lại cú thứ hai") { match.retrySecond() }.buttonStyle(.primary)
                Button("Làm lại từ đầu") { match.startOver() }
                    .frame(maxWidth: .infinity, minHeight: Theme.minTouch)
                Button("Vẫn lưu theo cú thứ nhất, ghi là chưa kiểm") { save() }
                    .frame(maxWidth: .infinity, minHeight: Theme.minTouch)
                    .disabled(match.isSaving)
            }
        }
        .padding(16)
    }

    private func pick(_ item: StrokeItem) {
        match.chosen = item
        clip.scrub(to: match.guess(item))
    }

    private func confirm() {
        clip.pause()
        match.confirm(at: clip.time)
    }

    private func save() { Task { if await match.save() { dismiss() } } }
}
