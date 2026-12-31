import SwiftUI

extension View {
    /// The one shape of everything filmed: a video, a still, the camera. `small` in a row of a list.
    func roundedPicture(small: Bool = false) -> some View {
        clipShape(RoundedRectangle(cornerRadius: small ? Radius.picture : Radius.court, style: .continuous))
    }
}
