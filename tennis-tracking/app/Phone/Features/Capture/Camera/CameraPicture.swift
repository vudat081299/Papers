@preconcurrency import AVFoundation
import Observation
import UIKit

/// The camera's picture on the screen: kept upright while the phone turns, or switched off to save heat.
@MainActor
@Observable
final class CameraPicture {
    private(set) var isLandscape = false
    private(set) var isDimmed = false
    @ObservationIgnored private weak var layer: AVCaptureVideoPreviewLayer?
    @ObservationIgnored private var device: AVCaptureDevice?
    @ObservationIgnored private var rotation: AVCaptureDevice.RotationCoordinator?
    @ObservationIgnored private var observers: [NSKeyValueObservation] = []
    @ObservationIgnored private var brightness: CGFloat?
    /// The angle that films upright, whenever the phone lies on its side.
    @ObservationIgnored private let onLandscape: (CGFloat) -> Void

    init(onLandscape: @escaping (CGFloat) -> Void) { self.onLandscape = onLandscape }

    func attach(_ layer: AVCaptureVideoPreviewLayer) {
        self.layer = layer
        followRotation()
    }

    func show(_ device: AVCaptureDevice) {
        self.device = device
        followRotation()
    }

    func close() {
        setDimmed(false)
        observers = []
    }

    private func followRotation() {
        guard let device, let layer else { return }
        let coordinator = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: layer)
        rotation = coordinator
        observers = [
            coordinator.observe(\.videoRotationAngleForHorizonLevelPreview, options: [.initial, .new]) { [weak self] _, _ in
                Task { @MainActor in self?.turn() }
            },
            coordinator.observe(\.videoRotationAngleForHorizonLevelCapture, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.turn() }
            },
        ]
    }

    private func turn() {
        guard let rotation else { return }
        let preview = rotation.videoRotationAngleForHorizonLevelPreview
        if let connection = layer?.connection, connection.isVideoRotationAngleSupported(preview) { connection.videoRotationAngle = preview }
        let capture = rotation.videoRotationAngleForHorizonLevelCapture
        isLandscape = capture == 0 || capture == 180
        if isLandscape { onLandscape(capture) }
    }

    /// Black screen without the picture, which is what costs heat. The player's own brightness comes back afterwards.
    func setDimmed(_ dimmed: Bool) {
        guard dimmed != isDimmed else { return }
        isDimmed = dimmed
        layer?.connection?.isEnabled = !dimmed
        if dimmed {
            brightness = UIScreen.main.brightness
            // Dark, but a warning can still be read.
            UIScreen.main.brightness = min(UIScreen.main.brightness, 0.15)
        } else if let brightness {
            UIScreen.main.brightness = brightness
            self.brightness = nil
        }
    }
}
