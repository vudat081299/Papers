import SwiftUI
import TennisCore

/// A session filmed without a Watch: how much of it was play, and every part of it to watch. There are no strokes, so nothing here counts any.
@MainActor
struct FilmOnlyPage: View {
    let model: ReviewModel
    /// `nil` when the film was deleted before anybody listened to it.
    let timeline: PlayTimeline?
    let onOpen: (SessionRoute) -> Void
    let onRequest: (AnalysisRequest) -> Void

    var body: some View {
        HeroPage {
            PlaysHero(timeline: timeline).padding(.top, Space.s)
        } content: {
            if let story = model.story { AnalysisPart(story: story, isMain: false, onRequest: onRequest) }
            if let timeline {
                if timeline.plays.isEmpty { silent } else { plays(timeline) }
            }
            SessionHealthPart(app: model.app, session: model.sessionID) { onOpen(.health) }
            why
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if let timeline, model.videoURL != nil {
                Button { onOpen(.plays(nil)) } label: { Label(timeline.plays.isEmpty ? "Xem cả video" : "Xem liền mạch", systemImage: "play.fill") }
                    .buttonStyle(.primary)
                    .padding(.horizontal, Space.page)
                    .padding(.top, Space.xl)
                    .padding(.bottom, Space.s)
                    .fadesOutBelow()
            }
        }
    }

    private func plays(_ timeline: PlayTimeline) -> some View {
        PagePart("\(timeline.plays.count) đoạn có bóng", isFirst: model.story == nil) {
            PlayStrip(timeline: timeline)
            if model.videoURL != nil { PlayActions(model: model, timeline: timeline) }
            LazyVStack(spacing: 0) {
                ForEach(timeline.plays) { play in
                    if model.videoURL == nil {
                        PlayRow(play: play, timeline: timeline)
                    } else {
                        Button { onOpen(.plays(play.id)) } label: { PlayRow(play: play, timeline: timeline) }.buttonStyle(.plain)
                    }
                    Hairline()
                }
            }
            MoreText(PlayTimeline.method)
        }
    }

    private var silent: some View {
        PagePart("Không nghe thấy tiếng đập bóng", isFirst: model.story == nil) {
            Text("Micro có thể bị che, hoặc máy đặt quá xa. Video vẫn còn nguyên để bạn tự xem.").font(.subheadline)
        }
    }

    private var why: some View {
        PagePart("Vì sao không có từng cú?") {
            Text("Buổi này quay không cần Watch. Từng cú, tốc độ vung và nhịp tim đều do Watch đo.").font(.subheadline)
            if !model.partners.isEmpty { Button("Ghép với bản ghi của Watch") { onRequest(.merge) }.buttonStyle(.secondary) }
        }
    }
}

/// The minutes of play in the ring of the session; each tick shows how many balls were heard in its minute.
@MainActor
struct PlaysHero: View {
    let timeline: PlayTimeline?

    var body: some View {
        VStack(spacing: Space.l) {
            RingFrame { SessionRing(series: timeline?.minutes ?? .empty) } middle: {
                if let timeline, !timeline.plays.isEmpty {
                    let number = timeline.number
                    RingNumber(number.value, number.caption)
                } else {
                    RingNumber("–", timeline == nil ? "video đã xoá trước khi tìm" : "chưa nghe ra tiếng bóng")
                }
            }
            if let timeline, !timeline.plays.isEmpty {
                LegendRow([.init(Palette.nightJade, "mỗi vạch \(timeline.minutes.minutesPerTick) phút, dài là nhiều tiếng bóng")])
                    .fixedSize(horizontal: false, vertical: true).padding(.horizontal, Space.page)
            }
        }
    }
}
