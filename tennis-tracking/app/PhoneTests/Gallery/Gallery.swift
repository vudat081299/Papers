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

    /// The same session after "Chỉ xoá video".
    func withoutFilm(_ card: SessionCard) async throws -> AppModel {
        let app = try copy(card)
        await app.deleteVideo(card.id)
        return app
    }

    /// The same session in a folder of its own, because the other pages show it as it is.
    func copy(_ card: SessionCard) throws -> AppModel {
        let files = FileManager.default
        let folder = files.temporaryDirectory.appendingPathComponent("gallery-\(UUID().uuidString)", isDirectory: true)
        let sessions = folder.appendingPathComponent("Sessions", isDirectory: true)
        let work = folder.appendingPathComponent("Work", isDirectory: true)
        for place in [sessions, work] { try files.createDirectory(at: place, withIntermediateDirectories: true) }
        try files.copyItem(at: app.repository.folder(card.id), to: sessions.appendingPathComponent(card.id, isDirectory: true))
        let copy = AppModel(repository: SessionRepository(sessions: sessions, work: work), support: folder)
        copy.analysis.hold("gallery")
        return copy
    }
}

@MainActor
enum Gallery {
    static let pages: [GalleryPage] = parts + home + capture + answers + strokes

    static let parts = [
        GalleryPage("design") { _ in DesignSheet() }
    ]
}

/// Every shared component on one page.
private struct DesignSheet: View {
    private let kinds: [StrokeKind: Int] = [.forehand: 9, .backhand: 6, .forehandVolley: 3, .backhandVolley: 3, .overhead: 3]

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                CardFrame("Thứ Hai, 12 tháng 1") {
                    StatPart([Stat(name: "Cú", value: "24"), Stat(name: "Vào sân", value: "71", unit: "%"), Stat(name: "Tốc độ chạy", value: "?", note: "hiện sau khi ghi")])
                    FigurePart {
                        CourtSurface(isPlain: true, over: { context, size in
                            for (index, kind) in StrokeKind.playable.enumerated() {
                                context.draw(kind, at: CourtFrame.half.place(Point2(x: Double(index) * 2 - 1, y: Double(index) * 2 + 1), in: size), side: 11)
                            }
                        }).frame(height: 220)
                    }
                    CardPart {
                        SplitBar.kinds(kinds)
                        CountGrid {
                            ForEach(StrokeKind.playable, id: \.self) { kind in CountCell(title: kind.shortTitle, count: kinds[kind] ?? 0) { KindMark(kind) } }
                        }
                        SplitBar.outcomes([.in: 60, .net: 12, .out: 16, .unsure: 5], missing: 9)
                    }
                } trailing: { Tag("Mới nhất") }
                CourtScene().frame(height: 160)
                Card {
                    RateBar(title: "Đang chạy", detail: "91 cú", share: 0.37)
                    GoalBar(title: "Lần tính tới", done: 371, goal: 480)
                }
                HStack { StatusPill(severity: .good, text: "Đang ghi"); StatusPill(severity: .warning, text: "Chờ Watch"); StatusPill(severity: .error, text: "Lỗi") }
                Notice(.warning, title: "Chưa kiểm được giờ", text: "Mở ba cú để xem có đúng lúc không.")
                Button("Quay buổi mới") {}.buttonStyle(.primary)
                Button("Thử cách này") {}.buttonStyle(.secondary)
                Button("Start") {}.buttonStyle(.field)
                Button("Stop") {}.buttonStyle(.stop)
                Button("Chưa bấm được") {}.buttonStyle(.primary).disabled(true)
            }
            .padding(Space.l)
        }
        .screenBackground()
    }
}
