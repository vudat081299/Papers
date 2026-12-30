import SwiftUI
import TennisCore

/// A still to mark the lines on, and the old lines when there are any.
struct Marking: Identifiable {
    let still: Snapshot
    var old: OldLines?
    var finder: CourtLineFinder?
    var id: Double { still.time }
}

/// First the old lines, if there are any, then the crossings.
@MainActor
struct MarkingView: View {
    let marking: Marking
    /// Where the phone stands, as far as is known.
    let place: CameraPlace
    let onDone: (CalibrationRecord) -> Void
    @State private var model: CalibrationModel?
    @Environment(\.dismiss) private var dismiss

    private var image: CGImage { marking.still.image }

    var body: some View {
        if let old = marking.old, model == nil {
            OldLinesView(image: image, old: old) {
                keep(old)
            } onCorrect: {
                model = CalibrationModel(width: Double(image.width), height: Double(image.height), place: old.record.cameraPlace, correcting: old.record.points)
            } onNew: {
                model = CalibrationModel(width: Double(image.width), height: Double(image.height), place: place)
            } onCancel: {
                dismiss()
            }
        } else {
            CalibrationView(image: image, validFrom: marking.still.time, place: place, model: model, finder: marking.finder, onDone: onDone)
        }
    }

    private func keep(_ old: OldLines) {
        var record = old.record
        record.validFrom = marking.still.time
        onDone(record)
        dismiss()
    }
}
