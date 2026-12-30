import Foundation

/// A 3 × 3 matrix by its columns.
struct Matrix3: Equatable, Sendable {
    var x, y, z: SIMD3<Double>

    static let identity = Matrix3(x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1])

    init(x: SIMD3<Double>, y: SIMD3<Double>, z: SIMD3<Double>) { self.x = x; self.y = y; self.z = z }

    /// Nine numbers, row by row, as in the files.
    init(rows m: [Double]) { self.init(x: [m[0], m[3], m[6]], y: [m[1], m[4], m[7]], z: [m[2], m[5], m[8]]) }

    /// A turn about `v` by its length in radians.
    init(turning v: SIMD3<Double>) {
        let angle = max(v.length, 1e-12)
        let axis = v / angle
        func turned(_ e: SIMD3<Double>) -> SIMD3<Double> {
            e * cos(angle) + axis.cross(e) * sin(angle) + axis * (axis.dot(e) * (1 - cos(angle)))
        }
        self.init(x: turned([1, 0, 0]), y: turned([0, 1, 0]), z: turned([0, 0, 1]))
    }

    var rows: [Double] { [x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z] }
    var transposed: Matrix3 { Matrix3(rows: [x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z]) }
    var inverse: Matrix3 {
        let determinant = x.dot(y.cross(z))
        return Matrix3(x: y.cross(z) / determinant, y: z.cross(x) / determinant, z: x.cross(y) / determinant).transposed
    }
    /// The same map with numbers of a common size.
    var scaledToOne: Matrix3 {
        let size = (x.dot(x) + y.dot(y) + z.dot(z)).squareRoot()
        return Matrix3(x: x / size, y: y / size, z: z / size)
    }

    static func * (m: Matrix3, v: SIMD3<Double>) -> SIMD3<Double> { m.x * v.x + m.y * v.y + m.z * v.z }
    static func * (a: Matrix3, b: Matrix3) -> Matrix3 { Matrix3(x: a * b.x, y: a * b.y, z: a * b.z) }
}

extension SIMD where Scalar == Double {
    func dot(_ other: Self) -> Double { (self * other).sum() }
    var length: Double { dot(self).squareRoot() }
}

extension SIMD3<Double> {
    func cross(_ o: Self) -> Self { [y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x] }
}
