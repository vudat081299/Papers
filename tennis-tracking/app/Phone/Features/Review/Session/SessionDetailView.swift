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
    @State private var asksToReplaceWeb = false
    private let onGone: () -> Void
    private let onReplaced: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    /// `onGone`: a copy of the web is not there any more, so this page and all behind it have to close. `onReplaced` receives the new id when this recording is joined with another.
    init(app: AppModel, sessionID: String, onGone: @escaping () -> Void = {}, onReplaced: @escaping (String) -> Void) {
        _model = State(initialValue: ReviewModel(app: app, sessionID: sessionID))
        self.onGone = onGone
        self.onReplaced = onReplaced
    }

    // In three steps: one long chain takes the compiler too long.
    var body: some View {
        asking
            .task(id: model.app.analysis.revision) { await model.load() }
            .task { if model.card?.isCopy != true { await model.app.analysis.refresh(model.sessionID) } }
            // The Watch's own recording came while this one was on screen, and the two were joined.
            .onChange(of: model.app.replaced[model.sessionID], initial: true) { if let id = $1 { onReplaced(id) } }
            // Put away here, or deleted on the web page while it was on screen.
            .onChange(of: model.card) { if $0?.isCopy == true, $1 == nil { close() } }
            .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    private var page: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .screenBackground()
            .tint(Palette.accent)
            .nightNavigation(model.bundle?.info.startedDate.map(Format.day) ?? "Buổi chơi")
            .toolbar { ToolbarItem(placement: .topBarTrailing) { menu } }
            .navigationDestination(item: $route, destination: destination)
            .sheet(item: $sheet, content: sheetContent)
    }

    private var asking: some View {
        page
            .carriesOut($request, for: model, onReplaced: onReplaced)
            .asksToDelete($deleting, cloud: model.app.cloud) { delete($0) }
            .confirmationDialog("Chỉ xoá video?", isPresented: $asksToDeleteVideo, titleVisibility: .visible) {
                Button("Xoá video, giữ số liệu", role: .destructive, action: deleteVideo)
            } message: {
                Text(DeletionWarning.video(model.state, isFilmOnly: isFilmOnly, open: model.items.filter(\.isToRecord).count))
            }
            .confirmationDialog("Thay bản trên web?", isPresented: $asksToReplaceWeb, titleVisibility: .visible) {
                Button("Thay bằng bản ở máy này", role: .destructive, action: sendAgain)
            } message: {
                Text("Bản trên web có chỗ đứng và tốc độ chạy đo từ video. Bản ở máy này không có. Thay rồi thì không lấy lại được.")
            }
    }

    private func close() {
        (route, sheet, deleting) = (nil, nil, nil)
        onGone()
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
            if model.isReadOnly {
                Button("Mở Tennis Dashboard", systemImage: "safari") { openURL(CloudConfig.dashboard) }
            } else {
                Section { corrections }
                Section(model.card.map { "Dung lượng \(Format.bytes($0.bytes))" } ?? "") { files }
            }
            if let card = model.card { Button(card.removal, systemImage: card.removalSymbol, role: .destructive) { deleting = card } }
        } label: { BarIcon("ellipsis") }
            .accessibilityLabel("Thêm")
    }

    @ViewBuilder private var files: some View {
        Button("Xuất cho máy tính", systemImage: "desktopcomputer") { sheet = .web }.disabled(!hasNumbers)
        switch model.app.cloud.standings[model.sessionID] {
        case .removed: Button("Gửi lại lên web", systemImage: "icloud.and.arrow.up", action: sendAgain)
        case .fuller: Button("Thay bằng bản ở máy này", systemImage: "icloud.and.arrow.up") { asksToReplaceWeb = true }
        default: EmptyView()
        }
        Button("Gửi cả buổi sang Mac", systemImage: "square.and.arrow.up") { sheet = .share }
        Button("Lưu vào Tệp", systemImage: "folder") { sheet = .export }
        if model.canDeleteVideo(model.state) {
            Button("Chỉ xoá video, giữ số liệu", systemImage: "video.slash") { asksToDeleteVideo = true }
        }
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

    private func delete(_ card: SessionCard) {
        Task {
            await model.app.remove(card)
            // The page of a copy closes by itself once the copy is gone.
            if !card.isCopy { dismiss() }
        }
    }

    private func sendAgain() { Task { await model.app.cloud.restore(model.sessionID) } }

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
