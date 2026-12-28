import SwiftUI
import UIKit

/// The session folder as it is on disk, so a Mac reads it without any change.
@MainActor
struct ShareSheet: UIViewControllerRepresentable {
    let folder: URL

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [folder], applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

/// Copies the folder to a place chosen in Files, such as a USB drive.
@MainActor
struct FolderExporter: UIViewControllerRepresentable {
    let folder: URL

    func makeUIViewController(context: Context) -> UIDocumentPickerViewController {
        UIDocumentPickerViewController(forExporting: [folder], asCopy: true)
    }

    func updateUIViewController(_ controller: UIDocumentPickerViewController, context: Context) {}
}
