import AVFoundation
import SwiftUI

@MainActor
struct CameraPreview: UIViewRepresentable {
    let model: CaptureModel

    func makeUIView(context: Context) -> PreviewView {
        let view = PreviewView()
        view.previewLayer.session = model.session
        // The whole frame is shown, so guide lines and picture share one scale.
        view.previewLayer.videoGravity = .resizeAspect
        model.picture.attach(view.previewLayer)
        return view
    }

    func updateUIView(_ view: PreviewView, context: Context) {}

    final class PreviewView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var previewLayer: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }
}
