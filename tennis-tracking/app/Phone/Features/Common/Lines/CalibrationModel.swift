import Foundation
import Observation
import TennisCore

/// Marking the court on a still picture. The player drags the ends of the own baseline and service line; the app pulls the lines onto the paint
/// where it can. A finger is a few pixels off, so nothing is asked twice and nothing is refused: the player sees whether the lines fit.
@MainActor
@Observable
final class CalibrationModel {
    /// `pulled`: the app has moved the lines onto the paint, for the player to look at.
    enum Stage: Equatable { case dragging, pulled }

    let width: Double
    let height: Double
    /// One for every lens that may have taken the picture; empty when none can be tried.
    private let finders: [CourtLineFinder]
    private(set) var stand: CourtGuide.Stand
    /// Ends of lines. They may lie outside the picture.
    private(set) var handles: [CalibrationPoint]
    /// Through the handles; `nil` when no camera sees a court like that.
    private(set) var own: Homography?
    /// Nobody has looked at a drawing that is still where the app put it.
    private(set) var isTouched = false
    private(set) var isSnapping = false
    private var painted: Homography?
    /// Whoever goes back to their own handles does not get the pulled lines again.
    private var hasDeclined = false
    /// The handle the arrows move.
    var target = CameraPlace.handles[0]

    /// `lines`: an earlier drawing to start from, if it was made from the same place; otherwise where the phone stands is the start.
    init(width: Double, height: Double, stand: CourtGuide.Stand = .init(), from lines: CalibrationRecord? = nil, finders: [CourtLineFinder] = []) {
        (self.width, self.height, self.stand, self.finders) = (width, height, stand, finders)
        let old = lines.flatMap { $0.cameraPlace == stand.place ? Homography(m: $0.homography) : nil }
        handles = old.flatMap { Self.points(CameraPlace.handles, on: $0) } ?? Self.guide(CameraPlace.handles, stand, width, height)
        own = Self.court(through: handles)
    }

    var place: CameraPlace { stand.place }
    var stage: Stage { painted == nil ? .dragging : .pulled }
    var drawing: Homography? { painted ?? own }
    /// The far half is only drawn where something says that it is right.
    var showsFarHalf: Bool { stage == .pulled || hasFarHalf }

    /// What can be dragged now.
    var movable: [CalibrationPoint] { stage == .dragging ? handles : [] }
    /// The name of the point under work.
    var current: String? { stage == .dragging ? target : nil }

    func point(_ name: String) -> CalibrationPoint? { movable.first { $0.name == name } }
    func title(_ name: String) -> String { CourtNames.title(name, from: place) }

    // MARK: Dragging

    func move(_ name: String, x: Double, y: Double) {
        guard stage == .dragging, let index = handles.firstIndex(where: { $0.name == name }) else { return }
        handles[index] = CalibrationPoint(name: name, px: x, py: y)
        (target, isTouched) = (name, true)
        own = Self.court(through: handles)
    }

    /// Fine correction of the point under work.
    func nudge(dx: Double, dy: Double) {
        guard let current, let point = point(current) else { return }
        move(current, x: point.px + dx, y: point.py + dy)
    }

    /// Back to the first drawing, or to that of a phone on the other side of the player.
    func restart(at place: CameraPlace) {
        stand = stand.turned(to: place)
        handles = Self.guide(CameraPlace.handles, stand, width, height)
        own = Self.court(through: handles)
        target = CameraPlace.handles[0]
        (isTouched, hasDeclined, painted) = (false, false, nil)
    }

    // MARK: The opponent's half, for whoever wants it

    var hasFarHalf: Bool { handles.contains { place.moreHandles.contains($0.name) } }
    /// Not where it would begin far outside the picture, as from beside the court.
    var offersFarHalf: Bool {
        guard stage == .dragging, !place.moreHandles.isEmpty else { return false }
        return hasFarHalf || own.flatMap { Self.points(place.moreHandles, on: $0) }?.allSatisfy { abs($0.px - width / 2) < width } == true
    }

    func toggleFarHalf() {
        let more = place.moreHandles
        if hasFarHalf {
            handles.removeAll { more.contains($0.name) }
            target = CameraPlace.handles[0]
        } else {
            handles += own.flatMap { Self.points(more, on: $0) } ?? Self.guide(more, stand, width, height)
            target = more[0]
        }
        own = Self.court(through: handles)
    }

    // MARK: Done

    var canGoOn: Bool { stage == .pulled || isTouched && own != nil && !isSnapping }

    /// `false`: the app has moved the lines, so the player looks once more.
    func finish() async -> Bool {
        guard stage == .dragging, canGoOn, let own else { return stage == .pulled }
        painted = await pull(own)
        return painted == nil
    }

    /// `nil`: the picture does not show the paint clearly.
    private func pull(_ lines: Homography) async -> Homography? {
        guard !finders.isEmpty, !hasDeclined else { return nil }
        isSnapping = true
        defer { isSnapping = false }
        let finders = finders
        return await Task.detached(priority: .userInitiated) { CourtLineFinder.snap(lines, with: finders) }.value
    }

    /// To the handles as the player left them.
    func goBack() { (painted, hasDeclined) = (nil, true) }

    func record(validFrom: Double) -> CalibrationRecord? {
        if let painted {
            let points = CameraPlace.handles.compactMap { Self.point($0, on: painted) }
            return CalibrationRecord(validFrom: validFrom, imageWidth: width, imageHeight: height, points: points, homography: painted.m, rmsM: 0,
                                     place: place, snapped: true)
        }
        return own.map { CalibrationSolver.record(handles, $0, width: width, height: height, validFrom: validFrom, place: place) }
    }

    // MARK: In words

    /// `nil` while there is nothing to say about it: four points always agree.
    var fit: LinesFit? { stage == .pulled || hasFarHalf ? record(validFrom: 0).map(LinesFit.init) : nil }

    /// Squares the camera sees.
    var visible: [Point2] { drawing.map { CalibrationSolver.visibleCells($0, width: width, height: height) } ?? [] }

    /// One short sentence: what to do now.
    var advice: String {
        guard stage == .dragging else { return "App đã khớp vạch vàng. Bạn xem lại." }
        guard own != nil else { return "Khung sân đang bị lật. Kéo các chấm về đúng bên." }
        return hasFarHalf ? "Kéo thêm hai góc xa cho trùng vạch cuối bên kia."
            : "Kéo vạch vàng trùng nửa sân của bạn. Lệch chút không sao. Chấm ngoài hình thì kéo ra nền đen."
    }

    // MARK: Handles

    private static func court(through handles: [CalibrationPoint]) -> Homography? {
        guard let map = CalibrationSolver.fit(handles) else { return nil }
        // Turned over or crossed, some of them lie behind the camera.
        return handles.allSatisfy { Court.position(named: $0.name).map(map.isInFront) ?? false } ? map : nil
    }

    private static func points(_ names: [String], on map: Homography) -> [CalibrationPoint]? {
        let points = names.compactMap { point($0, on: map) }
        return points.count == names.count ? points : nil
    }

    private static func point(_ name: String, on map: Homography) -> CalibrationPoint? {
        guard let court = Court.position(named: name), map.isInFront(court: court) else { return nil }
        let image = map.toImage(court)
        return CalibrationPoint(name: name, px: image.x, py: image.y)
    }

    private static func guide(_ names: [String], _ stand: CourtGuide.Stand, _ width: Double, _ height: Double) -> [CalibrationPoint] {
        stand.image(of: names).map { CalibrationPoint(name: $0.name, px: $0.point.x * width, py: $0.point.y * height) }
    }
}
