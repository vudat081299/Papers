import SwiftUI

extension View {
    /// The one shape of everything filmed: a video, a still, the camera. `small` in a row of a list; square when it fills the screen.
    func roundedPicture(small: Bool = false, fillsScreen: Bool = false) -> some View {
        clipShape(RoundedRectangle(cornerRadius: fillsScreen ? 0 : small ? Radius.picture : Radius.court, style: .continuous))
    }
}
