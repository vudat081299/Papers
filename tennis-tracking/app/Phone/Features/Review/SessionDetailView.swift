import SwiftUI
import TennisCore

@MainActor
struct SessionDetailView: View {
    private enum Part: String, CaseIterable {
        case summary, strokes
        var title: String { self == .strokes ? "Các cú" : "Tổng kết" }
    }

    private enum Sheet: Identifiable {
        case wearer([Double]), calibrate, add, share, export, web, merge, drill, clock, hands, walk(OutcomeWalkView.Purpose)
        var id: String { String(describing: self) }
    }

    @State private var model: ReviewModel
    @State private var part = Part.summary
    @State private var filter = StrokeFilter()
    @State private var picked: Set<String>?
    @State private var sheet: Sheet?
    @State private var asksToDelete = false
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
            .navigationTitle(model.bundle?.info.startedDate.map(Format.day) ?? "Buổi chơi")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { actions }
            .task(id: model.app.analysis.revision) { await model.load() }
            .task { await model.app.analysis.refresh(model.sessionID) }
            .sheet(item: $sheet, content: sheetContent)
            .confirmationDialog("Xoá cả buổi này?", isPresented: $asksToDelete, titleVisibility: .visible) {
                Button("Xoá video, dữ liệu và nhãn", role: .destructive, action: delete)
            } message: {
                Text(card?.hasMotion == false
                     ? "Không lấy lại được. Watch chưa gửi xong dữ liệu của buổi này; phần còn trong Watch phải xoá trên Watch."
                     : "Không lấy lại được. Bản trong Watch, nếu còn, phải xoá trên Watch.")
            }
            .confirmationDialog("Chỉ xoá video?", isPresented: $asksToDeleteVideo, titleVisibility: .visible) {
                Button("Xoá video, giữ số liệu", role: .destructive) {
                    Task {
                        await model.app.deleteVideo(model.sessionID)
                        await model.load()
                    }
                }
            } message: {
                Text("Cú đánh, chỗ đứng và kết quả vẫn còn, vẫn được tính trong mục Trả lời. Bạn không xem lại hình được nữa.")
            }
            .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    private var card: SessionCard? { model.app.sessions?.first { $0.id == model.sessionID } }
    private var partners: [SessionCard] { card.map(model.app.watchPartners) ?? [] }

    // MARK: Content

    @ViewBuilder private var content: some View {
        if model.loadFailed {
            EmptyState("Không đọc được buổi này", text: "Một file trong buổi có thể đã hỏng. Các buổi khác không bị ảnh hưởng.") {
                Button("Thử lại") { Task { await model.load() } }.buttonStyle(.primary)
            }
        } else if model.bundle == nil {
            ProgressView("Đang mở…")
        } else if model.bundle?.strokes == nil {
            ScrollView { banner.padding(Space.l) }
        } else {
            VStack(spacing: 0) {
                partPicker
                switch part {
                case .summary: summary
                case .strokes: strokes
                }
            }
        }
    }

    /// Outside both scroll views, so it stays in place when the part changes.
    private var partPicker: some View {
        Choice("Phần", Part.allCases.map { ($0, $0.title) }, selection: $part)
        .padding(.horizontal, Space.l)
        .padding(.vertical, Space.s)
    }

    private var summary: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                news
                SummaryView(model: model, onNameDrill: { sheet = .drill }, onClock: { sheet = .clock })
            }
            .padding(.horizontal, Space.l)
            .padding(.top, Space.s)
            .padding(.bottom, Space.xl)
        }
    }

    private var strokes: some View {
        List {
            // Borderless: otherwise a tap anywhere in the row presses every plain button in it.
            if let news { news.buttonStyle(.borderless).bareRow(bottom: Space.s) }
            StrokeListSection(model: model, filter: $filter, picked: $picked)
            if !model.rejected.isEmpty { RejectedSection(model: model) }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .safeAreaInset(edge: .bottom) { StrokePickBar(model: model, shown: filter.apply(model.items), picked: $picked) }
    }

    private var news: SessionNews? {
        SessionNews(model, banner: banner, onHands: { sheet = .hands }, onRecord: { sheet = .walk($0) })
    }

    private var banner: AnalysisBanner {
        AnalysisBanner(model: model, onCalibrate: { sheet = .calibrate }, onPickWearer: { sheet = .wearer($0) }, onMatchClock: { sheet = .clock },
                       onMerge: partners.isEmpty ? nil : { sheet = .merge })
    }

    // MARK: Actions

    @ToolbarContentBuilder private var actions: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            if part == .strokes { ReelLink(model: model, items: filter.apply(model.items)) }
        }
        ToolbarItem(placement: .topBarTrailing) {
            Menu("Thêm", systemImage: "ellipsis.circle") {
                Section { corrections }
                Section(card.map { "Dung lượng \(Format.bytes($0.bytes))" } ?? "") {
                    Button("Xuất cho máy tính", systemImage: "desktopcomputer") { sheet = .web }.disabled(model.bundle?.strokes == nil)
                    Button("Gửi cả buổi sang Mac", systemImage: "square.and.arrow.up") { sheet = .share }
                    Button("Lưu vào Tệp", systemImage: "folder") { sheet = .export }
                    // Before that the app still needs the film itself.
                    if model.videoURL != nil, model.state == .done {
                        Button("Chỉ xoá video, giữ số liệu", systemImage: "video.slash") { asksToDeleteVideo = true }
                    }
                    Button("Xoá cả buổi", systemImage: "trash", role: .destructive) { asksToDelete = true }
                }
            }
        }
    }

    @ViewBuilder private var corrections: some View {
        if part == .strokes {
            Button(picked == nil ? "Chọn nhiều cú" : "Thôi chọn nhiều", systemImage: "checkmark.circle") { picked = picked == nil ? [] : nil }
        }
        Button("Thêm cú bị sót", systemImage: "plus") { sheet = .add }
            .disabled(model.videoURL == nil || model.bundle?.strokes == nil || (model.bundle?.sync?.status ?? .failed) == .failed)
        Button("Khớp giờ bằng tay", systemImage: "clock.arrow.2.circlepath") { sheet = .clock }
            .disabled(model.videoURL == nil || model.items.isEmpty)
        Button("Tay cầm vợt, tay đeo Watch", systemImage: "hand.raised") { sheet = .hands }.disabled(model.bundle == nil)
        Button("Đánh dấu lại vạch sân", systemImage: "viewfinder") { sheet = .calibrate }.disabled(model.videoURL == nil)
        Button("Tên bài tập", systemImage: "tag") { sheet = .drill }.disabled(model.bundle == nil)
    }

    private func delete() {
        Task {
            await model.app.delete(model.sessionID)
            dismiss()
        }
    }

    private func merge(_ partner: SessionCard) {
        Task {
            sheet = nil
            if await model.app.merge(video: model.sessionID, intoWatch: partner.id) { onReplaced(partner.id) }
        }
    }

    // MARK: Sheets

    @ViewBuilder private func sheetContent(_ sheet: Sheet) -> some View {
        switch sheet {
        case .wearer(let times):
            if let url = model.videoURL { WearerPickView(model: model, url: url, places: times) }
        case .clock:
            if let url = model.videoURL { ManualClockView(model: model, url: url) }
        case .hands: HandsView(model: model)
        case .walk(let purpose): OutcomeWalkView(model: model, purpose: purpose)
        case .calibrate:
            if let url = model.videoURL { CalibrateVideoView(model: model, url: url) }
        case .add:
            if let url = model.videoURL { AddStrokeView(model: model, url: url) }
        case .share: ShareSheet(item: model.app.repository.folder(model.sessionID)).presentationDetents([.medium, .large])
        case .export: FolderExporter(folder: model.app.repository.folder(model.sessionID))
        case .web: WebExportView(app: model.app, session: model.sessionID)
        case .merge: MergeView(partners: partners, onPick: merge)
        case .drill: DrillEditor(model: model)
        }
    }
}
