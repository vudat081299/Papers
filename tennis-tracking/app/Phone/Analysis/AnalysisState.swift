import Foundation

enum AnalysisStep: Int, CaseIterable, Sendable {
    case join, sync, detect, plays, locate

    var title: String {
        switch self {
        case .join: return "Ghép các đoạn phim"
        case .sync: return "Khớp giờ Watch và video"
        case .detect: return "Tìm cú và đoán loại"
        case .plays: return "Tìm đoạn có bóng"
        case .locate: return "Tìm vị trí trên sân"
        }
    }
}

enum AnalysisState: Equatable, Sendable {
    /// Counts of motion files; `total` is unknown until the Watch has sent its list.
    case waitingForWatch(received: Int, total: Int?)
    case noVideo
    case queued
    case running(AnalysisStep, Double)
    case needsCalibration
    /// The video times to show. One while the analysis waits for the first answer, any number once it is finished.
    case needsWearer([Double])
    case blocked(String)
    case paused
    case failed(String)
    case done
}
