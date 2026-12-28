import SwiftUI
import TennisCore

/// Plays many strokes one after another, with the list of them to jump in.
@MainActor
struct ReelView: View {
    let model: ReviewModel
    @State private var reel: Reel
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?

    init(model: ReviewModel, items: [StrokeItem]) {
        self.model = model
        _reel = State(initialValue: Reel(items, of: model))
    }

    var body: some View {
        ClipScreen(clip, frame: model.frameSeconds) {
            SpeedCurve(curve: curve, clip: clip)
        } side: {
            EmptyView()
        } details: { _ in
            VStack(spacing: 0) {
                ReelHeading(reel: reel, clip: clip).padding(Space.l)
                list
            }
        }
        .navigationTitle("Xem liền")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .onAppear { clip.show(reel.ranges.map(\.span), loops: false) }
        .plays(model.videoURL, on: clip)
        .task(id: clip.index) {
            curve = nil
            guard reel.ranges.indices.contains(clip.index) else { return }
            let loaded = await model.curve(over: reel.ranges[clip.index].span)
            if !Task.isCancelled { curve = loaded }
        }
    }

    private var list: some View {
        ScrollView {
            LazyVStack(spacing: 0) {
                ForEach(reel.items) { item in
                    let range = reel.range(of: item)
                    let isOn = range == clip.index
                    Button { if let range { clip.play(range: range) } } label: {
                        StrokeRow(item: item)
                            .padding(.horizontal, Space.m)
                            .padding(.vertical, Space.s)
                            .background(isOn ? Palette.accent.opacity(0.12) : .clear, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(isOn ? .isSelected : [])
                }
            }
            .padding(Space.s)
            .background(Palette.surface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
            .padding(.horizontal, Space.l)
            .padding(.bottom, Space.l)
        }
    }
}

/// Follows the video, so it is drawn again for every frame; the list is not.
@MainActor
private struct ReelHeading: View {
    let reel: Reel
    let clip: ClipPlayer

    var body: some View {
        if let item = reel.stroke(at: clip.time, in: clip.index) {
            StrokeHeading(item: item, detail: Format.clock(item.minute * 60)) {
                Text("Đoạn \(clip.index + 1) / \(reel.ranges.count)").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
            }
        }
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
