import SwiftUI
import TennisCore

/// Plays many strokes one after another. Overlapping clips are shown once, with every stroke in them named.
@MainActor
struct ReelView: View {
    let model: ReviewModel
    let items: [StrokeItem]
    @State private var clip: ClipPlayer?

    var body: some View {
        VStack(spacing: 16) {
            if let clip {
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
        .onAppear {
            guard clip == nil, let url = model.videoURL else { return }
            let player = ClipPlayer(url: url)
            player.show(ranges.map { $0.start...max($0.start, $0.end) }, loops: false)
            clip = player
        }
        .onDisappear {
            clip?.close()
            clip = nil
        }
    }

    private var ranges: [ClipRange] {
        ClipPlanner.merged(items.compactMap { item in item.tVideo.map { (id: item.id, time: $0 - model.videoStart) } },
                           duration: model.bundle?.videoDuration ?? 0)
    }

    private func current(_ time: Double) -> StrokeItem? {
        items.filter { $0.tVideo != nil }.min { abs($0.tVideo! - model.videoStart - time) < abs($1.tVideo! - model.videoStart - time) }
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
