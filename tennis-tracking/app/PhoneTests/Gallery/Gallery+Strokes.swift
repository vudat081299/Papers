import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let strokes: [GalleryPage] = [lists, single, walk, finding, analysis].flatMap { $0 }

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
            screen { StrokeListView(title: "Các cú", model: model, filter: StrokeFilter(kinds: [.overhead], zones: [.net])) }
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
        GalleryPage("stroke-unknown") { _ in NamingSheet() },
    ]

    private static let walk: [GalleryPage] = [
        GalleryPage("walk", seconds: 4) { data in OutcomeWalkView(model: try await data.unfinished(data.filmed), purpose: .forehands) },
        GalleryPage("walk-wide", isWide: true, seconds: 4) { data in OutcomeWalkView(model: try await data.unfinished(data.filmed), purpose: .forehands) },
        GalleryPage("walk-watch-only", seconds: 4) { data in OutcomeWalkView(model: try await data.unfinished(data.long), purpose: .others) },
        GalleryPage("walk-nothing-wide", isWide: true) { data in OutcomeWalkView(model: await data.review(data.filmed), purpose: .forehands) },
        GalleryPage("walk-done", seconds: 4) { data in
            let model = try await data.unfinished(data.filmed)
            let walk = OutcomeWalk(review: model, purpose: .forehands)
            await walk.open()
            while walk.item != nil { walk.next() }
            return OutcomeWalkView(walk: walk)
        },
    ]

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
        GalleryPage("wearer", seconds: 3) { data in WearerPickView(pick: pick(await data.review(data.filmed)) { _ in [player] }) },
        GalleryPage("wearer-wide", isWide: true, seconds: 3) { data in WearerPickView(pick: pick(await data.review(data.filmed)) { _ in [player] }) },
        GalleryPage("wearer-searching", seconds: 3) { data in
            WearerPickView(pick: pick(await data.review(data.filmed)) { _ in
                try? await Task.sleep(for: .seconds(60))
                return []
            })
        },
        GalleryPage("merge") { data in MergeView(partners: data.app.sessions!) { _ in } },
    ]

    /// Without Vision, which takes minutes on a simulator.
    private static func pick(_ model: ReviewModel, find: @escaping @Sendable (VideoStill) async -> [CGRect]) -> WearerPick {
        WearerPick(review: model, url: model.videoURL!, places: [model.videoStart + 10, model.videoStart + 40], find: find)
    }

    /// Where the player of the rendered video stands ten seconds in.
    private static let player = CGRect(x: 1350, y: 620, width: 180, height: 360)

    private static let analysis: [GalleryPage] = [
        AnalysisSheet("analysis-going", [.waitingForWatch(received: 3, total: 12), .queued, .running(.detect, 0.6), .running(.locate, 0.42), .paused]),
        AnalysisSheet("analysis-asking", [.needsCalibration, .needsWearer([95]), .noVideo]),
        AnalysisSheet("analysis-stuck", [.blocked(NextStep.message(for: .noClaps)), .failed("Phân tích bị dừng. " + ErrorText.advice(nil))]),
    ].map { sheet in GalleryPage(sheet.name) { _ in sheet } }

    private static func detail(_ model: ReviewModel, _ isWanted: (StrokeItem) -> Bool) -> some View {
        let start = model.items.first(where: isWanted) ?? model.items[0]
        return screen { StrokeDetailView(model: model, ids: model.items.map(\.id), start: start.id) }
    }

    private static func screen<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        NavigationStack { content() }
    }
}

/// Every look of a row: each result, marked, no place, not named.
private struct RowSheet: View {
    let items: [StrokeItem]

    var body: some View {
        List {
            ForEach(looks) { StrokeRow(item: $0).listRowBackground(Palette.surface) }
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

/// The parts for a stroke without a name, and the result buttons in their other states.
private struct NamingSheet: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                KindChips { _ in }
                KindChips(selected: .backhand) { _ in }
                ForEach(ShotOutcome.buttons, id: \.self) { OutcomeButtons(arrangement: .row, selected: $0) { _ in } }
                OutcomeButtons(arrangement: .grid(height: 80), selected: .in) { _ in }
            }
            .padding(Space.l)
        }
        .screenBackground()
    }
}

private struct AnalysisSheet: View {
    let name: String
    let states: [AnalysisState]

    init(_ name: String, _ states: [AnalysisState]) {
        self.name = name
        self.states = states
    }

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                ForEach(states.indices, id: \.self) { index in
                    AnalysisCard(state: states[index], timeLeft: "Còn khoảng 4 phút", session: .init(hasStrokes: true, hasVideo: true), act: .init())
                }
            }
            .padding(Space.l)
        }
        .screenBackground()
    }
}
