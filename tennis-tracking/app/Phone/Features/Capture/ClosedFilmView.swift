import SwiftUI

/// The film made so far, looked at in a pause. There are no strokes and no names yet: those need all the data of the Watch, which comes after Stop.
@MainActor
struct ClosedFilmView: View {
    /// In the order they were filmed; never empty.
    let films: [ClosedFilm]
    @State private var part: Int
    @Environment(\.dismiss) private var dismiss

    /// Begins with the one just filmed.
    init(films: [ClosedFilm]) {
        self.films = films
        _part = State(initialValue: films.last?.part ?? 1)
    }

    var body: some View {
        NavigationStack {
            Group {
                if let film = films.first(where: { $0.part == part }) {
                    // Each film gets a player of its own.
                    ClosedFilmPlayer(film: film, films: films, part: $part).id(film.part)
                }
            }
            .nightNavigation("Xem phần vừa quay", band: Palette.scrim)
            .toolbar { ToolbarItem(placement: .topBarLeading) { Button { dismiss() } label: { BarIcon("xmark") }.accessibilityLabel("Đóng") } }
        }
    }
}

@MainActor
private struct ClosedFilmPlayer: View {
    let film: ClosedFilm
    let films: [ClosedFilm]
    @Binding var part: Int
    @State private var clip = ClipPlayer()
    @State private var framing = PictureFraming.whole

    var body: some View {
        ClipScreen(clip, frame: 1 / 60, reach: .session, framing: $framing) {
            WholeVideoBar(clip: clip, duration: film.duration)
        } side: {
            VStack(spacing: Space.s) { stops }.frame(width: 120)
        } page: {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.l) {
                    if clip.failed { Notice(.warning, text: "Chưa mở được đoạn này. Sau Stop app sẽ đọc lại.") }
                    if films.count > 1 { parts }
                    Text("Giữ vào hình để xem nhanh 2×.").smallPrint()
                    if film.stops.isEmpty {
                        Text("Có Watch ở tay cầm vợt thì nhảy được tới từng lần vung.").font(.subheadline).foregroundStyle(Palette.faint)
                    } else {
                        HStack(spacing: Space.m) { stops }
                        Text("Tên cú và chỗ đứng có sau Stop.").font(.subheadline).foregroundStyle(Palette.faint)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(Space.page)
            }
        }
        .onAppear { clip.search(film.duration) }
        .plays(film.url, on: clip)
    }

    private var parts: some View {
        Picker("Đoạn", selection: $part) {
            ForEach(Array(films.enumerated()), id: \.element.id) { index, film in
                Text("Đoạn \(index + 1), dài \(Format.clock(film.duration))").tag(film.part)
            }
        }
        .pickerStyle(.menu)
        .tint(Palette.accent)
    }

    @ViewBuilder private var stops: some View {
        stop("Vung trước", film.stop(before: clip.time))
        stop("Vung sau", film.stop(after: clip.time))
    }

    private func stop(_ title: String, _ time: Double?) -> some View {
        Button(title) {
            guard let time else { return }
            clip.scrub(to: time)
            clip.play()
        }
        .buttonStyle(.secondary)
        .disabled(time == nil)
    }
}
