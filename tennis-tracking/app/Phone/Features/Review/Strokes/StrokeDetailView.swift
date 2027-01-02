import SwiftUI
import TennisCore

/// One stroke: the picture, close on the player, and the page about it. Goes through the list it was opened from.
@MainActor
struct StrokeDetailView: View {
    private enum Question: Identifiable {
        case edit, rules, wearer(at: Double)
        var id: String { String(describing: self) }
    }

    @State private var browser: StrokeBrowser
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?
    @State private var framing = PictureFraming.whole
    @State private var question: Question?
    @State private var asksToReject = false
    @State private var asksToDeny = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, ids: [String], start: String) {
        _browser = State(initialValue: StrokeBrowser(review: model, ids: ids, start: start))
    }

    private var model: ReviewModel { browser.review }

    var body: some View {
        screen
            .nightNavigation(browser.title, band: isFilmed ? Palette.scrim : Palette.nightEdge)
            .toolbar { if !model.isReadOnly { ToolbarItem(placement: .topBarTrailing) { menu } } }
            .toolbar(.hidden, for: .tabBar)
            .plays(model.videoURL, on: clip)
            .showsStroke(browser.item, of: model, on: clip, curve: $curve)
            .onChange(of: browser.item?.id, initial: true) { framing = browser.item.flatMap(model.playerFocus) == nil ? .whole : .close }
            .onChange(of: browser.isDone) { dismiss() }
            .sensoryFeedback(.selection, trigger: browser.chosen) { $1 != nil }
            .sensoryFeedback(.success, trigger: browser.isDone)
            .errorAlert("Có lỗi", message: Bindable(model).error)
            .confirmationDialog("Không phải cú đánh?", isPresented: $asksToReject, titleVisibility: .visible) {
                Button("Bỏ khỏi danh sách", role: .destructive) { Task { await browser.reject() } }
            } message: {
                Text(browser.item?.isAdded == true ? "Cú này do bạn thêm nên bỏ là mất hẳn." : "Bạn có thể lấy lại trong mục Nhịp bị loại.")
            }
            .confirmationDialog("App bám nhầm người?", isPresented: $asksToDeny, titleVisibility: .visible) {
                Button("Chỉ lại tôi") { Task { await denyWearer() } }
            } message: {
                Text("App bỏ chỗ đứng từ lúc này tới cuối buổi, hỏi đâu là bạn rồi tìm lại.")
            }
            .sheet(item: $question, content: sheet)
    }

    private var isFilmed: Bool { browser.item?.isFilmed == true }

    private var screen: some View {
        ClipScreen(clip, frame: model.frameSeconds, picture: isFilmed ? .short : .missing, focus: browser.item.flatMap(model.playerFocus),
                   moment: model.moment(on: clip, curve: curve), framing: $framing) {
            if isFilmed {
                SpeedCurve(curve: curve, clip: clip)
            } else {
                VStack(alignment: .leading, spacing: Space.s) {
                    SpeedCurve(curve: curve).frame(height: 120)
                    SwingCompanyLegend(company: curve?.company)
                }
            }
        } side: {
            VStack(spacing: Space.s) {
                if let item = browser.item, item.kind != .none, !model.isReadOnly {
                    OutcomeButtons(arrangement: .column, selected: browser.chosen ?? item.outcome, onTap: choose)
                }
                HStack(spacing: Space.s) {
                    arrow("chevron.left", "Cú trước", -1)
                    arrow("chevron.right", "Cú sau", 1)
                }
            }
            .frame(width: 124)
        } page: {
            ScrollView { if let item = browser.item { page(item) } }
                .safeAreaInset(edge: .bottom, spacing: 0) { strip }
        }
    }

    private func page(_ item: StrokeItem) -> some View {
        StrokePage(item: item, facts: StrokeFacts(item, among: model.items, peers: curve?.company?.peers, isReadOnly: model.isReadOnly), chosen: browser.chosen, curve: curve, clip: isFilmed ? clip : nil,
                   aboutTheCurve: aboutTheCurve, isReadOnly: model.isReadOnly, clashes: model.clashes(of: item),
                   onResult: choose, onKind: rename, onEdit: { question = .edit }, onSettle: { clash, keepsCurrent in Task { await model.settle(clash, keepsCurrent: keepsCurrent) } })
    }

    private var aboutTheCurve: String {
        model.bundle?.info.measuresSwing == false ? HandText.noSwingSpeed : "Watch đo cổ tay, không phải tốc độ bóng."
    }

    /// On a phone on its side, where the strip has no room.
    private func arrow(_ symbol: String, _ title: String, _ step: Int) -> some View {
        Button { browser.move(by: step) } label: { RoundIcon(symbol) }
            .disabled(!browser.canMove(by: step))
            .accessibilityLabel(title)
    }

    @ViewBuilder private var strip: some View {
        if browser.ids.count > 1 {
            StrokeStrip(items: browser.items, current: browser.item?.id, videoURL: model.videoURL, time: model.videoTime) { browser.go(to: $0) }
                .padding(.vertical, Space.s)
                .background(Palette.background.ignoresSafeArea(edges: [.bottom, .horizontal]))
        }
    }

    private var menu: some View {
        Menu {
            if let item = browser.item {
                if item.kind != .none { Button("Không phải cú đánh", systemImage: "nosign", role: .destructive) { asksToReject = true } }
                if item.depth != nil, item.isFilmed { Button("Đây không phải tôi", systemImage: "person.fill.questionmark") { asksToDeny = true } }
            }
            Button(OutcomeRules.title, systemImage: "questionmark.circle") { question = .rules }
        } label: { BarIcon("ellipsis") }
            .accessibilityLabel("Thêm")
    }

    @ViewBuilder private func sheet(_ question: Question) -> some View {
        switch question {
        case .edit:
            if let item = browser.item {
                StrokeEditor(item: item, onResult: choose, onClear: { Task { await browser.clearResult() } }, onKind: rename)
            }
        case .rules: TextSheet(title: OutcomeRules.title, paragraphs: OutcomeRules.paragraphs)
        case .wearer(let time):
            if let url = model.videoURL { WearerPickView(model: model, url: url, places: [time]) }
        }
    }

    private func choose(_ outcome: ShotOutcome) { Task { await browser.choose(outcome) } }
    private func rename(_ kind: StrokeKind) { Task { await browser.rename(kind) } }

    /// The place belongs to somebody else on court.
    private func denyWearer() async {
        guard let time = browser.item?.tVideo else { return }
        question = await model.denyWearer(at: time).map { .wearer(at: $0) }
    }
}
