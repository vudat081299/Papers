import SwiftUI
import TennisCore

/// Matches the two clocks by hand: a stroke from the Watch, and the same swing on the video.
@MainActor
struct ManualClockView: View {
    let url: URL
    @State private var match: ClockMatch
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?
    @State private var framing = PictureFraming.whole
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
                    result(checked)
                } else if let chosen = match.chosen {
                    search(chosen)
                } else {
                    choosing
                }
            }
            .nightNavigation("Khớp giờ bằng tay", band: match.chosen != nil && match.checked == nil ? Palette.scrim : Palette.nightEdge)
            .toolbar { ToolbarItem(placement: .topBarLeading) { Button("Huỷ") { dismiss() }.tint(Palette.onNight) } }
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
        HeroPage {
            title(match.first == nil ? "Bước 1 trên 2" : "Bước 2 trên 2, để kiểm lại", match.first == nil ? "Chọn một cú dễ nhận ra" : "Chọn một cú nữa ở xa")
        } content: {
            PagePart(isFirst: true) {
                Text(match.first == nil ? "Giao bóng, hoặc cú đầu tiên sau một lúc nghỉ, là dễ tìm nhất trên video." : "Hai cú khớp nhau thì giờ mới đáng tin.")
                    .font(.subheadline).foregroundStyle(Palette.faint)
                candidates
                Toggle("Hiện mọi cú", isOn: Bindable(match).showsAll).rowName().switchLook()
                if match.first != nil {
                    Button("Chỉ dùng một cú, ghi là chưa kiểm") { save() }.buttonStyle(.text).disabled(match.isSaving)
                }
            }
        }
        .tint(Palette.accent)
    }

    private func title(_ step: String, _ text: String) -> some View {
        HeroTitle(step, text).padding(.horizontal, Space.page).padding(.vertical, Space.s)
    }

    @ViewBuilder private var candidates: some View {
        let shown = match.candidates
        if shown.isEmpty { Text("Buổi này không có cú nào khác cách đủ xa để kiểm lại.").font(.subheadline) }
        if !shown.isEmpty {
            CardFrame {
                LazyVStack(spacing: 0) {
                    ForEach(shown) { item in
                        Button { pick(item) } label: {
                            StrokeRow(item: item, note: "\(Format.clock(item.minute * 60)) · \(match.hint(item))").groupRow(after: StrokeRow.lead - Space.l)
                        }
                        .buttonStyle(.row)
                    }
                }
            }
        }
    }

    // MARK: Where on the video

    /// The clocks are not matched yet, so the curve cannot stand under the video: it only shows what the Watch felt.
    private func search(_ item: StrokeItem) -> some View {
        ClipScreen(clip, frame: model.frameSeconds, framing: $framing) {
            WholeVideoBar(clip: clip, duration: model.duration)
        } side: {
            confirm.frame(width: 160)
        } page: {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.m) {
                    Text("Dừng đúng lúc tay vung nhanh nhất").font(.title2.bold())
                    StrokeRow(item: item, note: match.hint(item))
                    SpeedCurve(curve: curve).frame(height: 88)
                }
                .padding(Space.page)
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                VStack(spacing: 0) {
                    confirm
                    Button("Chọn cú khác") { match.chosen = nil }.buttonStyle(.text)
                }
                .bottomBar()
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
        return HeroPage {
            title("Lệch \(error) ms", isGood ? "Hai cú khớp nhau" : "Hai cú chưa khớp nhau")
        } content: {
            PagePart(isFirst: true) {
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
        .tint(Palette.accent)
    }

    private func pick(_ item: StrokeItem) {
        match.chosen = item
        clip.scrub(to: match.guess(item))
    }

    private func save() { Task { if await match.save() { dismiss() } } }
}
