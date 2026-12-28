import SwiftUI
import TennisCore

/// Find a missed stroke on the full video and add it. The curve marks the strokes the app already has, so a high point without a mark is one it missed.
@MainActor
struct AddStrokeView: View {
    let model: ReviewModel
    let url: URL
    @State private var clip = ClipPlayer()
    @State private var kind: StrokeKind = .forehand
    @State private var added = 0
    @State private var curve: ClipCurve?
    /// The part of the video that the curve shows.
    @State private var page: ClosedRange<Double>
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL) {
        self.model = model
        self.url = url
        _page = State(initialValue: ClipCurve.page(at: 0, of: model.duration))
    }

    var body: some View {
        NavigationStack {
            ClipScreen(clip, frame: model.frameSeconds) {
                SpeedCurve(curve: curve, clip: clip)
            } side: {
                VStack(spacing: Space.s) {
                    KindMenu(title: kind.title, current: kind) { kind = $0 }
                        .padding(.horizontal, Space.m)
                        .background(Palette.surface.opacity(0.8), in: Capsule())
                    add
                }
                .frame(width: 180)
            } details: { _ in
                ScrollView { details.padding(Space.l) }
                    .safeAreaInset(edge: .bottom, spacing: 0) {
                        add.padding(Space.l).background(Palette.background.ignoresSafeArea(edges: .bottom))
                    }
            }
            .navigationTitle("Thêm cú bị sót")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
        .onAppear { clip.search(model.duration) }
        .plays(url, on: clip)
        // Only when the needle has left the page: turning it at the edge would run away under the finger.
        .onChange(of: clip.time) { if !page.contains(clip.time) { page = ClipCurve.page(at: clip.time, of: model.duration) } }
        .task(id: page) { await read() }
        .sensoryFeedback(.success, trigger: added)
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            WholeVideoBar(clip: clip, duration: model.duration)
            Text("Đỉnh nào chưa có dấu là cú app bỏ sót. Dừng đúng lúc vung nhanh nhất rồi thêm.").font(.subheadline).foregroundStyle(Palette.faint)
            VStack(alignment: .leading, spacing: Space.xs) {
                Text("Loại cú").font(.headline).foregroundStyle(Palette.ink)
                KindChips(selected: kind) { kind = $0 }
            }
            if added > 0 { StatusPill(severity: .good, text: "Đã thêm \(added) cú") }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var add: some View {
        Button("Thêm cú ở đây") {
            clip.pause()
            Task {
                guard await model.add(at: model.videoStart + clip.time, kind: kind) else { return }
                added += 1
                await read()
            }
        }
        .buttonStyle(.primary)
    }

    private func read() async {
        let loaded = await model.curve(over: page)
        if !Task.isCancelled { curve = loaded }
    }
}
