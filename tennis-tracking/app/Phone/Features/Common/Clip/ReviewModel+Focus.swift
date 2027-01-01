import TennisCore

/// Where to look in the video of a stroke.
extension ReviewModel {
    /// The player, while they hit. `nil` when the app does not know the place well: then the whole picture is shown.
    func playerFocus(_ item: StrokeItem) -> PictureFocus? {
        guard let bundle, let time = item.tVideo, let calibration = bundle.calibration(at: time) else { return nil }
        let places = bundle.positions.filter { abs($0.tVideo - time) <= 1 }.compactMap(\.point)
        return PictureFocus.player(at: places, seenBy: calibration)
    }

    /// The phone stood at the net: the picture shows the stroke, not where the ball came down.
    func isLandingUnseen(_ item: StrokeItem) -> Bool { item.tVideo.flatMap { bundle?.calibration(at: $0) }?.cameraPlace == .net }

    /// Where the ball most likely comes down.
    func landingFocus(_ item: StrokeItem) -> PictureFocus? {
        guard let time = item.tVideo, let calibration = bundle?.calibration(at: time) else { return nil }
        return PictureFocus.landing(isPlayerFar: item.isFar, seenBy: calibration)
    }
}
