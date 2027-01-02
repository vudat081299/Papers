import SwiftUI
import TennisCore

/// Takes the rests out of the stored film, after the player has said so.
@MainActor
struct RestRemovalView: View {
    let model: ReviewModel
    let timeline: PlayTimeline
    @State private var work = LongWork<Int64>()
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            FilmWorkPage(title: "Chỉ giữ đoạn có bóng", detail: "Còn \(Format.exactDuration(timeline.shortSeconds))", phase: work.phase,
                         doneTitle: work.output.map { "Đã bớt \(Format.bytes($0))" } ?? "Đã xong", onStart: start) {
                PlayStrip(timeline: timeline)
            } options: {
                EmptyView()
            } done: {
                Button("Xong") { dismiss() }.buttonStyle(.primary)
            }
            .nightNavigation("Bỏ đoạn nghỉ")
            .toolbar { ToolbarItem(placement: .topBarLeading) { if work.output == nil { Button(work.isRunning ? "Huỷ" : "Đóng") { dismiss() }.tint(Palette.onNight) } } }
        }
        .filmWorkSheet()
        .interactiveDismissDisabled(work.isRunning)
        .onAppear(perform: start)
        .onDisappear {
            Task {
                await work.end()
                // Only now: this screen belongs to a part of the page that the shorter film no longer has.
                await model.load()
            }
        }
    }

    private func start() {
        guard let bundle = model.bundle, let first = bundle.frames.first, let last = bundle.frames.last else { return }
        var film = bundle.film ?? FilmRecord(device: .thisPhone(id: model.app.settings.deviceID, framesPerSecond: 60), keeps: .plays, fromT: first, toT: last)
        film.keeps = .plays
        let (app, id, old) = (model.app, model.sessionID, model.card?.bytes ?? 0)
        let remover = RestRemover(folder: app.repository.folder(id), keep: timeline.worthKeeping, film: film)
        work.start(problem: RestRemover.problem) { progress in
            try await remover.makeShortFilm(progress: progress)
            try Task.checkCancellation()
            // From here on it is not stopped half-way, whatever happens to this screen.
            return max(0, old - (try await Task { try await app.useShortFilm(id) }.value))
        }
    }
}
