import Foundation
import TennisCore

/// A pinhole camera, for working out what a phone put down there will see.
struct CourtCamera: Sendable {
    /// The spot on the ground below it.
    let eye: Point2
    let height: Double
    /// The spot on the court it is turned to.
    let aim: Point2
    let lens: CameraLens
    /// Aiming a little above the ground keeps the feet of a near player in the picture.
    private static let aimHeight = 0.8
    private static let shape = 9.0 / 16

    init(eye: Point2, height: Double = 2, aim: Point2, lens: CameraLens) { (self.eye, self.height, self.aim, self.lens) = (eye, height, aim, lens) }

    /// Behind the left corner. `distance`: metres behind the baseline.
    init(distance: Double, aim: Point2, lens: CameraLens) { self.init(eye: Point2(x: -distance, y: 0), aim: aim, lens: lens) }

    /// Metres behind the baseline.
    var distance: Double { -eye.x }

    /// In 0…1 image units, `nil` behind the camera. `up`: metres above the ground.
    func image(of ground: Point2, up: Double = 0) -> Point2? {
        let (along, across) = (aim.x - eye.x, aim.y - eye.y)
        let reach: Double = hypot(along, across)
        let drop: Double = height - Self.aimHeight
        let slope: Double = hypot(reach, drop)
        let (cosYaw, sinYaw) = (along / reach, across / reach)
        let (cosPitch, sinPitch) = (reach / slope, drop / slope)

        let (dx, dy, dz) = (ground.x - eye.x, ground.y - eye.y, up - height)
        let forward: Double = dx * cosYaw + dy * sinYaw
        let right: Double = dy * cosYaw - dx * sinYaw
        let depth: Double = forward * cosPitch - dz * sinPitch
        let rise: Double = forward * sinPitch + dz * cosPitch
        guard depth > 0 else { return nil }
        let x: Double = right / depth / lens.halfWidth
        let y: Double = rise / depth / (lens.halfWidth * Self.shape)
        return Point2(x: 0.5 + x / 2, y: 0.5 - y / 2)
    }

    func sees(_ ground: Point2) -> Bool {
        guard let place = image(of: ground) else { return false }
        return (0...1).contains(place.x) && (0...1).contains(place.y)
    }

    /// Height of a person standing there, as a share of the picture's height.
    func share(of tall: Double, at ground: Point2) -> Double {
        guard let feet = image(of: ground), let head = image(of: ground, up: tall) else { return 0 }
        return feet.y - head.y
    }
}
