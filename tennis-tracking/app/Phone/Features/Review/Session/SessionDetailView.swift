import SwiftUI
import TennisCore

/// The page of one session with its menu, and the screens behind both.
@MainActor
struct SessionDetailView: View {
    private enum Sheet: Identifiable {
        case add, share, export, web, drill, hands, walk(OutcomeWalkView.Purpose)
        var id: String { String(describing: self) }
    }

    @State private var model: ReviewModel
    @State private var route: SessionRoute?
    @State private var request: AnalysisRequest?
    @State private var sheet: Sheet?
    @State private var deleting: SessionCard?
    @State private var asksToDeleteVideo = false
    private let onReplaced: (String) -> Void
    @Environment(\.dismiss) private var dismiss

    /// `onReplaced` receives the new id when this recording is joined with another.
    init(app: AppModel, sessionID: String, onReplaced: @escaping (String) -> Void) {
        _model = State(initialValue: ReviewModel(app: app, sessionID: sessionID))
        self.onReplaced = onReplaced
    }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .screenBackground()
            .tint(Palette.accent)
            .nightNavigation(model.bundle?.info.startedDate.map(Format.day) ?? "Buổi chơi")
            .toolbar { ToolbarItem(placement: .topBarTrailing) { menu } }
            .task(id: model.app.analysis.revision) { await model.load() }
            .task { await model.app.analysis.refresh(model.sessionID) }
            .navigationDestination(item: $route, destination: destination)
            .sheet(item: $sheet, content: sheetContent)
            .carriesOut($request, for: model, onReplaced: onReplaced)
            .asksToDelete($deleting) { _ in delete() }
            .confirmationDialog("Chỉ xoá video?", isPresented: $asksToDeleteVideo, titleVisibility: .visible) {
                Button("Xoá video, giữ số liệu", role: .destructive, action: deleteVideo)
            } message: {
                let open = model.items.filter(\.isToRecord).count
                Text(isFilmOnly ? "App vẫn nhớ lúc nào có bóng. Bạn không xem lại hình được nữa." : "Cú đánh, chỗ đứng và kết quả vẫn còn, vẫn được tính trong mục Trả lời. Bạn không xem lại hình được nữa."
                     + (open == 0 ? "" : " Còn \(open) cú chưa chấm, xoá rồi thì không xem lại để chấm được."))
            }
            .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    // MARK: Content

    @ViewBuilder private var content: some View {
        if model.loadFailed {
            EmptyState("Không đọc được buổi này", text: "Một file trong buổi có thể đã hỏng. Các buổi khác không bị ảnh hưởng.") {
                Button("Thử lại") { Task { await model.load() } }.buttonStyle(.onNight)
            }
            .nightScreen()
        } else if let bundle = model.bundle, bundle.strokes != nil {
            SessionPage(model: model, bundle: bundle, onOpen: { route = $0 }, onRecord: { sheet = .walk($0) }, onRequest: { request = $0 },
                        onHands: { sheet = .hands }, onNameDrill: { sheet = .drill })
        } else if let bundle = model.bundle, bundle.isFilmOnly, bundle.plays != nil || model.state == .done {
            FilmOnlyPage(model: model, timeline: model.plays, onOpen: { route = $0 }, onRequest: { request = $0 })
        } else if model.bundle != nil, let story = model.story {
            HeroPage {
                VStack(spacing: Space.l) {
                    Text(story.title).font(.title.bold()).multilineTextAlignment(.center).accessibilityAddTraits(.isHeader).padding(.horizontal, Space.page)
                    AnalysisRing(story: story, minutes: nil)
                }
                .padding(.top, Space.s)
            } content: {
                AnalysisPage(story: story, toRecord: 0, onRequest: { request = $0 }, onRecord: {})
            }
        } else {
            LoadingTop("Đang mở…")
        }
    }

    @ViewBuilder private func destination(_ route: SessionRoute) -> some View {
        switch route {
        case .strokes(let title, let filter): StrokeListView(title: title, model: model, filter: filter)
        case .stroke(let id, let ids): StrokeDetailView(model: model, ids: ids, start: id)
        case .reel(let ids): ReelView(model: model, items: ids.compactMap(model.item))
        case .rejected: RejectedView(model: model)
        case .plays(let start): if let plays = model.plays { PlaysView(model: model, timeline: plays, start: start) }
        case .health: HealthView(app: model.app, session: model.sessionID)
        case .quality:
            if let bundle = model.bundle { DataQualityView(quality: DataQuality(bundle), onClock: model.videoURL == nil ? nil : { request = .matchClock }) }
        }
    }

    // MARK: Menu

    private var menu: some View {
        Menu {
            Section { corrections }
            Section(model.card.map { "Dung lượng \(Format.bytes($0.bytes))" } ?? "") {
                Button("Xuất cho máy tính", systemImage: "desktopcomputer") { sheet = .web }.disabled(!hasNumbers)
                if model.app.cloud.standings[model.sessionID] == .removed {
                    Button("Gửi lại lên web", systemImage: "icloud.and.arrow.up") { Task { await model.app.cloud.restore(model.sessionID) } }
                }
                Button("Gửi cả buổi sang Mac", systemImage: "square.and.arrow.up") { sheet = .share }
                Button("Lưu vào Tệp", systemImage: "folder") { sheet = .export }
                // Before that the app still needs the film itself.
                if model.videoURL != nil, model.state == .done {
                    Button("Chỉ xoá video, giữ số liệu", systemImage: "video.slash") { asksToDeleteVideo = true }
                }
                Button("Xoá cả buổi", systemImage: "trash", role: .destructive) { deleting = model.card }
            }
        } label: { BarIcon("ellipsis") }
            .accessibilityLabel("Thêm")
    }

    private var hasNumbers: Bool { model.bundle?.strokes != nil || (isFilmOnly && model.bundle?.plays != nil) }
    private var isFilmOnly: Bool { model.bundle?.isFilmOnly == true }

    @ViewBuilder private var corrections: some View {
        // The others are about strokes.
        if !isFilmOnly { strokeCorrections }
        Button("Tên bài tập", systemImage: "tag") { sheet = .drill }.disabled(model.bundle == nil)
    }

    @ViewBuilder private var strokeCorrections: some View {
        Button("Thêm cú bị sót", systemImage: "plus") { sheet = .add }
            .disabled(model.videoURL == nil || model.bundle?.strokes == nil || (model.bundle?.sync?.status ?? .failed) == .failed)
        Button("Khớp giờ bằng tay", systemImage: "clock.arrow.2.circlepath") { request = .matchClock }
            .disabled(model.videoURL == nil || model.items.isEmpty)
        Button("Tay cầm vợt, tay đeo Watch", systemImage: "hand.raised") { sheet = .hands }.disabled(model.bundle == nil)
        Button("Đánh dấu lại vạch sân", systemImage: "viewfinder") { request = .calibrate }.disabled(model.videoURL == nil)
    }

    private func delete() {
        Task {
            await model.app.delete(model.sessionID)
            dismiss()
        }
    }

    private func deleteVideo() {
        Task {
            await model.app.deleteVideo(model.sessionID)
            await model.load()
        }
    }

    @ViewBuilder private func sheetContent(_ sheet: Sheet) -> some View {
        switch sheet {
        case .hands: HandsView(model: model)
        case .walk(let purpose): OutcomeWalkView(model: model, purpose: purpose)
        case .add: if let url = model.videoURL { AddStrokeView(model: model, url: url) }
        case .share: ShareSheet(item: model.app.repository.folder(model.sessionID)).presentationDetents([.medium, .large])
        case .export: FolderExporter(folder: model.app.repository.folder(model.sessionID))
        case .web: WebExportView(app: model.app, session: model.sessionID)
        case .drill: DrillEditor(model: model)
        }
    }
}
