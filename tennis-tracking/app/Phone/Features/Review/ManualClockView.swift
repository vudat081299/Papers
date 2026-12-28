import SwiftUI
import TennisCore

/// Matches the two clocks by hand: a stroke from the Watch, and the same swing on the video.
@MainActor
struct ManualClockView: View {
    let url: URL
    @State private var match: ClockMatch
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL) { self.init(match: ClockMatch(review: model), url: url) }

    init(match: ClockMatch, url: URL) {
        self.url = url
        _match = State(initialValue: match)
    }

    private var model: ReviewModel { match.review }

    var body: some View {
        NavigationStack {
            Group {
                if let checked = match.checked {
                    ScrollView { result(checked).padding(Space.l) }
                } else if let chosen = match.chosen {
                    search(chosen)
                } else {
                    ScrollView { choosing.padding(Space.l) }
                }
            }
            .screenBackground()
            .navigationTitle("Khớp giờ bằng tay")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } } }
        }
        .interactiveDismissDisabled(match.first != nil)
        .onAppear { clip.search(model.duration) }
        .plays(url, on: clip)
        .task(id: match.chosen?.id) {
            curve = nil
            guard let chosen = match.chosen else { return }
            let loaded = await model.curveOnWatch(of: chosen)
            if !Task.isCancelled { curve = loaded }
        }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    // MARK: Which stroke

    private var choosing: some View {
        VStack(spacing: Space.l) {
            if match.first != nil {
                Notice(.good, title: "Đã khớp bằng một cú", text: "Kiểm lại bằng một cú nữa ở xa. Hai cú khớp nhau thì giờ mới đáng tin.")
            }
            Card(match.first == nil ? "Chọn một cú dễ nhận ra" : "Chọn cú thứ hai") {
                Text("Giao bóng, hoặc cú đầu tiên sau một lúc nghỉ, là dễ tìm nhất trên video.").font(.subheadline).foregroundStyle(Palette.faint)
                candidates
                Toggle("Hiện mọi cú", isOn: Bindable(match).showsAll).tint(Palette.accent).frame(minHeight: Touch.small)
            }
            if match.first != nil {
                Button("Chỉ dùng một cú, ghi là chưa kiểm") { save() }.buttonStyle(.text).disabled(match.isSaving)
            }
        }
    }

    @ViewBuilder private var candidates: some View {
        let shown = match.candidates
        if shown.isEmpty { Text("Buổi này không có cú nào khác cách đủ xa để kiểm lại.").font(.subheadline) }
        LazyVStack(spacing: Space.s) {
            ForEach(shown) { item in
                Button { pick(item) } label: { StrokeRow(item: item, note: "\(Format.clock(item.minute * 60)) · \(match.hint(item))") }
                    .buttonStyle(.plain)
                Divider()
            }
        }
    }

    // MARK: Where on the video

    /// The clocks are not matched yet, so the curve cannot stand under the video: it only shows what the Watch felt.
    private func search(_ item: StrokeItem) -> some View {
        ClipScreen(clip, frame: model.frameSeconds) {
            WholeVideoBar(clip: clip, duration: model.duration)
        } side: {
            confirm.frame(width: 160).padding(.trailing, Space.s)
        } details: { _ in
            ScrollView {
                VStack(alignment: .leading, spacing: Space.l) {
                    Text("Tìm cú này trên video, dừng đúng lúc tay vung nhanh nhất.").font(.headline).foregroundStyle(Palette.ink)
                    Card {
                        StrokeRow(item: item, note: match.hint(item))
                        SpeedCurve(curve: curve).frame(height: 88)
                    }
                }
                .padding(Space.l)
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                VStack(spacing: 0) {
                    confirm
                    Button("Chọn cú khác") { match.chosen = nil }.buttonStyle(.text)
                }
                .padding(.horizontal, Space.l)
                .padding(.top, Space.s)
                .background(Palette.background.ignoresSafeArea(edges: .bottom))
            }
        }
    }

    private var confirm: some View {
        Button("Đúng khung hình này") {
            clip.pause()
            match.confirm(at: clip.time)
        }
        .buttonStyle(.primary)
        .disabled(match.isSaving)
    }

    // MARK: Whether they agree

    private func result(_ record: SyncRecord) -> some View {
        let error = Format.number((record.holdoutErrorS ?? 0) * 1000)
        let isGood = record.status == .ok
        return Card {
            StatusPill(severity: isGood ? .good : .warning, text: "Lệch \(error) ms")
            Text(isGood ? "Hai cú khớp nhau" : "Hai cú chưa khớp nhau").font(.title2.bold())
            if isGood {
                Text("Giờ hai máy coi như đã kiểm.").font(.subheadline)
                Button("Lưu") { save() }.buttonStyle(.primary).disabled(match.isSaving)
            } else {
                Text("Quá \(Format.number(TennisConfig.syncMaxHoldout * 1000)) ms thì thường là một trong hai cú đã ghép với một lần vung khác.").font(.subheadline)
                Button("Chọn lại cú thứ hai") { match.retrySecond() }.buttonStyle(.primary)
                Button("Làm lại từ đầu") { match.startOver() }.buttonStyle(.secondary)
                Button("Vẫn lưu theo cú thứ nhất, ghi là chưa kiểm") { save() }.buttonStyle(.text).disabled(match.isSaving)
            }
        }
    }

    private func pick(_ item: StrokeItem) {
        match.chosen = item
        clip.scrub(to: match.guess(item))
    }

    private func save() { Task { if await match.save() { dismiss() } } }
}
