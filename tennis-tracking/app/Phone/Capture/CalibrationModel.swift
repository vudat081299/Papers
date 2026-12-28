import Foundation
import Observation
import TennisCore

/// Which line crossing is being tapped, what has been tapped, and how well it fits.
@MainActor
@Observable
final class CalibrationModel {
    let width: Double
    let height: Double
    private(set) var points: [CalibrationPoint] = []
    private(set) var solution: CalibrationSolver.Solution?
    /// The crossing the next tap is for.
    var target: String

    /// The two near corners first: they matter most for the player near the camera.
    static let order: [String] = {
        let names = Court.points.map(\.name)
        return names.filter { $0.hasPrefix("near_") } + names.filter { !$0.hasPrefix("near_") }
    }()

    init(width: Double, height: Double) {
        self.width = width
        self.height = height
        target = Self.order[0]
    }

    var isReady: Bool { CalibrationSolver.isReady(points, solution: solution) }

    func point(_ name: String) -> CalibrationPoint? { points.first { $0.name == name } }

    func place(x: Double, y: Double) {
        let wasNew = point(target) == nil
        let placed = CalibrationPoint(name: target, px: min(max(0, x), width), py: min(max(0, y), height))
        points.removeAll { $0.name == target }
        points.append(placed)
        solve()
        if wasNew { skip() }
    }

    /// Fine correction for a point that is already placed.
    func nudge(dx: Double, dy: Double) {
        guard let current = point(target) else { return }
        place(x: current.px + dx, y: current.py + dy)
    }

    func removeTarget() {
        points.removeAll { $0.name == target }
        solve()
    }

    func removeAll() {
        points = []
        solution = nil
        target = Self.order[0]
    }

    /// Goes to the next crossing without a point; stays when every one is done.
    func skip() {
        guard let now = Self.order.firstIndex(of: target) else { return }
        let rest = Self.order[(now + 1)...] + Self.order[..<now]
        if let next = rest.first(where: { point($0) == nil }) { target = next }
    }

    func record(validFrom: Double) -> CalibrationRecord? {
        guard isReady, let solution else { return nil }
        return CalibrationSolver.record(points, solution: solution, width: width, height: height, validFrom: validFrom)
    }

    /// One short sentence: what is still missing, or how good the fit is.
    var advice: String {
        if let solution, CalibrationSolver.isMirrored(points, solution: solution) {
            return "Bên trái và bên phải đang bị đổi chỗ. Hãy xoá mọi điểm rồi chạm lại, trái là bên trái khi nhìn từ máy."
        }
        let near = CalibrationSolver.nearBaselineCount(points)
        if near < TennisConfig.calibrationMinNearBaseline {
            return "Cần ít nhất 2 điểm trên vạch cuối gần máy; chỉ chạm phía xa thì vị trí có thể lệch cả mét."
        }
        let missing = TennisConfig.calibrationMinPoints - points.count
        if missing > 0 { return "Còn thiếu \(missing) điểm. Chạm mọi giao điểm nhìn thấy thì càng chắc." }
        guard let solution else { return "Các điểm này chưa đủ để tính. Hãy chạm thêm điểm ở chỗ khác trên sân." }
        switch CalibrationSolver.quality(solution.rmsM) {
        case .good: return "Tốt. Hãy nhìn xem vạch xanh có trùng vạch thật không."
        case .fair, .poor:
            guard let worst = solution.worst else { return "Các điểm chưa khớp nhau." }
            return "Điểm lệch nhiều nhất: \(CourtNames.title(worst.name)). Hãy chạm lại điểm đó."
        case .bad:
            guard let worst = solution.worst else { return "Các điểm chưa khớp nhau." }
            return "Các điểm chưa khớp nhau nên chưa dùng được. Lệch nhiều nhất: \(CourtNames.title(worst.name)). Hãy chạm lại điểm đó và các điểm quanh nó."
        }
    }

    private func solve() { solution = CalibrationSolver.solve(points) }
}
