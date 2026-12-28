import SwiftUI
import TennisCore

/// Plays many strokes one after another. Overlapping clips are shown once, with every stroke in them named.
@MainActor
struct ReelView: View {
    let model: ReviewModel
    let items: [StrokeItem]
    @State private var clip = ClipPlayer()

    var body: some View {
        VStack(spacing: 16) {
            if clip.isOpen {
                ClipPlayerView(clip: clip)
                if let item = current(clip.time) {
                    HStack(spacing: 12) {
                        KindBadge(kind: item.kind)
                        VStack(alignment: .leading) {
                            Text(item.kind.title).font(.headline)
                            Text("phút \(Format.clock(item.minute * 60))" + (item.peakDPS.map { " · " + Format.swing($0) } ?? "")).font(.subheadline).foregroundStyle(.secondary)
                        }
                        Spacer()
                    }
                    .padding(.horizontal)
                    .accessibilityElement(children: .combine)
                }
                Text("\(ranges.count) đoạn, \(ranges.reduce(0) { $0 + $1.eventIDs.count }) cú").font(.footnote).foregroundStyle(.secondary)
            }
            Spacer()
        }
        .navigationTitle("Xem liền")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { clip.show(ranges.map(\.span), loops: false) }
        .plays(model.videoURL, on: clip)
    }

    private var ranges: [ClipRange] { model.reel(items) }

    private func current(_ time: Double) -> StrokeItem? {
        func distance(_ item: StrokeItem) -> Double { model.videoTime(of: item).map { abs($0 - time) } ?? .infinity }
        return items.filter { $0.tVideo != nil }.min { distance($0) < distance($1) }
    }
}

@MainActor
struct ReelLink: View {
    let model: ReviewModel
    let items: [StrokeItem]

    var body: some View {
        NavigationLink {
            ReelView(model: model, items: items)
        } label: {
            Label("Xem liền", systemImage: "play.rectangle.on.rectangle")
        }
        .disabled(model.videoURL == nil || !items.contains { $0.tVideo != nil })
    }
}
