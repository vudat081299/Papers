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
            OpenRow {
                Image(systemName: "applewatch.radiowaves.left.and.right").font(.headline).foregroundStyle(door.isRecording ? Palette.good : Palette.faint)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Xem trực tiếp").font(.headline)
                    Text(door.isRecording ? "Watch đang ghi" : "Từ Watch, không cần quay").font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .buttonStyle(.plain)
        .foregroundStyle(Palette.ink)
    }
}
