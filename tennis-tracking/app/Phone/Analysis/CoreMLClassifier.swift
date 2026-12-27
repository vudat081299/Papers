import CoreML
import Foundation
import TennisCore

/// `StrokeClassifier` trained on the Mac. Loaded by URL, so the app builds and runs without it.
struct CoreMLClassifier: StrokeClassifying {
    let version: String
    /// Whose recordings it was trained on; their licence asks for the name.
    let credit: String?
    private let model: MLModel

    /// The bundled model, compiled by Xcode or not; `NoClassifier` when there is none.
    static func bundled(_ name: String, in bundle: Bundle = .main) async throws -> any StrokeClassifying {
        if let url = bundle.url(forResource: name, withExtension: "mlmodelc") { return try CoreMLClassifier(compiled: url) }
        if let url = bundle.url(forResource: name, withExtension: "mlpackage") {
            return try CoreMLClassifier(compiled: try await MLModel.compileModel(at: url))
        }
        return NoClassifier()
    }

    init(compiled url: URL) throws {
        let configuration = MLModelConfiguration()
        configuration.computeUnits = .all
        model = try MLModel(contentsOf: url, configuration: configuration)
        let stored = model.modelDescription.metadata[.versionString] as? String
        version = stored.flatMap { $0.isEmpty ? nil : $0 } ?? "unversioned"
        credit = (model.modelDescription.metadata[.license] as? String).flatMap { $0.isEmpty ? nil : $0 }
    }

    func probabilities(window: [Float]) throws -> [Double]? {
        // Core ML leaves autoreleased objects behind, and a two-hour session asks tens of thousands of times in one go.
        try autoreleasepool { try answer(window) }
    }

    private func answer(_ window: [Float]) throws -> [Double]? {
        let shape = [1, TennisConfig.windowChannels, TennisConfig.windowSamples]
        guard window.count == shape.reduce(1, *) else { return nil }
        let input = try MLMultiArray(shape: shape.map { NSNumber(value: $0) }, dataType: .float32)
        input.withUnsafeMutableBufferPointer(ofType: Float.self) { buffer, _ in _ = buffer.update(fromContentsOf: window) }
        let result = try model.prediction(from: MLDictionaryFeatureProvider(dictionary: ["window": input]))
        guard let output = result.featureValue(for: "probabilities")?.multiArrayValue else { return nil }
        return (0..<output.count).map { output[$0].doubleValue }
    }
}
