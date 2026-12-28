import SwiftUI
import TennisCore

/// One stroke: picture, wrist speed, result, correction. Works through the list it was opened from.
@MainActor
struct StrokeDetailView: View {
    @State private var browser: StrokeBrowser
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?
    @State private var asksToReject = false
    /// The place belongs to somebody else on court.
    private let onNotMe: ((StrokeItem) -> Void)?
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, ids: [String], start: String, onNotMe: ((StrokeItem) -> Void)? = nil) {
        _browser = State(initialValue: StrokeBrowser(review: model, ids: ids, start: start))
        self.onNotMe = onNotMe
    }

    private var model: ReviewModel { browser.review }

    var body: some View {
        screen
            .navigationTitle("Cú \(browser.index + 1) / \(browser.ids.count)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(.hidden, for: .tabBar)
            .plays(model.videoURL, on: clip)
            .showsStroke(browser.item, of: model, on: clip, curve: $curve)
            .onChange(of: browser.isDone) { dismiss() }
            .sensoryFeedback(.selection, trigger: browser.chosen) { $1 != nil }
            .sensoryFeedback(.success, trigger: browser.isDone)
            .errorAlert("Có lỗi", message: Bindable(model).error)
            .confirmationDialog("Không phải cú đánh?", isPresented: $asksToReject, titleVisibility: .visible) {
                Button("Bỏ khỏi danh sách", role: .destructive) { Task { await browser.reject() } }
            } message: {
                Text("Bạn có thể lấy lại trong mục Nhịp bị loại.")
            }
    }

    private var screen: some View {
        let isFilmed = browser.item.map(model.isFilmed) ?? false
        return ClipScreen(clip, frame: model.frameSeconds, isFilmed: isFilmed) {
            SpeedCurve(curve: curve, clip: isFilmed ? clip : nil)
        } side: {
            VStack(spacing: Space.s) {
                pager(isOnPicture: true)
                if let item = browser.item, item.kind != .none { outcomes(item, .column) }
            }
            .frame(width: 116)
        } details: { _ in
            ScrollView { if let item = browser.item { details(item).padding(Space.l) } }
                .safeAreaInset(edge: .bottom, spacing: 0) { bottomBar }
        }
    }

    // MARK: Details

    private func details(_ item: StrokeItem) -> some View {
        VStack(alignment: .leading, spacing: Space.l) {
            StrokeHeading(item: item, detail: item.namedBy) {
                if isNamed(item) { KindMenu(title: "Sửa loại", current: item.kind) { kind in Task { await browser.rename(kind) } } }
            }
            if !isNamed(item) { naming(item) }
            StrokeFactRow(facts: StrokeFact.all(item))
            if item.kind != .none {
                outcomes(item, .row)
                OutcomeRuleLine(last: aboutTheCurve)
            }
            corrections(item)
        }
    }

    private func isNamed(_ item: StrokeItem) -> Bool { item.kind != .none && item.kind != .unknown }

    private func naming(_ item: StrokeItem) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(item.kind == .none ? "Thật ra là cú đánh? Chọn loại để lấy lại." : "Cú này là loại gì?").font(.subheadline.weight(.semibold))
            KindChips { kind in Task { await browser.rename(kind) } }
        }
    }

    private func outcomes(_ item: StrokeItem, _ arrangement: OutcomeButtons.Arrangement) -> some View {
        OutcomeButtons(arrangement: arrangement, selected: browser.chosen ?? item.outcome) { outcome in Task { await browser.choose(outcome) } }
    }

    private var aboutTheCurve: String {
        model.bundle?.info.measuresSwing == false ? HandText.noSwingSpeed : "Đường cong là tốc độ xoay cổ tay, không phải tốc độ bóng."
    }

    /// Two ways to say that the app is wrong; next to each other when they fit.
    private func corrections(_ item: StrokeItem) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack { correctionButtons(item) }
            VStack(alignment: .leading, spacing: 0) { correctionButtons(item) }
        }
    }

    @ViewBuilder private func correctionButtons(_ item: StrokeItem) -> some View {
        if item.kind != .none {
            Button("Không phải cú đánh") { asksToReject = true }.buttonStyle(.text(Palette.danger))
        }
        if let onNotMe, item.depth != nil {
            Spacer(minLength: Space.l)
            Button("Đây không phải tôi") { onNotMe(item) }.buttonStyle(.text)
        }
    }

    // MARK: Moving on

    private var bottomBar: some View {
        pager(isOnPicture: false)
            .padding(.horizontal, Space.l)
            .padding(.vertical, Space.xs)
            .background(Palette.surface.ignoresSafeArea(edges: .bottom))
    }

    private func pager(isOnPicture: Bool) -> some View {
        HStack(spacing: 0) {
            PagerButton(.previous, isOnPicture: isOnPicture) { browser.previous() }.disabled(!browser.hasPrevious)
            Spacer(minLength: 0)
            PagerButton(.next, isOnPicture: isOnPicture) { browser.next() }.disabled(!browser.hasNext)
        }
    }
}
