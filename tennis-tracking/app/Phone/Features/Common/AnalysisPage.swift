import SwiftUI

/// What the player can do about it.
@MainActor
struct AnalysisButtons: View {
    let story: AnalysisStory
    /// The filled button of the screen is one of these.
    let isMain: Bool
    let onRequest: (AnalysisRequest) -> Void

    var body: some View {
        VStack(spacing: Space.s) {
            ForEach(story.choices, id: \.title) { choice in button(choice) }
            if story.canSkipPlaces { Button("Bỏ qua, chỉ xem các cú") { onRequest(.skipPlaces) }.buttonStyle(.text) }
        }
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder private func button(_ choice: AnalysisStory.Choice) -> some View {
        let button = Button(choice.title) { onRequest(choice.request) }
        if isMain, story.isStopped, choice == story.choices.first { button.buttonStyle(.primary) } else { button.buttonStyle(.secondary) }
    }
}

/// The analysis as a part of a page whose top already shows the strokes.
@MainActor
struct AnalysisPart: View {
    let story: AnalysisStory
    let isMain: Bool
    let onRequest: (AnalysisRequest) -> Void

    var body: some View {
        PagePart(story.title, remark: story.words, isFirst: true) {
            if let share = story.share { ShareBar(share: share, color: Palette.jade, height: 8) }
            AnalysisButtons(story: story, isMain: isMain, onRequest: onRequest)
        } trailing: {
            if story.share != nil {
                Text(story.count.value).font(.headline.monospacedDigit()).accessibilityLabel("\(story.count.value), \(story.count.caption)")
            }
        }
    }
}

/// The analysis as a whole page below its ring: the steps, what the player can do, and results that can be recorded in the meantime.
@MainActor
struct AnalysisPage: View {
    let story: AnalysisStory
    /// Strokes that can be recorded already.
    let toRecord: Int
    /// From the net every stroke needs its tap.
    var howToRecord = OutcomeRules.onlyMisses
    let onRequest: (AnalysisRequest) -> Void
    let onRecord: () -> Void

    var body: some View {
        PagePart(isFirst: true) {
            AnalysisSteps(steps: story.steps)
            AnalysisButtons(story: story, isMain: true, onRequest: onRequest)
        }
        if toRecord > 0 {
            PagePart(story.isStopped ? "Chấm luôn cũng được" : "Trong lúc chờ, chấm luôn được rồi",
                     remark: "\(howToRecord) Làm dở thì lần sau làm tiếp.") {
                let button = Button("Chấm \(toRecord) cú", action: onRecord)
                if story.isStopped { button.buttonStyle(.secondary) } else { button.buttonStyle(.primary) }
            }
        } else if let next = story.next {
            PagePart { Text(next).font(.subheadline).foregroundStyle(Palette.faint) }
        }
    }
}
