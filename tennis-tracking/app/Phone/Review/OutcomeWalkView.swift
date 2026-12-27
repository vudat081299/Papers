import SwiftUI
import TennisCore

/// Goes through strokes without a result: one tap each, and the next clip starts by itself.
@MainActor
struct OutcomeWalkView: View {
    enum Purpose: Hashable, Sendable {
        case forehands, marked, others

        var title: String {
            switch self {
            case .forehands: return "Cú thuận tay"
            case .marked: return "Cú đã đánh dấu"
            case .others: return "Các cú còn lại"
            }
        }
    }

    @State private var model: ReviewModel
    @State private var purpose: Purpose
    /// Fixed when the walk starts, so a recorded stroke can still be gone back to.
    @State private var ids: [String]?
    @State private var index = 0
    @State private var clip: ClipPlayer?
    /// All sessions as they were when the walk started, and the answer then and now.
    @State private var sessions: [SessionRows] = []
    @State private var before: MissReport?
    @State private var report: MissReport?
    @State private var hasUsable = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, purpose: Purpose) {
        _model = State(initialValue: model)
        _purpose = State(initialValue: purpose)
    }

    private var item: StrokeItem? { ids.flatMap { $0.indices.contains(index) ? model.item($0[index]) : nil } }

    var body: some View {
        NavigationStack {
            Group {
                if let ids {
                    if let item { page(item, left: ids.count - index) } else { finished }
                } else if model.loadFailed {
                    ContentUnavailableView("Không đọc được buổi này", systemImage: "exclamationmark.triangle")
                } else {
                    ProgressView("Đang mở…").frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle(purpose.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
        .task { await begin() }
        .onChange(of: index) { show() }
        .task(id: model.rows) { await count() }
        .onDisappear {
            clip?.close()
            clip = nil
        }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    private func page(_ item: StrokeItem, left: Int) -> some View {
        ScrollView {
            VStack(spacing: 16) {
                if let clip, item.tVideo != nil {
                    ClipPlayerView(clip: clip)
                } else {
                    ContentUnavailableView("Không có hình cho cú này", systemImage: "video.slash").frame(height: 200)
                }
                VStack(spacing: 16) {
                    HStack(spacing: 12) {
                        KindBadge(kind: item.kind)
                        VStack(alignment: .leading) {
                            Text(item.kind.title).font(.headline)
                            Text("phút \(Format.clock(item.minute * 60))").font(.subheadline).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Text("Còn \(left) cú").font(.title3.weight(.semibold).monospacedDigit())
                    }
                    .accessibilityElement(children: .combine)
                    OutcomeButtons(selected: item.outcome) { outcome in
                        UISelectionFeedbackGenerator().selectionChanged()
                        Task { await model.setOutcome(outcome, for: item) }
                        next()
                    }
                    HStack {
                        Button("Cú trước", systemImage: "chevron.left") { index -= 1 }.disabled(index == 0)
                        Spacer()
                        Menu("Sai loại cú") {
                            ForEach(StrokeKind.playable.filter { $0 != item.kind }, id: \.self) { kind in
                                Button(kind.title, systemImage: kind.symbol) { change(item, to: kind) }
                            }
                            Button("Không phải cú đánh", systemImage: "nosign", role: .destructive) { change(item, to: nil) }
                        }
                        Spacer()
                        Button("Bỏ qua") { next() }
                    }
                    .frame(minHeight: Theme.minTouch)
                    Text(needText).font(.footnote).foregroundStyle(.secondary).frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.horizontal, 16)
            }
            .padding(.bottom, 24)
        }
    }

    private var finished: some View {
        let others = OutcomeQueue.open(model.rows, among: Set(model.rows.map(\.eventID)))
        return ContentUnavailableView {
            Label(ids?.isEmpty == true ? "Không còn cú nào cần ghi" : "Đã đi hết", systemImage: "checkmark.circle")
        } description: {
            Text(needText)
        } actions: {
            if purpose != .others, !others.isEmpty {
                Button("Ghi tiếp \(others.count) cú khác") { start(.others) }.buttonStyle(.borderedProminent)
            }
            Button("Đóng") { dismiss() }
        }
    }

    private var needText: String {
        guard let report, let before else { return " " }
        guard purpose == .forehands else { return "Kết quả lưu ngay khi bấm." }
        guard hasUsable else {
            return "Các cú này chưa có vị trí trên sân, nên chỉ dùng cho tỷ lệ vào sân, chưa giúp trả lời “hỏng khi nào”."
        }
        return OutcomeQueue.note(report, before: before)
    }

    private func begin() async {
        if model.bundle == nil { await model.load() }
        guard model.bundle != nil, ids == nil else { return }
        if clip == nil, let url = model.videoURL { clip = ClipPlayer(url: url) }
        start(purpose)
        let all = await model.app.allRows()
        before = await Self.compute(all)
        sessions = all
        await count()
    }

    /// Again after every result, because each one can finish a session or tip the share of unclear ones.
    private func count() async {
        guard let place = sessions.firstIndex(where: { $0.info.sessionID == model.sessionID }) else { return }
        sessions[place].rows = model.rows
        let result = await Self.compute(sessions)
        if !Task.isCancelled { report = result }
    }

    nonisolated private static func compute(_ sessions: [SessionRows]) async -> MissReport { MissAnalysis.run(sessions.flatMap(\.rows)) }

    private func start(_ purpose: Purpose) {
        self.purpose = purpose
        let queue: [String]
        switch purpose {
        case .forehands: queue = OutcomeQueue.forehands(model.rows)
        case .marked: queue = OutcomeQueue.open(model.rows, among: Set(model.items.filter(\.isMarked).map(\.id)))
        case .others: queue = OutcomeQueue.open(model.rows, among: Set(model.rows.map(\.eventID)))
        }
        hasUsable = model.rows.contains { $0.outcome == nil && OutcomeQueue.countsForMisses($0) }
        ids = queue
        index = 0
        show()
    }

    private func next() { index += 1 }

    private func change(_ item: StrokeItem, to kind: StrokeKind?) {
        Task {
            if let kind { await model.setKind(kind, for: [item]) } else { await model.reject(item) }
            guard model.error == nil else { return }
            // Nothing is left of a stroke added by hand, so there is nothing to come back to.
            if kind == nil, item.isAdded, let place = ids?.firstIndex(of: item.id) {
                ids?.remove(at: place)
                if place < index { index -= 1 } else { show() }
                return
            }
            // A volley renamed here still belongs to the marked strokes; a forehand walk has no more use for it.
            if purpose == .forehands || kind == nil { next() }
        }
    }

    private func show() {
        guard let time = item?.tVideo, let bundle = model.bundle,
              let range = ClipPlanner.clip(id: "", at: time - model.videoStart, duration: bundle.videoDuration) else {
            clip?.pause()
            return
        }
        clip?.show([range.start...max(range.start, range.end)])
    }
}
