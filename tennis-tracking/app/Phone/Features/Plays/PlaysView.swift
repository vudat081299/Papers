import SwiftUI

/// Plays one part after another and skips the rests. The real time in the session is always there.
@MainActor
struct PlaysView: View {
    let model: ReviewModel
    let timeline: PlayTimeline
    /// The play to begin with.
    let start: Int?
    @State private var clip = ClipPlayer()
    @State private var framing = PictureFraming.whole
    @State private var export: PlayExport?
    @State private var hasStarted = false

    /// Without a single play the whole film is what there is to see.
    private var clips: [(range: ClosedRange<Double>, play: Int)] { timeline.plays.isEmpty ? timeline.film.map { ($0, 0) } : timeline.clips }

    var body: some View {
        ClipScreen(clip, frame: model.frameSeconds, framing: $framing) {
            EmptyView()
        } side: {
            EmptyView()
        } page: {
            VStack(spacing: Space.s) {
                PlayingNow(clip: clip, timeline: timeline, clips: clips).padding(.horizontal, Space.page).padding(.top, 18)
                list
            }
        }
        .nightNavigation(timeline.plays.isEmpty ? "Cả video" : "Đoạn có bóng", band: Palette.scrim)
        .toolbar(.hidden, for: .tabBar)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { exports } }
        .onAppear {
            guard !hasStarted else { return }
            hasStarted = true
            clip.show(clips.map(\.range), loops: false)
            if let start, let index = clips.firstIndex(where: { $0.play == start }) { clip.play(range: index) }
        }
        .plays(model.videoURL, on: clip)
        .sheet(item: $export) { export in
            if let url = model.videoURL { PlayExportView(export: export, url: url) }
        }
    }

    private var exports: some View {
        Menu {
            Button("Xuất đoạn đang xem", systemImage: "square.and.arrow.up") { share(current.map { PlayExport.one($0, of: timeline) }) }.disabled(current == nil)
            Button("Xuất cả \(timeline.plays.count) đoạn thành một video", systemImage: "square.and.arrow.up.on.square") { share(.all(of: timeline)) }
        } label: { BarIcon("square.and.arrow.up") }
            .accessibilityLabel("Xuất video")
            .disabled(timeline.plays.isEmpty)
    }

    private var current: PlayTimeline.Play? {
        guard clips.indices.contains(clip.index) else { return nil }
        let id = clips[clip.index].play
        return timeline.plays.first { $0.id == id }
    }

    private func share(_ choice: PlayExport?) {
        clip.pause()
        export = choice
    }

    private var list: some View {
        let shown = current?.id
        return ScrollView {
            LazyVStack(spacing: 0) {
                ForEach(timeline.plays) { play in
                    Button { if let index = clips.firstIndex(where: { $0.play == play.id }) { clip.play(range: index) } } label: {
                        PlayRow(play: play, timeline: timeline)
                            .padding(.horizontal, Space.m)
                            .padding(.vertical, Space.s)
                            .background(play.id == shown ? Palette.jadePale : .clear, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(play.id == shown ? .isSelected : [])
                }
            }
            .padding(.horizontal, Space.s)
            .padding(.bottom, Space.l)
        }
    }
}

/// Follows the video, so it is drawn again for every frame; the list is not.
@MainActor
private struct PlayingNow: View {
    let clip: ClipPlayer
    let timeline: PlayTimeline
    let clips: [(range: ClosedRange<Double>, play: Int)]

    var body: some View {
        let play = clips.indices.contains(clip.index) ? clips[clip.index].play : 0
        VStack(spacing: Space.s) {
            HStack(spacing: Space.s) {
                jump("backward.end.fill", "Đoạn trước", to: play > 1 ? play - 1 : nil)
                VStack(spacing: 2) {
                    Text("Phút \(Format.clock(timeline.sessionTime(ofMovie: clip.time)))").font(.title2.bold().monospacedDigit())
                    Text(detail(play)).font(.footnote.weight(.medium).monospacedDigit()).foregroundStyle(Palette.faint)
                }
                .frame(maxWidth: .infinity)
                .accessibilityElement(children: .combine)
                jump("forward.end.fill", "Đoạn sau", to: clips.contains { $0.play == play + 1 } ? play + 1 : nil)
            }
            PlayStrip(timeline: timeline, current: play, playhead: timeline.sessionTime(ofMovie: clip.time), height: 28)
        }
    }

    private func detail(_ play: Int) -> String {
        [play > 0 ? "đoạn \(play) trên \(timeline.plays.count)" : nil, timeline.date(ofMovie: clip.time).map { "lúc " + Format.time($0) }]
            .compactMap { $0 }.joined(separator: " · ")
    }

    private func jump(_ symbol: String, _ title: String, to play: Int?) -> some View {
        Button { if let play, let index = clips.firstIndex(where: { $0.play == play }) { clip.play(range: index) } } label: {
            Image(systemName: symbol).font(.title3).frame(width: Touch.button, height: Touch.button).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(play == nil ? Palette.muted : Palette.accent)
        .disabled(play == nil)
        .accessibilityLabel(title)
    }
}
