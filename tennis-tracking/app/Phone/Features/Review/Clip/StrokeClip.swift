import SwiftUI
import TennisCore

extension View {
    /// Plays the clip of the stroke on screen, again for every new one, and puts its wrist speed into `curve`.
    func showsStroke(_ item: StrokeItem?, of model: ReviewModel, on clip: ClipPlayer, curve: Binding<ClipCurve?>) -> some View {
        modifier(StrokeClip(item: item, model: model, clip: clip, curve: curve))
    }
}

private struct StrokeClip: ViewModifier {
    let item: StrokeItem?
    let model: ReviewModel
    let clip: ClipPlayer
    @Binding var curve: ClipCurve?

    func body(content: Content) -> some View {
        content
            .onChange(of: item?.id, initial: true) {
                curve = nil
                clip.show(item.flatMap(model.clip))
            }
            // A corrected kind changes the mark on the curve, not the clip.
            .task(id: item.map { [$0.id, $0.kind.rawValue] }) {
                guard let item else { return }
                let loaded = await model.curve(of: item)
                guard !Task.isCancelled else { return }
                curve = loaded
                // May have to look through earlier sessions, so the stroke itself does not wait for it.
                let company = await model.company(of: item)
                if !Task.isCancelled { curve?.company = company }
            }
    }
}
