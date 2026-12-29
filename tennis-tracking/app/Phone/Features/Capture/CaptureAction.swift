import Foundation

/// What a player can ask for on the camera screen. The screen is drawn from values, so it needs no camera to be looked at.
enum CaptureAction: Equatable, Sendable {
    case close, start, stop, markLines
    case turnTo(CourtGuide.Corner), use(CameraLens), checkFraming, lockFocus(Bool)
    case keepPlaysOnly(Bool), skipWatch(Bool)
    case consent(Bool), drill(String), trial(String?)
    case dim(Bool), callWatch
    case beginBlock, finishBlock
}
