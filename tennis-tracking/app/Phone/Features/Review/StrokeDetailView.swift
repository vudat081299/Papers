import SwiftUI
import TennisCore

/// One stroke: picture, wrist speed, result, correction. Works through the list it was opened from.
@MainActor
struct StrokeDetailView: View {
    @State private var browser: StrokeBrowser
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?
    @State private var asksToReject = false
    @State private var asksToDeny = false
    @State private var wearer: WearerQuestion?
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, ids: [String], start: String) {
        _browser = State(initialValue: StrokeBrowser(review: model, ids: ids, start: start))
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
            .confirmationDialog("App bám nhầm người?", isPresented: $asksToDeny, titleVisibility: .visible) {
                Button("Chỉ lại tôi") { Task { await denyWearer() } }
            } message: {
                Text("App bỏ chỗ đứng từ lúc này tới cuối buổi, hỏi đâu là bạn rồi tìm lại.")
            }
            .sheet(item: $wearer) { question in
                if let url = model.videoURL { WearerPickView(model: model, url: url, places: [question.time]) }
            }
    }

    private var screen: some View {
        let isFilmed = browser.item.map(model.isFilmed) ?? false
        return ClipScreen(clip, frame: model.frameSeconds, isFilmed: isFilmed) {
            SpeedCurve(curve: curve, clip: isFilmed ? clip : nil)
        } side: {
            VStack(spacing: Space.s) {
                pagerOnPicture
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
            if item.kind != .none {
                outcomes(item, .row)
                OutcomeRuleLine(last: aboutTheCurve)
            }
            CardFrame { StatPart(StrokeFacts.all(item)) }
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
        if item.depth != nil, model.isFilmed(item) {
            Spacer(minLength: Space.l)
            Button("Đây không phải tôi") { asksToDeny = true }.buttonStyle(.text)
        }
    }

    /// The place belongs to somebody else on court.
    private func denyWearer() async {
        guard let time = browser.item?.tVideo else { return }
        wearer = await model.denyWearer(at: time).map(WearerQuestion.init)
    }

    // MARK: Moving on

    private var bottomBar: some View {
        HStack(spacing: Space.s) {
            Button { browser.previous() } label: { Label("Cú trước", systemImage: "chevron.left") }.buttonStyle(.secondary).disabled(!browser.hasPrevious)
            Button { browser.next() } label: {
                HStack(spacing: Space.s) {
                    Text("Cú sau")
                    Image(systemName: "chevron.right").accessibilityHidden(true)
                }
            }
            .buttonStyle(.secondary).disabled(!browser.hasNext)
        }
        .bottomBar()
    }

    private var pagerOnPicture: some View {
        HStack(spacing: 0) {
            PagerButton(.previous, isOnPicture: true) { browser.previous() }.disabled(!browser.hasPrevious)
            Spacer(minLength: 0)
            PagerButton(.next, isOnPicture: true) { browser.next() }.disabled(!browser.hasNext)
        }
    }
}

/// The moment of the video at which the app asks "which one is you?".
private struct WearerQuestion: Identifiable {
    let time: Double
    var id: Double { time }
}
