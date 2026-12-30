import SwiftUI

/// Carries out what the player asks of the analysis of one session, with the screens that this needs.
private struct AnalysisRequests: ViewModifier {
    private enum Screen: Identifiable {
        case wearer([Double]), calibrate, clock, merge
        var id: String { String(describing: self) }
    }

    @Binding var request: AnalysisRequest?
    /// `nil` until the session is read.
    let model: ReviewModel?
    let onReplaced: (String) -> Void

    func body(content: Content) -> some View {
        content
            .onChange(of: request) { startOrStop() }
            .sheet(item: Binding(get: { screen }, set: { if $0 == nil { request = nil } })) { screen in
                if let model { sheet(screen, model) }
            }
            .asksToSkipPlaces(Binding(get: { request == .skipPlaces }, set: { if !$0 { request = nil } })) { await model?.skipPositions() }
    }

    private var screen: Screen? {
        switch request {
        case .pickWearer(let times): return .wearer(times)
        case .calibrate: return .calibrate
        case .matchClock: return .clock
        case .merge: return .merge
        case .start, .stop, .skipPlaces, .doWithoutWatch, .joinAgain, nil: return nil
        }
    }

    private func startOrStop() {
        guard let model else { return }
        switch request {
        case .start: model.app.analysis.start(model.sessionID)
        case .stop: model.app.analysis.stop(model.sessionID)
        case .doWithoutWatch: Task { await model.app.doWithoutWatch(model.sessionID) }
        case .joinAgain: Task { await model.app.joinAgain(model.sessionID) }
        default: return
        }
        request = nil
    }

    @ViewBuilder private func sheet(_ screen: Screen, _ model: ReviewModel) -> some View {
        switch screen {
        case .merge: MergeView(partners: model.partners) { partner in Task { await merge(model, with: partner) } }
        case .wearer(let times): if let url = model.videoURL { WearerPickView(model: model, url: url, places: times) }
        case .calibrate: if let url = model.videoURL { CalibrateVideoView(model: model, url: url) }
        case .clock: if let url = model.videoURL { ManualClockView(model: model, url: url) }
        }
    }

    private func merge(_ model: ReviewModel, with partner: SessionCard) async {
        request = nil
        if await model.app.merge(video: model.sessionID, intoWatch: partner.id) { onReplaced(partner.id) }
    }
}

extension View {
    /// `onReplaced` receives the new id when the recording is joined with another.
    func carriesOut(_ request: Binding<AnalysisRequest?>, for model: ReviewModel?, onReplaced: @escaping (String) -> Void) -> some View {
        modifier(AnalysisRequests(request: request, model: model, onReplaced: onReplaced))
    }

    func asksToSkipPlaces(_ isPresented: Binding<Bool>, onSkip: @escaping () async -> Void) -> some View {
        confirmationDialog("Bỏ qua vị trí?", isPresented: isPresented, titleVisibility: .visible) {
            Button("Bỏ qua cho buổi này") { Task { await onSkip() } }
        } message: {
            Text("Bạn vẫn xem được mọi cú, nhưng sẽ không có bản đồ sân và tốc độ chạy cho phần còn lại.")
        }
    }
}
