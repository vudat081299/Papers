import Foundation
import TennisCore

/// What a player can ask for on the camera screen. The screen is drawn from values, so it needs no camera to be looked at.
enum CaptureAction: Equatable, Sendable {
    case close, start, stop
    /// `lookAtOldLines`: those marked last, on the picture of now. `keepLines`: they still fit although the phone may have moved.
    case markLines, lookAtOldLines, keepLines
    /// `reopen`: go on with the session that was stopped last. `lookBack`: see what was filmed so far, in a pause.
    case reopen, pause, goOn, lookBack
    /// `stand`: where the phone stands now, on the court.
    case stand(Point2), use(CameraLens), checkFraming, lockFocus(Bool)
    case save(Bool), tune, skipWatch(Bool)
    case drill(String), trial(String?)
    case dim(Bool), callWatch
    /// The screen was touched somewhere; the question about Stop opened or closed.
    case touched, asking(Bool)
    case beginBlock, finishBlock
}
