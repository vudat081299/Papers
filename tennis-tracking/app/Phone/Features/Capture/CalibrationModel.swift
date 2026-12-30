import Foundation
import Observation
import TennisCore

/// Which line crossing is being tapped, what has been tapped, and how well it fits.
@MainActor
@Observable
final class CalibrationModel {
    let width: Double
    let height: Double
    private(set) var place: CameraPlace
    private(set) var points: [CalibrationPoint] = []
    private(set) var solution: CalibrationSolver.Solution?
    /// Points of an earlier picture that nobody has put right on this one yet.
    private(set) var old: Set<String> = []
    /// The player's own taps, while the lines on the picture are those the app pulled onto the paint.
    private(set) var taps: [CalibrationPoint]?
    private(set) var isSnapping = false
    /// Once is enough: whoever goes back to their own taps, or corrects the pulled lines, keeps what they did.
    private var hasSnapped = false
    /// The crossing the next tap is for.
    var target: String

    var order: [String] { place.crossings }

    init(width: Double, height: Double, place: CameraPlace = .corner) {
        self.place = place
        self.width = width
        self.height = height
        target = place.crossings[0]
    }

    /// Starts from points that nearly fit. Each tap puts one right and goes on to the next; a point that is right already can stay.
    convenience init(width: Double, height: Double, place: CameraPlace, correcting points: [CalibrationPoint]) {
        self.init(width: width, height: height, place: place)
        self.points = points
        old = Set(points.map(\.name))
        target = order.first(where: old.contains) ?? order[0]
        solve()
    }

    /// Lines nobody has touched would only repeat the old ones, for which there is a button of its own.
    var isUntouched: Bool { !old.isEmpty && old.count == points.count }

    /// Left and right change sides with it, so what was tapped before means something else now.
    func move(to place: CameraPlace) {
        self.place = place
        removeAll()
    }

    func title(_ name: String) -> String { CourtNames.title(name, from: place) }

    var isReady: Bool { !isUntouched && CalibrationSolver.isReady(points, solution: solution, place: place) }

    /// `nil` until there are enough points: a few always fit well, which says nothing.
    var fit: LinesFit? {
        guard points.count >= place.minPoints, let solution else { return nil }
        return LinesFit(points: points.count, error: solution.nearRMS, place: place, isSnapped: isSnapped)
    }

    /// The point to tap again, while the fit is not good.
    var worst: String? {
        guard let fit, fit.readiness != .good else { return nil }
        return solution?.worst
    }

    /// Squares the camera sees, once the lines are known well enough.
    var visible: [Point2] {
        guard isReady, let solution else { return [] }
        return CalibrationSolver.visibleCells(solution.homography, width: width, height: height)
    }

    func point(_ name: String) -> CalibrationPoint? { points.first { $0.name == name } }

    func place(x: Double, y: Double) {
        let wasOpen = point(target) == nil || old.contains(target)
        set(x: x, y: y)
        if wasOpen { skip() }
    }

    private func set(x: Double, y: Double) {
        taps = nil
        let placed = CalibrationPoint(name: target, px: min(max(0, x), width), py: min(max(0, y), height))
        points.removeAll { $0.name == target }
        points.append(placed)
        old.remove(target)
        solve()
    }

    /// Fine correction for a point that is already placed.
    func nudge(dx: Double, dy: Double) {
        guard let current = point(target) else { return }
        set(x: current.px + dx, y: current.py + dy)
    }

    func removeTarget() {
        taps = nil
        points.removeAll { $0.name == target }
        old.remove(target)
        solve()
    }

    func removeAll() {
        (points, old, taps) = ([], [], nil)
        hasSnapped = false
        solution = nil
        target = order[0]
    }

    /// The old point is right on this picture as well.
    func accept() {
        old.remove(target)
        skip()
    }

    /// Goes to the next crossing: one that is still to be put right, or else one without a point. Stays when every one is done.
    func skip() {
        guard let now = order.firstIndex(of: target) else { return }
        let rest = order[(now + 1)...] + order[..<now]
        if let next = rest.first(where: { old.isEmpty ? point($0) == nil : old.contains($0) }) { target = next }
    }

    // MARK: Onto the paint

    var isSnapped: Bool { taps != nil }

    /// Pulls the lines onto the paint, if the picture shows them clearly. `true`: there are new lines to look at.
    /// Never from old points nobody has checked: the phone may stand somewhere else.
    func snap(with finder: CourtLineFinder) async -> Bool {
        guard !hasSnapped, old.isEmpty, let own = solution?.homography else { return false }
        (hasSnapped, isSnapping) = (true, true)
        defer { isSnapping = false }
        guard let painted = await Task.detached(priority: .userInitiated, operation: { finder.snap(own) }).value else { return false }
        show(painted)
        return true
    }

    /// The tapped crossings move to where the painted lines cross.
    func show(_ painted: Homography) {
        taps = points
        points = points.compactMap { point in
            Court.position(named: point.name).map(painted.toImage).map { CalibrationPoint(name: point.name, px: $0.x, py: $0.y) }
        }
        solve()
    }

    func returnToTaps() {
        guard let taps else { return }
        (points, self.taps) = (taps, nil)
        solve()
    }

    func record(validFrom: Double) -> CalibrationRecord? {
        guard isReady, let solution else { return nil }
        return CalibrationSolver.record(points, solution: solution, width: width, height: height, validFrom: validFrom, place: place, isSnapped: isSnapped)
    }

    /// One short sentence: what is still missing, or how good the fit is.
    var advice: String {
        if isSnapped { return "App đã kéo vạch vàng vào vạch sơn. Khớp thì bấm Dùng vạch này, lệch thì bấm Về điểm tôi chạm." }
        if isUntouched { return "Chạm lại từng điểm cho trùng vạch thật. Điểm nào đã trùng thì bấm Đúng rồi." }
        if let solution, CalibrationSolver.isMirrored(points, solution: solution) {
            return "Trái và phải đang bị đổi chỗ. Xoá mọi điểm rồi chạm lại, trái là bên trái khi nhìn từ máy. "
                + "Nếu vẫn vậy, xem lại chỗ đặt máy đã chọn."
        }
        let near = CalibrationSolver.nearBaselineCount(points)
        if near < place.minBaseline {
            return "Cần ít nhất \(place.minBaseline) điểm trên \(place.baseline), nếu không vị trí lệch cả mét."
        }
        if CalibrationSolver.nearServiceCount(points) < place.minService { return "Cần ít nhất \(place.minService) điểm trên vạch giao bóng phía bạn đứng." }
        if CalibrationSolver.nearCount(points) < place.minNear { return "Cần ít nhất \(place.minNear) điểm ở nửa sân gần máy." }
        let missing = place.minPoints - points.count
        if missing > 0 { return "Còn thiếu \(missing) điểm. Càng nhiều điểm càng chắc." }
        guard let solution else { return "Các điểm này chưa đủ để tính. Hãy chạm thêm điểm ở chỗ khác trên sân." }
        switch CalibrationSolver.quality(solution.nearRMS, place) {
        case .good: return "Vạch vàng phải trùng vạch thật."
        case .fair:
            guard let worst = solution.worst else { return "Các điểm chưa khớp nhau." }
            return "Chạm lại điểm không khớp với các điểm khác: \(title(worst).lowercased())."
        case .bad:
            guard let worst = solution.worst else { return "Các điểm chưa khớp nhau." }
            return "Chưa dùng được. Chạm lại \(title(worst).lowercased()) trước."
        }
    }

    private func solve() { solution = CalibrationSolver.solve(points) }
}
