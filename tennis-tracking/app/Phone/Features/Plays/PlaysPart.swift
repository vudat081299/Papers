import SwiftUI

/// On the page of a session with strokes: how much of it was play, and the way to watch only that.
@MainActor
struct PlaysPart: View {
    let model: ReviewModel
    let timeline: PlayTimeline
    let onOpen: (SessionRoute) -> Void

    var body: some View {
        if !timeline.plays.isEmpty {
            PagePart("Đoạn có bóng", remark: timeline.headline) {
                PlayStrip(timeline: timeline)
                if model.videoURL != nil {
                    Button { onOpen(.plays(nil)) } label: { Label("Xem liền mạch \(Format.spokenDuration(timeline.playingSeconds))", systemImage: "play.fill") }
                        .buttonStyle(.secondary)
                    PlayActions(model: model, timeline: timeline)
                }
                MoreText(PlayTimeline.method)
            }
        }
    }
}

/// What can be done with the film once the plays are known.
@MainActor
struct PlayActions: View {
    private enum Sheet: Identifiable {
        case export(PlayExport), remove
        var id: String { String(describing: self) }
    }

    let model: ReviewModel
    let timeline: PlayTimeline
    @State private var sheet: Sheet?
    @State private var asksToRemove = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let saving, !model.app.settings.playHintSeen { hint(saving).padding(.vertical, Space.s) }
            Button { sheet = .export(.all(of: timeline)) } label: { RowLabel("Xuất các đoạn thành một video", symbol: "square.and.arrow.up") }.buttonStyle(.plain)
            if let saving {
                Button { asksToRemove = true } label: { RowLabel("Chỉ giữ đoạn có bóng, bớt khoảng \(saving)", symbol: "scissors") }.buttonStyle(.plain)
            }
        }
        .sheet(item: $sheet) { sheet in
            switch sheet {
            case .export(let export): if let url = model.videoURL { PlayExportView(export: export, url: url) }
            case .remove: RestRemovalView(model: model, timeline: timeline)
            }
        }
        .confirmationDialog("Bỏ hẳn các đoạn nghỉ?", isPresented: $asksToRemove, titleVisibility: .visible) {
            Button("Bỏ đoạn nghỉ, giữ \(Format.spokenDuration(timeline.shortSeconds))", role: .destructive) { sheet = .remove }
        } message: {
            Text("Phần đã bỏ không lấy lại được, kể cả đoạn có bóng mà app không nghe ra. Phút đầu và các số liệu vẫn còn nguyên.")
        }
    }

    /// Nothing may still need the whole film, and only a film in one piece can be shortened safely.
    private var saving: String? {
        guard model.state == .done, let share = timeline.savedShare, let bytes = model.card?.bytes, model.isInOnePiece else { return nil }
        return Format.bytes(Int64(Double(bytes) * share))
    }

    private func hint(_ saving: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Notice(.info, text: "Bật “Chỉ giữ đoạn có bóng” trước khi quay thì buổi như thế này chỉ lưu khoảng \(Format.spokenDuration(timeline.shortSeconds)), nhẹ đi chừng \(saving).")
            Button("Đã hiểu") { model.app.settings.playHintSeen = true }.buttonStyle(.text)
        }
    }
}

private extension ReviewModel {
    var isInOnePiece: Bool { VideoParts.existing(in: app.repository.folder(sessionID)) == [1] }
}
