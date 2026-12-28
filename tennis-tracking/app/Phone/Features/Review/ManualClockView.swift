import SwiftUI
import TennisCore

/// Matches the two clocks by hand: a stroke from the Watch, and the same swing on the video.
@MainActor
struct ManualClockView: View {
    let model: ReviewModel
    let url: URL
    @State private var clip: ClipPlayer?
    @State private var chosen: StrokeItem?
    @State private var first: ManualClock.Pick?
    /// Set once the second stroke is confirmed too.
    @State private var checked: SyncRecord?
    @State private var showsAll = false
    @State private var curve: [CurvePoint] = []
    @State private var isSaving = false
    @Environment(\.dismiss) private var dismiss

    private var duration: Double { model.bundle?.videoDuration ?? 0 }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if let checked { result(checked) } else { picking }
                }
                .padding(.bottom, 24)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Khớp giờ bằng tay")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } } }
        }
        .interactiveDismissDisabled(first != nil)
        .onAppear {
            guard clip == nil else { return }
            let player = ClipPlayer(url: url)
            player.show([0...max(1, duration)], loops: false, autoplay: false)
            clip = player
        }
        .onDisappear { clip?.close() }
        .task(id: chosen?.id) {
            curve = []
            guard let chosen else { return }
            let loaded = await model.curve(around: chosen.tWatch)
            if !Task.isCancelled { curve = loaded }
        }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    // MARK: Steps

    @ViewBuilder private var picking: some View {
        if let first {
            Notice(level: .info, text: "Đã khớp bằng một cú. Nên kiểm lại bằng một cú nữa ở xa: nếu hai cú khớp nhau thì giờ đáng tin.")
                .padding(.horizontal, 16)
            Button("Chỉ dùng một cú này") { save(ManualClock.record(first)) }
                .frame(minHeight: Theme.minTouch)
                .disabled(isSaving)
        }
        if let chosen {
            if let clip {
                ClipPlayerView(clip: clip)
                VStack(spacing: 12) { ScrubBar(clip: clip, duration: duration) }.padding(.horizontal, 16)
            }
            VStack(spacing: 16) {
                Card("Tìm cú này trên video") {
                    StrokeRow(item: chosen)
                    Text(hint(chosen)).font(.subheadline)
                    SpeedCurve(points: curve, cursor: nil, others: model.items.filter { $0.id != chosen.id }.map { $0.tWatch - chosen.tWatch }.filter { abs($0) <= ClipPlanner.before })
                    Text("Kéo video tới đúng khung hình cánh tay vung nhanh nhất, thường là lúc vợt chạm bóng.").font(.subheadline).foregroundStyle(.secondary)
                }
                Button("Đúng khung hình này") { confirm(chosen) }.buttonStyle(.primary).disabled(isSaving)
                Button("Chọn cú khác") { self.chosen = nil }.frame(minHeight: Theme.minTouch)
            }
            .padding(.horizontal, 16)
        } else {
            Card(first == nil ? "Chọn một cú dễ nhận ra" : "Chọn cú thứ hai") {
                Text("Giao bóng, hoặc cú đầu tiên sau một lúc nghỉ, là dễ tìm nhất trên video.").font(.subheadline).foregroundStyle(.secondary)
                let shown = candidates
                if shown.isEmpty { Text("Buổi này không có cú nào khác cách đủ xa để kiểm lại.").font(.subheadline) }
                LazyVStack(spacing: 10) {
                    ForEach(shown) { item in
                        Divider()
                        Button { pick(item) } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                StrokeRow(item: item)
                                Text(hint(item)).font(.footnote).foregroundStyle(Color.secondary)
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
                Toggle("Hiện mọi cú", isOn: $showsAll).frame(minHeight: Theme.minTouch)
            }
            .padding(16)
        }
    }

    private func result(_ record: SyncRecord) -> some View {
        let error = Format.number((record.holdoutErrorS ?? 0) * 1000)
        return Card(record.status == .ok ? "Hai cú khớp nhau" : "Hai cú chưa khớp nhau") {
            if record.status == .ok {
                Text("Lệch \(error) ms. Giờ hai máy coi như đã kiểm.").font(.subheadline)
                Button("Lưu") { save(record) }.buttonStyle(.primary).disabled(isSaving)
            } else {
                Text("Lệch \(error) ms, quá \(Format.number(TennisConfig.syncMaxHoldout * 1000)) ms. Thường là do một trong hai cú được ghép với một lần vung khác. Hãy chọn lại.")
                    .font(.subheadline)
                Button("Chọn lại cú thứ hai") { checked = nil }.buttonStyle(.primary)
                Button("Làm lại từ đầu") {
                    checked = nil
                    first = nil
                }
                .frame(maxWidth: .infinity, minHeight: Theme.minTouch)
                Button("Vẫn lưu theo cú thứ nhất, ghi là chưa kiểm") { save(record) }
                    .frame(maxWidth: .infinity, minHeight: Theme.minTouch)
                    .disabled(isSaving)
            }
        }
        .padding(16)
    }

    // MARK: Work

    private var candidates: [StrokeItem] {
        let far = model.items.filter { item in first.map { abs(item.tWatch - $0.tWatch) >= ManualClock.minimumSpan } ?? true }
        guard !showsAll else { return far }
        let ids = Set(ManualClock.suggestions(far.map { ($0.id, $0.tWatch, $0.peakDPS ?? 0) }))
        return far.filter { ids.contains($0.id) }
    }

    /// The pauses around a stroke are what the player can recognise on the video.
    private func hint(_ item: StrokeItem) -> String {
        guard let index = model.items.firstIndex(where: { $0.id == item.id }) else { return "" }
        let before = index == 0 ? "cú đầu tiên" : "sau cú trước \(Format.number(item.tWatch - model.items[index - 1].tWatch, digits: 1)) giây"
        let after = index + 1 == model.items.count ? "cú cuối cùng" : "trước cú sau \(Format.number(model.items[index + 1].tWatch - item.tWatch, digits: 1)) giây"
        return "\(before.prefix(1).uppercased())\(before.dropFirst()), \(after)."
    }

    private func pick(_ item: StrokeItem) {
        chosen = item
        // Without any match yet, both devices most likely started together.
        let known = first.map { ManualClock.record($0).toVideo(item.tWatch) - model.videoStart } ?? item.tVideo.map { $0 - model.videoStart }
        clip?.scrub(to: min(duration, max(0, known ?? item.minute * 60)))
    }

    private func confirm(_ item: StrokeItem) {
        guard let clip else { return }
        clip.pause()
        let host = model.videoStart + clip.time
        let pick = ManualClock.Pick(tWatch: item.tWatch, tVideo: FrameSchedule.nearest(host, in: model.bundle?.frames ?? []) ?? host)
        if let first { checked = ManualClock.record(first, check: pick) } else { first = pick }
        chosen = nil
    }

    private func save(_ record: SyncRecord) {
        isSaving = true
        Task {
            if await model.setClock(record) { dismiss() }
            isSaving = false
        }
    }
}
