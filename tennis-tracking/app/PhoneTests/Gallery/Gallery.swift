import SwiftUI
import TennisCore
@testable import TennisTracking

/// Pictures of single screens, also of states that a walk through the app does not reach: filming, a trial under way, a failure.
/// `.github/workflows/tennis-tracking.yml` takes them in light, dark and very large text. A new screen adds itself to a list next to these.
@MainActor
struct GalleryPage {
    let name: String
    var isWide = false
    /// Time for the screen to load its session.
    var seconds = 1.5
    let make: @MainActor (GalleryData) async throws -> AnyView

    init<Screen: View>(_ name: String, isWide: Bool = false, seconds: Double = 1.5, @ViewBuilder make: @escaping @MainActor (GalleryData) async throws -> Screen) {
        self.name = name
        self.isWide = isWide
        self.seconds = seconds
        self.make = { AnyView(try await make($0)) }
    }
}

/// The synthetic sessions that the workflow copied into the app, newest first.
@MainActor
struct GalleryData {
    let app: AppModel

    /// The newest session; its video is rendered.
    var filmed: SessionCard { app.sessions!.first { $0.hasVideo }! }
    /// Sixty strokes, all with a place on the court.
    var long: SessionCard { app.sessions!.first { !$0.hasVideo }! }

    func review(_ card: SessionCard) async -> ReviewModel {
        let model = ReviewModel(app: app, sessionID: card.id)
        await model.load()
        return model
    }

    /// The same session with only its first results recorded.
    func unfinished(_ card: SessionCard) async throws -> ReviewModel {
        let model = ReviewModel(app: try copy(card), sessionID: card.id)
        await model.load()
        for item in model.items.dropFirst(4) { await model.setOutcome(nil, for: item) }
        return model
    }

    /// A phone without a recording, which has the sessions from the web.
    func elsewhere(_ cards: [SessionCard]) async throws -> AppModel {
        let other = try empty()
        try await other.library.copies.belong(to: "gallery")
        for card in cards {
            guard let web = try await app.repository.webSession(app.repository.bundle(card.id)) else { continue }
            let row = Data(#"{"hash":"h","data":"#.utf8) + (try JSONEncoder().encode(web)) + Data("}".utf8)
            try await other.library.copies.save(JSONDecoder().decode(CloudSession.self, from: row), as: card.id)
        }
        await other.reload()
        return other
    }

    /// The same session, where the web and the phone say different things about its first scored stroke.
    func clashing(_ card: SessionCard) async throws -> ReviewModel {
        let other = try copy(card)
        let model = ReviewModel(app: other, sessionID: card.id)
        await model.load()
        guard let stroke = model.items.first(where: { $0.outcome != nil }), let now = stroke.outcome else { return model }
        let time = Date().timeIntervalSince1970
        try await other.repository.updateWork(card.id) {
            $0.clashes = [.init(strokeID: stroke.id, field: StrokeEdit.Field.outcome, here: ShotOutcome.in.rawValue, hereAt: time - 900, web: now.rawValue, webAt: time - 60, tookWeb: true)]
        }
        await model.load()
        return model
    }

    /// The same session in a folder of its own, because the other pages show it as it is.
    func copy(_ card: SessionCard) throws -> AppModel {
        let copy = try empty()
        try FileManager.default.copyItem(at: app.repository.folder(card.id), to: copy.repository.folder(card.id))
        return copy
    }

    private func empty() throws -> AppModel {
        let files = FileManager.default
        let folder = files.temporaryDirectory.appendingPathComponent("gallery-\(UUID().uuidString)", isDirectory: true)
        let sessions = folder.appendingPathComponent("Sessions", isDirectory: true)
        let work = folder.appendingPathComponent("Work", isDirectory: true)
        for place in [sessions, work] { try files.createDirectory(at: place, withIntermediateDirectories: true) }
        let copy = AppModel(repository: SessionRepository(sessions: sessions, work: work), support: folder)
        copy.analysis.hold("gallery")
        return copy
    }
}

@MainActor
enum Gallery {
    static let pages: [GalleryPage] = parts + home + account + session + plays + capture + live + answers + strokes + health

    static let parts = [
        GalleryPage("design") { _ in DesignSheet() },
        GalleryPage("design-top") { _ in NavigationStack { TopSheet() } },
        GalleryPage("design-scrolled") { _ in TopSheet(startsBelow: true) },
        GalleryPage("design-scrolled-wide", isWide: true) { _ in TopSheet(startsBelow: true) }
    ]
}

/// Every shared component on one page.
private struct DesignSheet: View {
    private let kinds: [StrokeKind: Int] = [.forehand: 9, .backhand: 6, .forehandVolley: 3, .backhandVolley: 3, .overhead: 3]

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                Card("Thứ Hai, 12 tháng 1") {
                    CountGrid {
                        ForEach(StrokeKind.playable, id: \.self) { kind in CountCell(title: kind.shortTitle, count: kinds[kind] ?? 0) { KindMark(kind) } }
                    }
                    SplitBar.outcomes([.in: 60, .net: 12, .out: 16, .unsure: 5], missing: 9)
                }
                CardFrame("Người chơi", footer: "Chữ của mọi hàng thẳng một cột.") {
                    RowLabel("Cách quay", symbol: "video.fill", tint: Palette.signCoral, value: "60 hình/giây")
                    RowLabel("Xem trực tiếp", "Từ Watch, không cần quay", symbol: "dot.radiowaves.left.and.right", tint: Palette.signBlue)
                    OpenRow { ValueRow("Không có dấu", "12 cú") }
                }
                DataTags(sources: DataSources(hasWatch: true, hasVideo: true))
                DataTags(sources: DataSources(hasWatch: false, hasVideo: false))
                CourtScene().frame(height: 160)
                Card {
                    GoalBar(title: "Lần tính tới", done: 371, goal: 480)
                }
                HStack { StatusPill(severity: .good, text: "Đang ghi"); StatusPill(severity: .warning, text: "Chờ Watch"); StatusPill(severity: .error, text: "Lỗi") }
                Notice(.warning, title: "Chưa kiểm được giờ", text: "Mở ba cú để xem có đúng lúc không.")
                Button("Quay buổi mới") {}.buttonStyle(.primary)
                Button("Thử cách này") {}.buttonStyle(.secondary)
                VStack(spacing: Space.m) {
                    Button {} label: { RecordLabel("Start") }.buttonStyle(.field)
                    Button {} label: { RecordLabel("Stop", isStop: true) }.buttonStyle(.stop)
                    Button("Đặt máy và quay") {}.buttonStyle(.onNight)
                }
                .padding(Space.l).background { NightGround() }
                Button("Xoá buổi này") {}.buttonStyle(.delete)
                Button("Chưa bấm được") {}.buttonStyle(.primary).disabled(true)
            }
            .padding(Space.l)
        }
        .screenBackground()
    }
}

/// The frame of the main pages, with every ring and chart.
private struct TopSheet: View {
    /// Shows the page scrolled, with the strip in place of the top.
    var startsBelow = false

    private static let series: MinuteSeries = {
        let strokes = (0..<214).map { index -> (minute: Double, isMiss: Bool) in
            let minute = Double(index * 37 % 480) / 10
            return (index % 5 == 0 ? minute * 0.6 : minute, index % 6 == 0)
        }
        return MinuteSeries(minutes: 48, strokes: strokes, marks: [9.5, 30.5, 43.5])
    }()

    /// Seven strokes in 35 seconds: a single tick, which only the rest of the ring makes a clock.
    private static let short = MinuteSeries(minutes: 0.6, strokes: (0..<7).map { (minute: Double($0) * 0.08, isMiss: false) }, marks: [0.3])

    private static let speeds: [Double] = (0..<118).map { index in
        let turn = Double(index)
        return 1540 + 260 * sin(turn * 1.7) * cos(turn * 0.31)
    }

    var body: some View {
        ScrollViewReader { reader in
            HeroPage {
                VStack(spacing: Space.l) {
                    HeroTitle("Tôi hỏng cú thuận tay khi nào?", "Nhiều hơn khi đang chạy")
                    ZStack {
                        SessionRing(series: Self.series)
                        RingNumber("214", "cú trong 48 phút").frame(width: 170)
                    }
                    .frame(width: 307, height: 307)
                    LegendRow([.init(Palette.nightJade, "mỗi vạch 1 phút"), .init(Palette.nightCoral, "38 hỏng"), .init(Palette.ball, "3 đánh dấu")])
                }
                .padding(.horizontal, Space.page)
            } compact: {
                HStack {
                    SessionRing(series: Self.series).frame(width: SessionRing.small, height: SessionRing.small)
                    SessionRing(series: Self.short).frame(width: SessionRing.small, height: SessionRing.small)
                    Text("Thứ Hai, 12 tháng 1").font(.headline)
                    Spacer()
                }
                .padding(.horizontal, Space.page)
            } content: {
                PagePart(isFirst: true) { TaskRow(title: "Buổi 10/1 còn 21 cú chưa chấm", share: 0.82, remark: "Chừng 2 phút, mỗi cú một chạm", button: "Chấm") {} }
                PagePart("Thuận tay vào sân", remark: "Chưa thấy khác thường so với 10 buổi cùng bài") {
                    BandChart(values: [66, 71, 64, 70, 68, 62, 72, 67, 74, 69, 68], band: 53...80, label: { Format.number($0) + "%" })
                } trailing: { Text("68%").font(.title2.bold()) }
                PagePart("Vung nhanh cỡ nào") { Histogram(Self.speeds, quartiles: 1430...1650).map { HistogramChart(histogram: $0, label: { Format.number($0) }) } }
                PagePart("Đứng ở đâu") {
                    SquaresChart(squares: (0..<40).map { .init(ahead: $0 % 7 - 3, across: 2 + $0 % 8, count: $0 % 9) }).frame(width: 200)
                }
                PagePart("Các vòng khác") {
                    HStack {
                        GoalRing(share: 0.3)
                        SegmentRing(segments: (0..<10).map { .init(color: $0 < 7 ? Palette.nightJade : .white.opacity(0.2)) })
                        SegmentRing(segments: (0..<26).map { .init(color: ($0 * 7 % 3 == 0 ? Palette.nightJade : .white).opacity($0 > 16 ? 0.32 : 1), isCurrent: $0 == 16) })
                    }
                    .padding(Space.m).background { NightGround() }
                }
                .id("end")
            }
            .mainBar()
            .onAppear { if startsBelow { reader.scrollTo("end", anchor: .bottom) } }
        }
        .toolbar(.hidden, for: .navigationBar)
    }
}
