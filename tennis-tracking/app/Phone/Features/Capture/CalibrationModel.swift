import Foundation
import Observation
import TennisCore

/// Marking the court on a still picture. The player drags four handles onto the lines; then the paint, or further crossings, test them.
@MainActor
@Observable
final class CalibrationModel {
    /// `pulled`: the app has moved the lines onto the paint, for the player to look at.
    enum Stage: Equatable { case corners, pulled, crossings }

    let width: Double
    let height: Double
    /// `nil` when the lens is not known, or not one the finder was tried with.
    private let finder: CourtLineFinder?
    private(set) var stand: CourtGuide.Stand
    /// Four ends of lines. They may lie outside the picture.
    private(set) var handles: [CalibrationPoint]
    /// Through the handles; `nil` when no camera sees a court like that.
    private(set) var own: Homography?
    /// Nobody has looked at a drawing that is still where the app put it.
    private(set) var isTouched = false
    private(set) var isSnapping = false
    private var painted: Homography?
    /// Whoever goes back to their own corners does not get the pulled lines again.
    private var hasDeclined = false
    private(set) var check: CrossingCheck?
    /// The handle the arrows move.
    var target: String

    /// `lines`: an earlier drawing to start from, if it was made from the same place; otherwise the guide is the start.
    init(width: Double, height: Double, stand: CourtGuide.Stand = .init(), from lines: CalibrationRecord? = nil, finder: CourtLineFinder? = nil) {
        (self.width, self.height, self.stand, self.finder) = (width, height, stand, finder)
        let old = lines.flatMap { $0.cameraPlace == stand.place ? Homography(m: $0.homography) : nil }
        handles = old.flatMap { Self.handles(on: $0, stand.place) } ?? Self.guide(stand, width, height)
        target = stand.place.handles[0]
        own = Self.court(through: handles)
    }

    var place: CameraPlace { stand.place }
    var stage: Stage { check != nil ? .crossings : painted != nil ? .pulled : .corners }
    var drawing: Homography? { painted ?? check?.drawing ?? own }

    /// What can be dragged now.
    var movable: [CalibrationPoint] {
        switch stage {
        case .corners: return handles
        case .pulled: return []
        case .crossings: return check?.asked.map { [$0] } ?? []
        }
    }

    /// The name of the point under work.
    var current: String? { stage == .corners ? target : check?.asked?.name }

    func point(_ name: String) -> CalibrationPoint? { movable.first { $0.name == name } }
    func title(_ name: String) -> String { CourtNames.title(name, from: place) }

    // MARK: Dragging

    func move(_ name: String, x: Double, y: Double) {
        guard stage == .corners else {
            check?.move(x: x, y: y)
            return
        }
        guard let index = handles.firstIndex(where: { $0.name == name }) else { return }
        handles[index] = CalibrationPoint(name: name, px: x, py: y)
        (target, isTouched) = (name, true)
        own = Self.court(through: handles)
    }

    /// Fine correction of the point under work.
    func nudge(dx: Double, dy: Double) {
        guard let current, let point = point(current) else { return }
        move(current, x: point.px + dx, y: point.py + dy)
    }

    /// Back to the guide.
    func restart(at place: CameraPlace) {
        stand.place = place
        handles = Self.guide(stand, width, height)
        own = Self.court(through: handles)
        target = place.handles[0]
        (isTouched, hasDeclined, painted, check) = (false, false, nil, nil)
    }

    // MARK: Testing

    var canGoOn: Bool {
        switch stage {
        case .corners: return isTouched && own != nil && !isSnapping
        case .pulled: return true
        case .crossings: return check?.asked != nil || isDone
        }
    }

    /// The lines are tested and can be used.
    var isDone: Bool { stage == .pulled || check?.isReady == true }

    /// The corners stand, or the asked crossing is right.
    func goOn() async {
        guard stage == .corners else {
            check?.confirm()
            return
        }
        guard canGoOn, let own else { return }
        painted = await pull(own)
        if painted == nil { check = CrossingCheck(handles: handles, drawing: own, place: place, width: width, height: height) }
    }

    /// `nil`: the picture does not show the paint clearly.
    private func pull(_ lines: Homography) async -> Homography? {
        guard let finder, !hasDeclined else { return nil }
        isSnapping = true
        defer { isSnapping = false }
        return await Task.detached(priority: .userInitiated) { finder.snap(lines) }.value
    }

    func skip() { check?.skip() }

    /// To the four corners as the player left them.
    func goBack() {
        if painted != nil { hasDeclined = true }
        (painted, check) = (nil, nil)
    }

    func record(validFrom: Double) -> CalibrationRecord? {
        if let painted {
            let points = place.handles.compactMap { Self.point($0, on: painted) }
            return CalibrationRecord(validFrom: validFrom, imageWidth: width, imageHeight: height, points: points, homography: painted.m, rmsM: 0,
                                     place: place, snapped: true)
        }
        guard let check, check.isReady, let solution = check.solution else { return nil }
        return CalibrationSolver.record(check.confirmed, solution: solution, width: width, height: height, validFrom: validFrom, place: place)
    }

    // MARK: In words

    var fit: LinesFit? { record(validFrom: 0).map(LinesFit.init) }

    /// Squares the camera sees.
    var visible: [Point2] { drawing.map { CalibrationSolver.visibleCells($0, width: width, height: height) } ?? [] }

    /// One short sentence: what to do now.
    var advice: String {
        switch stage {
        case .pulled: return "App đã kéo vạch vàng vào vạch sơn. Nhìn lại rồi bấm Dùng vạch này."
        case .corners:
            guard own != nil else { return "Khung sân đang bị lật hoặc chéo. Góc trái phải nằm bên trái, góc xa nằm phía trên." }
            return "Kéo từng góc cho vạch vàng trùng vạch thật. Góc nào ngoài hình thì kéo ra nền đen, tới khi các vạch thấy được trùng nhau."
        case .crossings:
            guard let check else { return "" }
            if check.isReady { return "Vạch vàng phải trùng vạch thật." }
            if check.isAskedAgain { return "Điểm này không khớp với các điểm khác. Xem đúng vạch chưa, kéo lại nếu cần, rồi bấm Đúng rồi." }
            if check.asked != nil { return "Vòng tròn đã nằm đúng giao điểm này chưa? Chưa thì kéo vào cho đúng." }
            return check.hasEnough ? "Các điểm chưa khớp nhau. Hãy kéo lại bốn góc."
                : "Hình thấy quá ít giao điểm nên app chưa chắc được vạch. Xoay máy vào sân, dùng 0,5×, hoặc lùi máy, rồi đánh dấu lại."
        }
    }

    // MARK: Handles

    private static func court(through handles: [CalibrationPoint]) -> Homography? {
        guard let map = CalibrationSolver.fit(handles) else { return nil }
        // Turned over or crossed, some corner lies behind the camera.
        return handles.allSatisfy { Court.position(named: $0.name).map(map.isInFront) ?? false } ? map : nil
    }

    private static func handles(on map: Homography, _ place: CameraPlace) -> [CalibrationPoint]? {
        let points = place.handles.compactMap { point($0, on: map) }
        return points.count == place.handles.count ? points : nil
    }

    private static func point(_ name: String, on map: Homography) -> CalibrationPoint? {
        guard let court = Court.position(named: name), map.isInFront(court: court) else { return nil }
        let image = map.toImage(court)
        return CalibrationPoint(name: name, px: image.x, py: image.y)
    }

    private static func guide(_ stand: CourtGuide.Stand, _ width: Double, _ height: Double) -> [CalibrationPoint] {
        stand.place.handles.compactMap { name in
            Court.position(named: name).flatMap { CourtGuide.image(of: $0, stand) }.map { CalibrationPoint(name: name, px: $0.x * width, py: $0.y * height) }
        }
    }
}
