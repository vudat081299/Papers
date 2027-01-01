import SwiftUI
import TennisCore

/// A still to mark the lines on, and the old lines when there are any.
struct Marking: Identifiable {
    let still: Snapshot
    let stand: CourtGuide.Stand
    /// The drawing of now, to go on from.
    var lines: CalibrationRecord?
    var old: OldLines?
    var finder: CourtLineFinder?
    var id: Double { still.time }
}

/// First the old lines, if there are any, then the lines to drag.
@MainActor
struct MarkingView: View {
    let marking: Marking
    let onDone: (CalibrationRecord) -> Void
    @State private var isCorrecting = false
    @Environment(\.dismiss) private var dismiss

    private var image: CGImage { marking.still.image }

    var body: some View {
        if let old = marking.old, !isCorrecting {
            OldLinesView(image: image, old: old) {
                keep(old)
            } onCorrect: {
                isCorrecting = true
            } onCancel: {
                dismiss()
            }
        } else {
            CalibrationView(image: image, validFrom: marking.still.time,
                            model: CalibrationModel(width: Double(image.width), height: Double(image.height), stand: marking.stand,
                                                    from: marking.old?.record ?? marking.lines, finders: marking.finder.map { [$0] } ?? []), onDone: onDone)
        }
    }

    private func keep(_ old: OldLines) {
        var record = old.record
        record.validFrom = marking.still.time
        onDone(record)
        dismiss()
    }
}
