import SwiftUI

/// The way to the live screen, for the pages that offer it.
struct LiveDoor {
    /// The Watch records now, maybe started on the wrist.
    let isRecording: Bool
    let open: () -> Void

    /// Only with a Watch that could answer.
    static func leads(to availability: WatchLink.Availability) -> Bool { availability == .reachable || availability == .unreachable }
}

/// One quiet row. The button that films or gives results stays the main one.
@MainActor
struct LiveRow: View {
    let door: LiveDoor

    var body: some View {
        Button(action: door.open) {
            RowLabel("Xem trực tiếp", door.isRecording ? "Watch đang ghi" : "Từ Watch, không cần quay", symbol: "dot.radiowaves.left.and.right",
                     tint: door.isRecording ? Palette.signJade : Palette.signBlue)
        }
        .buttonStyle(.row)
    }
}
