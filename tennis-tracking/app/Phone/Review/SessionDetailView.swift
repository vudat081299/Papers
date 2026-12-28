import SwiftUI
import TennisCore

@MainActor
struct SessionDetailView: View {
    private enum Part: String, CaseIterable {
        case strokes, summary
        var title: String { self == .strokes ? "Các cú" : "Tổng kết" }
    }

    private enum Sheet: Identifiable {
        case wearer([Double]), calibrate, add, share, export, web, merge, drill, clock, hands, walk(OutcomeWalkView.Purpose)
        var id: String { String(describing: self) }
    }

    @State private var model: ReviewModel
    @State private var part = Part.strokes
    @State private var filter = StrokeFilter()
    @State private var picked: Set<String>?
    @State private var sheet: Sheet?
    @State private var asksToDelete = false
    @State private var drill = ""
    private let onReplaced: (String) -> Void
    @Environment(\.dismiss) private var dismiss

    /// `onReplaced` receives the new id when this recording is joined with another.
    init(app: AppModel, sessionID: String, onReplaced: @escaping (String) -> Void) {
        _model = State(initialValue: ReviewModel(app: app, sessionID: sessionID))
        self.onReplaced = onReplaced
    }

    var body: some View {
        content
            .navigationTitle(model.bundle?.info.startedDate.map(Format.day) ?? "Buổi chơi")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { actions }
            .task(id: model.app.analysis.revision) { await model.load() }
            .task { await model.app.analysis.refresh(model.sessionID) }
            .sheet(item: $sheet, content: sheetContent)
            .confirmationDialog("Xoá cả buổi này?", isPresented: $asksToDelete, titleVisibility: .visible) {
                Button("Xoá video, dữ liệu và nhãn", role: .destructive) {
                    Task {
                        await model.app.delete(model.sessionID)
                        dismiss()
                    }
                }
            } message: {
                Text(card?.hasMotion == false
                     ? "Không lấy lại được. Watch chưa gửi xong dữ liệu của buổi này; phần còn trong Watch phải xoá trên Watch."
                     : "Không lấy lại được. Bản trong Watch, nếu còn, phải xoá trên Watch.")
            }
            .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    private var card: SessionCard? { model.app.sessions?.first { $0.id == model.sessionID } }

    @ViewBuilder private var content: some View {
        if model.loadFailed {
            ContentUnavailableView {
                Label("Không đọc được buổi này", systemImage: "exclamationmark.triangle")
            } description: {
                Text("Một file trong buổi có thể đã hỏng. Các buổi khác không bị ảnh hưởng.")
            } actions: {
                Button("Thử lại") { Task { await model.load() } }.buttonStyle(.borderedProminent)
            }
        } else if model.bundle == nil {
            ProgressView("Đang mở…")
        } else if model.bundle?.strokes == nil {
            ScrollView { banner.padding(16) }.background(Color(.systemGroupedBackground))
        } else {
            switch part {
            case .strokes:
                List {
                    // Borderless: otherwise a tap anywhere in a list row presses every plain button in it.
                    Section { header.buttonStyle(.borderless) }.listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                    StrokeListSection(model: model, filter: $filter, picked: $picked)
                    if !model.rejected.isEmpty { rejected }
                }
                .safeAreaInset(edge: .bottom) { StrokePickBar(model: model, shown: filter.apply(model.items), picked: $picked) }
            case .summary:
                ScrollView {
                    VStack(spacing: 16) {
                        header
                        SummaryView(model: model) { sheet = .hands }
                    }
                    .padding(16)
                }
                .background(Color(.systemGroupedBackground))
            }
        }
    }

    private var header: some View {
        VStack(spacing: 12) {
            Picker("Phần", selection: $part) {
                ForEach(Part.allCases, id: \.self) { Text($0.title).tag($0) }
            }
            .pickerStyle(.segmented)
            banner
            if model.bundle?.sync?.status == .unverified {
                Notice(level: .warning, text: "Giờ hai máy đã khớp nhưng chưa được kiểm. Hãy mở 3 cú, ở đầu, giữa và cuối buổi: lúc vung nhanh nhất trong hình phải trùng đỉnh của đường tốc độ. Nếu lệch, hãy khớp giờ bằng tay.")
                Button("Khớp giờ bằng tay", systemImage: "clock.arrow.2.circlepath") { sheet = .clock }.frame(minHeight: Theme.minTouch)
            }
            if HandCheck.looksSwapped(model.items) {
                Notice(level: .warning, text: "Bạn đã đổi nhiều cú thuận tay thành trái tay hoặc ngược lại. Có thể buổi này khai nhầm tay cầm vợt.")
                Button("Kiểm tra tay cầm vợt", systemImage: "hand.raised") { sheet = .hands }.frame(minHeight: Theme.minTouch)
            }
            walks
        }
    }

    /// Recording results is most of the work, so the shortest ways through it come first.
    @ViewBuilder private var walks: some View {
        let forehands = OutcomeQueue.forehands(model.rows).count
        let marked = model.items.filter { $0.isMarked && $0.outcome == nil }.count
        if forehands > 0, model.bundle?.hasClips == true {
            Button("Ghi kết quả \(forehands) cú thuận tay") { sheet = .walk(.forehands) }.buttonStyle(.primary)
        }
        if marked > 0 {
            Button("Ghi kết quả \(marked) cú đã đánh dấu", systemImage: "flag.fill") { sheet = .walk(.marked) }.frame(minHeight: Theme.minTouch)
        }
    }

    private var banner: some View {
        AnalysisBanner(model: model, onCalibrate: { sheet = .calibrate }, onPickWearer: { sheet = .wearer($0) }, onMatchClock: { sheet = .clock },
                       onMerge: partners.isEmpty ? nil : { sheet = .merge })
    }

    private var partners: [SessionCard] { card.map(model.app.watchPartners) ?? [] }

    private var rejected: some View {
        Section {
            NavigationLink {
                List(model.rejected) { item in
                    NavigationLink {
                        StrokeDetailView(model: model, ids: model.rejected.map(\.id), start: item.id)
                    } label: {
                        StrokeRow(item: item)
                    }
                }
                .navigationTitle("Nhịp bị loại")
            } label: {
                LabeledContent("Nhịp bị loại", value: "\(model.rejected.count)").frame(minHeight: Theme.minTouch)
            }
        } footer: {
            Text("Những lần xoay cổ tay mà app hoặc bạn cho là không phải cú đánh. Mở ra và chọn loại để lấy lại.")
        }
    }

    @ToolbarContentBuilder private var actions: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            if part == .strokes { ReelLink(model: model, items: filter.apply(model.items)) }
        }
        ToolbarItem(placement: .topBarTrailing) {
            Menu("Thêm", systemImage: "ellipsis.circle") {
                Button("Thêm cú bị sót", systemImage: "plus") { sheet = .add }
                    .disabled(model.videoURL == nil || model.bundle?.strokes == nil || (model.bundle?.sync?.status ?? .failed) == .failed)
                Button("Khớp giờ bằng tay", systemImage: "clock.arrow.2.circlepath") { sheet = .clock }
                    .disabled(model.videoURL == nil || model.items.isEmpty)
                Button("Tay cầm vợt, tay đeo Watch", systemImage: "hand.raised") { sheet = .hands }.disabled(model.bundle == nil)
                Button("Đánh dấu lại vạch sân", systemImage: "viewfinder") { sheet = .calibrate }.disabled(model.videoURL == nil)
                Button("Tên bài tập", systemImage: "tag") {
                    drill = model.bundle?.info.drill ?? ""
                    sheet = .drill
                }
                Divider()
                Group {
                    Button("Xuất cho máy tính", systemImage: "desktopcomputer") { sheet = .web }.disabled(model.bundle?.strokes == nil)
                    Button("Gửi cả buổi sang Mac", systemImage: "square.and.arrow.up") { sheet = .share }
                    Button("Lưu vào Tệp", systemImage: "folder") { sheet = .export }
                }
                Divider()
                Button("Xoá cả buổi", systemImage: "trash", role: .destructive) { asksToDelete = true }
            }
        }
    }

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
        case .drill: drillEditor
        }
    }

    private var drillEditor: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Ví dụ: thuận tay chéo sân", text: $drill)
                } footer: {
                    Text("Các buổi cùng tên bài tập được gộp lại để xem cuối buổi có hỏng nhiều hơn không.")
                }
            }
            .navigationTitle("Tên bài tập")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { sheet = nil } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Lưu") {
                        Task {
                            await model.app.setDrill(drill, session: model.sessionID)
                            await model.load()
                            sheet = nil
                        }
                    }
                }
            }
        }
        .presentationDetents([.medium])
    }

    private func merge(_ partner: SessionCard) {
        Task {
            sheet = nil
            if await model.app.merge(video: model.sessionID, intoWatch: partner.id) { onReplaced(partner.id) }
        }
    }
}

@MainActor
struct MergeView: View {
    let partners: [SessionCard]
    let onPick: (SessionCard) -> Void
    @State private var chosen: SessionCard?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List(partners) { card in
                Button { chosen = card } label: {
                    VStack(alignment: .leading) {
                        Text("Watch bắt đầu lúc \(Format.time(card.date))").foregroundStyle(Color.primary)
                        Text(card.strokeCount.map { "\($0) cú" } ?? "Chưa phân tích").font(.footnote).foregroundStyle(Color.secondary)
                    }
                    .frame(minHeight: Theme.minTouch)
                }
            }
            .navigationTitle("Chọn bản ghi Watch")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } } }
            .confirmationDialog("Ghép hai bản ghi?", isPresented: Binding(get: { chosen != nil }, set: { if !$0 { chosen = nil } }), titleVisibility: .visible) {
                Button("Ghép") { if let chosen { onPick(chosen) } }
            } message: {
                Text("Chỉ ghép khi cả hai cùng một buổi. Ghép rồi thì không tách lại được.")
            }
        }
    }
}
