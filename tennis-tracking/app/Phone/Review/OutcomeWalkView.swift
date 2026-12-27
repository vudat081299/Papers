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
    /// The answer over all sessions as it stood when the walk started.
    @State private var report: MissReport?
    @State private var usableAtStart: Set<String> = []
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
        guard let report else { return " " }
        guard purpose == .forehands else { return "Kết quả lưu ngay khi bấm." }
        guard !usableAtStart.isEmpty else {
            return "Các cú này chưa có vị trí trên sân, nên chỉ dùng cho tỷ lệ vào sân, chưa giúp trả lời “hỏng khi nào”."
        }
        let done = model.rows.filter { usableAtStart.contains($0.eventID) && $0.outcome?.isMiss != nil }.count
        let needed = max(0, OutcomeQueue.needed(report) - done)
        if needed == 0 { return "Đã đủ cú để app tính câu trả lời “hỏng khi nào”. Xem ở mục Trả lời." }
        return "Cần thêm ít nhất \(needed) cú thuận tay rõ kết quả thì app mới tính “hỏng khi nào”" + (report.verdict == .notEnough ? "." : " lần tiếp theo.")
    }

    private func begin() async {
        if model.bundle == nil { await model.load() }
        guard model.bundle != nil, ids == nil else { return }
        if clip == nil, let url = model.videoURL { clip = ClipPlayer(url: url) }
        start(purpose)
        let sessions = await model.app.allRows()
        report = await Self.compute(sessions)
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
        usableAtStart = Set(model.rows.filter { $0.outcome == nil && OutcomeQueue.countsForMisses($0) }.map(\.eventID))
        ids = queue
        index = 0
        show()
    }

    private func next() { index += 1 }

    private func change(_ item: StrokeItem, to kind: StrokeKind?) {
        Task {
            if let kind { await model.setKind(kind, for: [item]) } else { await model.reject(item) }
            // A volley renamed here still belongs to the marked strokes; a forehand walk has no more use for it.
            if model.error == nil, purpose == .forehands || kind == nil { next() }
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
