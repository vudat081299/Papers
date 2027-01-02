import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let strokes: [GalleryPage] = [lists, single, walk, finding, export].flatMap { $0 }

    private static let lists: [GalleryPage] = [
        GalleryPage("strokes-list") { data in
            let model = await data.review(data.filmed)
            screen { StrokeListView(title: "Các cú", model: model, filter: StrokeFilter()) }
        },
        GalleryPage("strokes-list-filtered") { data in
            let model = try await data.unfinished(data.long)
            screen { StrokeListView(title: "Các cú", model: model, filter: StrokeFilter(kinds: [.forehand], results: [.missing])) }
        },
        GalleryPage("strokes-list-nothing") { data in
            let model = await data.review(data.filmed)
            screen { StrokeListView(title: "Các cú", model: model, filter: StrokeFilter(kinds: [.overhead], zones: [.inside])) }
        },
        GalleryPage("strokes-rows") { data in RowSheet(items: await data.review(data.filmed).items) },
        GalleryPage("strokes-filter") { data in
            let model = await data.review(data.filmed)
            FilterSheet(filter: .constant(StrokeFilter(kinds: [.forehand, .backhand], results: [.recorded(.net)], minutes: 0...1)), model: model)
        },
        GalleryPage("strokes-reel", seconds: 3) { data in
            let model = await data.review(data.filmed)
            screen { ReelView(model: model, items: model.items) }
        },
    ]

    private static let single: [GalleryPage] = [
        GalleryPage("stroke", seconds: 3) { data in detail(await data.review(data.filmed)) { $0.outcome == nil } },
        GalleryPage("stroke-recorded", seconds: 3) { data in detail(await data.review(data.filmed)) { $0.outcome != nil } },
        GalleryPage("stroke-wide", isWide: true, seconds: 3) { data in detail(await data.review(data.filmed)) { _ in true } },
        GalleryPage("stroke-watch-only", seconds: 3) { data in detail(await data.review(data.long)) { _ in true } },
        GalleryPage("stroke-from-web", seconds: 3) { data in
            let model = ReviewModel(app: try await data.elsewhere([data.filmed]), sessionID: data.filmed.id)
            await model.load()
            return detail(model) { $0.outcome != nil }
        },
        GalleryPage("stroke-clash", seconds: 3) { data in detail(try await data.clashing(data.filmed)) { $0.outcome != nil } },
        GalleryPage("stroke-among-earlier", seconds: 3) { data in
            let model = await data.review(data.long)
            detail(model) { $0.id == model.items.last { $0.kind == .forehand }?.id }
        },
        GalleryPage("stroke-curves") { _ in CurveSheet() },
        GalleryPage("stroke-parts") { _ in PartsSheet() },
        GalleryPage("stroke-editor") { data in
            let item = await data.review(data.filmed).items.first { $0.outcome != nil }!
            StrokeEditor(item: item, onResult: { _ in }, onClear: {}, onKind: { _ in })
        },
        GalleryPage("stroke-small", seconds: 3) { data in small(detail(await data.review(data.filmed)) { $0.outcome != nil }) },
    ]

    private static let walk: [GalleryPage] = [
        GalleryPage("walk", seconds: 4) { data in OutcomeWalkView(model: try await data.unfinished(data.filmed), purpose: .ground) },
        GalleryPage("walk-small", seconds: 4) { data in small(OutcomeWalkView(model: try await data.unfinished(data.filmed), purpose: .ground)) },
        GalleryPage("walk-wide", isWide: true, seconds: 4) { data in OutcomeWalkView(model: try await data.unfinished(data.filmed), purpose: .ground) },
        GalleryPage("walk-late") { data in await late(try await data.unfinished(data.filmed)) },
        GalleryPage("walk-late-wide", isWide: true) { data in await late(try await data.unfinished(data.filmed)) },
        GalleryPage("walk-untapped") { data in
            UntappedPage(strokes: try await data.review(data.filmed).items, undo: "Cú 12:04: đã ghi Lưới", onUndo: {}, onLanded: {}, onJudge: { _ in })
        },
        GalleryPage("walk-nothing") { data in OutcomeWalkView(model: await data.review(data.filmed), purpose: .ground) },
        GalleryPage("walk-nothing-wide", isWide: true) { data in OutcomeWalkView(model: await data.review(data.filmed), purpose: .ground) },
        GalleryPage("walk-done", seconds: 4) { data in
            let model = try await data.unfinished(data.filmed)
            let walk = OutcomeWalk(review: model, purpose: .ground)
            await walk.open()
            while walk.item != nil { walk.next() }
            return OutcomeWalkView(walk: walk)
        },
    ]

    /// The next clip has just begun: the buttons are still for the stroke before.
    private static func late(_ model: ReviewModel) async -> OutcomeWalkView {
        let walk = OutcomeWalk(review: model, purpose: .ground)
        await walk.open()
        _ = await walk.choose(.net)
        return OutcomeWalkView(walk: walk)
    }

    private static let finding: [GalleryPage] = [
        GalleryPage("add-stroke", seconds: 3) { data in
            let model = await data.review(data.filmed)
            AddStrokeView(model: model, url: model.videoURL!)
        },
        GalleryPage("add-stroke-wide", isWide: true, seconds: 3) { data in
            let model = await data.review(data.filmed)
            AddStrokeView(model: model, url: model.videoURL!)
        },
        GalleryPage("clock") { data in
            let model = await data.review(data.filmed)
            ManualClockView(model: model, url: model.videoURL!)
        },
        GalleryPage("clock-search", seconds: 3) { data in
            let match = ClockMatch(review: await data.review(data.filmed))
            match.chosen = match.candidates.first
            return ManualClockView(match: match, url: match.review.videoURL!)
        },
        GalleryPage("merge") { data in MergeView(partners: data.app.sessions!) { _ in } },
    ]

    private static let export: [GalleryPage] = [
        exportPage("export-running", .running(done: 3, total: 9)),
        exportPage("export-ready", .ready(WebExporter.Output(url: URL(fileURLWithPath: "/tennis.json"), sessions: 9, strokes: 1204, unreadable: 1))),
        exportPage("export-failed", .failed(WebExportModel.message(WebExporter.Failure.noStrokes))),
    ]

    private static func exportPage(_ name: String, _ phase: WebExportModel.Phase) -> GalleryPage {
        GalleryPage(name) { _ in
            screen {
                WebExportPage(phase: phase, isWholeCollection: true, unfinishedNote: nil, onSend: {}, onRetry: {}).nightNavigation("Xuất cho máy tính")
            }
        }
    }

    private static func detail(_ model: ReviewModel, _ isWanted: (StrokeItem) -> Bool) -> some View {
        let start = model.items.first(where: isWanted) ?? model.items[0]
        return screen { StrokeDetailView(model: model, ids: model.items.map(\.id), start: start.id) }
    }

    /// The smallest phone.
    private static func small<Content: View>(_ content: Content) -> some View { content.frame(width: 375, height: 667) }

    private static func screen<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        NavigationStack { content() }
    }
}

/// Every look of a row: each result, marked, no place, not named.
private struct RowSheet: View {
    let items: [StrokeItem]

    var body: some View {
        List {
            ForEach(looks) { StrokeRow(item: $0).listRowBackground(Color.clear) }
        }
        .scrollContentBackground(.hidden)
        .screenBackground()
    }

    private var looks: [StrokeItem] {
        let results: [ShotOutcome?] = ShotOutcome.buttons + [nil, nil]
        return zip(items, results).enumerated().map { index, pair in
            var item = pair.0
            item.outcome = pair.1
            item.isMarked = index == 1
            if index == 3 { item.depth = nil }
            if index == 4 { item.kind = .unknown }
            return item
        }
    }
}

/// A swing alone, after two others, and among enough of them to know what is usual; on both grounds. Then what is said when it is compared, or cannot be.
private struct CurveSheet: View {
    private var notes: [String] {
        let states: [(StrokeGroups.State, Int, Bool)] = [(.split, 1316, false), (.unsure, 84, false), (.one, 78, true), (.few, 25, true), (.few, 1, true)]
        return (states.map { SwingCompany.Standing.group(letter: "A", state: $0.0, count: $0.1, isOnly: $0.2) } + [.odd, .noJolt, .noPath, .tooLong]).map { SwingCompany($0).note(.forehand) }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                ForEach([0, 2, 40], id: \.self) { count in
                    let curve = SessionSamples.swing(among: count)
                    SpeedCurve(curve: curve).frame(height: 96)
                    if let company = curve.company { SwingCompanyLegend(company: company) }
                }
                ForEach(Array(notes.enumerated()), id: \.offset) { Text($0.element).font(.footnote).foregroundStyle(Palette.faint) }
                SpeedCurve(curve: SessionSamples.swing(among: 40)).frame(height: 120).padding(Space.m).background { NightGround() }.environment(\.colorScheme, .dark)
            }
            .padding(Space.page)
        }
        .screenBackground()
    }
}

/// The parts of the page of a stroke in the states that the synthetic sessions do not have.
private struct PartsSheet: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                StrokeFactRows(facts: StrokeFacts(stroke(40, run: 3.2, outcome: .out), among: usual))
                StrokeFactRows(facts: StrokeFacts(stroke(40, run: 3.2, outcome: nil), among: usual))
                StrokeFactRows(facts: StrokeFacts(stroke(40, run: 3.2, outcome: .in), among: Array(usual.prefix(9))))
                KindChips { _ in }
                KindChips(selected: .backhand) { _ in }
                ForEach(ShotOutcome.buttons, id: \.self) { OutcomeButtons(arrangement: .row, selected: $0) { _ in } }
                OutcomeButtons(arrangement: .grid, selected: .in) { _ in }
            }
            .padding(Space.page)
        }
        .screenBackground()
    }

    private var usual: [StrokeItem] { (0..<36).map { stroke($0, run: 1 + Double($0 * 7 % 36) / 20, outcome: .in) } }

    private func stroke(_ id: Int, run: Double, outcome: ShotOutcome?) -> StrokeItem {
        StrokeItem(id: "\(id)", tWatch: Double(id), kind: .forehand, peakDPS: 1500 + Double(id * 13 % 36) * 10, minute: Double(id), outcome: outcome,
                   depth: 0.4 + Double(id * 11 % 36) / 30, runMPS: run, isCorrected: false)
    }
}
