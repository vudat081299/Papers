import SwiftUI
import TennisCore

/// Plays many strokes one after another, with the list of them to jump in.
@MainActor
struct ReelView: View {
    let model: ReviewModel
    @State private var reel: Reel
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?
    @State private var framing = PictureFraming.whole

    init(model: ReviewModel, items: [StrokeItem]) {
        self.model = model
        _reel = State(initialValue: Reel(items, of: model))
    }

    var body: some View {
        ClipScreen(clip, frame: model.frameSeconds, moment: model.moment(on: clip, curve: curve), framing: $framing) {
            SpeedCurve(curve: curve, clip: clip)
        } side: {
            EmptyView()
        } page: {
            VStack(spacing: 0) {
                ReelHeading(model: model, reel: reel, clip: clip).padding(.horizontal, Space.page).padding(.top, 18).padding(.bottom, Space.s)
                list
            }
        }
        .nightNavigation("Xem liền", band: Palette.scrim)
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
                            .background(isOn ? Palette.jadePale : .clear, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(isOn ? .isSelected : [])
                }
            }
            .padding(.horizontal, Space.s)
            .padding(.bottom, Space.l)
        }
    }
}

/// Follows the video, so it is drawn again for every frame; the list is not.
@MainActor
private struct ReelHeading: View {
    let model: ReviewModel
    let reel: Reel
    let clip: ClipPlayer

    var body: some View {
        if let item = reel.stroke(at: clip.time, in: clip.index) {
            StrokeHeading(item: item, detail: "phút \(Format.clock(item.minute * 60)), đoạn \(clip.index + 1) trên \(reel.ranges.count)") {
                NavigationLink("Sửa") { StrokeDetailView(model: model, ids: reel.items.map(\.id), start: item.id) }.buttonStyle(.text)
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
        .disabled(!items.contains(where: \.isFilmed))
    }
}
