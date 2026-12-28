import SwiftUI

/// Said before play, on this screen and while recording.
struct WristWarning: View {
    var body: some View {
        Label {
            Text(HandText.otherWrist)
                .font(.footnote)
        } icon: {
            Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.orange)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
