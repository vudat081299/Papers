import SwiftUI
import TennisCore

/// Makes the video and hands it to the share sheet. Closing the screen stops the work and removes the file.
@MainActor
struct PlayExportView: View {
    let export: PlayExport
    let url: URL
    @State private var work = LongWork<URL>()
    @State private var printsTime: Bool
    @State private var isSharing = false
    @State private var folder = FileManager.default.temporaryDirectory.appendingPathComponent("PlayExport-" + UUID().uuidString, isDirectory: true)
    @Environment(\.dismiss) private var dismiss

    init(export: PlayExport, url: URL) {
        self.export = export
        self.url = url
        _printsTime = State(initialValue: export.printsTimeAtFirst)
    }

    var body: some View {
        NavigationStack {
            FilmWorkPage(title: export.title, detail: "Dài \(Format.exactDuration(export.seconds))", phase: work.phase, doneTitle: "Video đã sẵn sàng",
                         onStart: start) {
                PlayStrip(timeline: export.timeline, current: export.play)
            } options: {
                Toggle("In giờ lên hình", isOn: $printsTime).font(.headline).switchLook()
                Text(printsTime ? "Góc dưới có giờ và phút của buổi chơi. App phải nén lại video, nên lâu hơn nhiều." : "App chép nguyên hình, không nén lại, nên nhanh.")
                    .smallPrint()
            } done: {
                Text("Video chưa được lưu. Bấm nút dưới để lưu vào Ảnh hoặc gửi đi.").font(.subheadline)
                Button("Gửi hoặc lưu video") { isSharing = true }.buttonStyle(.primary)
            }
            .nightNavigation("Xuất video")
            .toolbar { ToolbarItem(placement: .topBarLeading) { Button(work.isRunning ? "Huỷ" : "Đóng") { dismiss() }.tint(Palette.onNight) } }
        }
        .filmWorkSheet()
        .interactiveDismissDisabled(work.isRunning)
        .sheet(isPresented: $isSharing) { if let file = work.output { ShareSheet(item: file).presentationDetents([.medium, .large]) } }
        .onDisappear {
            work.cancel()
            try? FileManager.default.removeItem(at: folder)
        }
    }

    private func start() {
        let (exporter, folder) = (PlayExporter(export: export, source: url, printsTime: printsTime), folder)
        work.start { error in
            FilmProblem(text: isDiskFull(error) ? "iPhone hết bộ nhớ nên chưa tạo được video. Hãy xoá bớt rồi thử lại." : "Chưa tạo được video. Buổi chơi vẫn còn nguyên; hãy thử lại.")
        } _: { progress in
            do { return try await exporter.write(into: folder, progress: progress) } catch {
                try? FileManager.default.removeItem(at: folder)
                throw error
            }
        }
    }
}

/// A film being worked on: what will come out, how far it is, and what to do then. The picture of it stays through all of that.
@MainActor
struct FilmWorkPage<Picture: View, Options: View, Done: View>: View {
    let title: String
    let detail: String
    let share: Double?
    let failure: FilmProblem?
    let isDone: Bool
    let doneTitle: String
    let onStart: () -> Void
    private let picture: Picture
    private let options: Options
    private let done: Done
    @Environment(\.dismiss) private var dismiss

    init<Output>(title: String, detail: String, phase: LongWork<Output>.Phase, doneTitle: String, onStart: @escaping () -> Void,
                 @ViewBuilder picture: () -> Picture, @ViewBuilder options: () -> Options, @ViewBuilder done: () -> Done) {
        self.title = title
        self.detail = detail
        self.doneTitle = doneTitle
        self.onStart = onStart
        self.picture = picture()
        self.options = options()
        self.done = done()
        switch phase {
        case .idle: (share, failure, isDone) = (nil, nil, false)
        case .running(let part): (share, failure, isDone) = (part, nil, false)
        case .failed(let problem): (share, failure, isDone) = (nil, problem, false)
        case .done: (share, failure, isDone) = (nil, nil, true)
        }
    }

    var body: some View {
        HeroPage {
            VStack(alignment: .leading, spacing: Space.l) {
                HeroTitle(title, isDone ? doneTitle : share.map(Format.percent) ?? detail)
                if let share { ProgressView(value: share).tint(Palette.onNight) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Space.page).padding(.top, Space.s)
        } content: {
            PagePart(isFirst: true) {
                picture
                if isDone {
                    done
                } else if share != nil {
                    Text("Giữ app mở tới khi xong.").font(.subheadline)
                } else if let failure, !failure.canRetry {
                    Notice(.error, text: failure.text)
                    Button("Đóng") { dismiss() }.buttonStyle(.primary)
                } else {
                    if let failure { Notice(.error, text: failure.text) }
                    options
                    Button(failure == nil ? "Bắt đầu" : "Thử lại", action: onStart).buttonStyle(.primary)
                }
            }
        }
        .tint(Palette.accent)
    }
}

private struct FilmWorkSheet: ViewModifier {
    @Environment(\.dynamicTypeSize) private var typeSize

    func body(content: Content) -> some View {
        // Large text needs the whole screen.
        content.presentationDetents(typeSize >= .xxxLarge ? [.large] : [.height(500), .large])
    }
}

extension View {
    /// As high as a `FilmWorkPage` is: the session stays in sight behind it.
    func filmWorkSheet() -> some View { modifier(FilmWorkSheet()) }
}
