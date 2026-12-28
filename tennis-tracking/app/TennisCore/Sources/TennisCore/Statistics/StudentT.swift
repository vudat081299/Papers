import Foundation

enum StudentT {
    /// The value that |t| exceeds with probability `alpha`.
    static func quantile(twoSided alpha: Double, freedom: Int) -> Double {
        var (low, high) = (0.0, 1.0)
        while inside(high, freedom) < 1 - alpha { (low, high) = (high, 2 * high) }
        while high - low > 1e-12 * high {
            let middle = (low + high) / 2
            if inside(middle, freedom) < 1 - alpha { low = middle } else { high = middle }
        }
        return (low + high) / 2
    }

    /// P(|T| ≤ t), the finite sum for a whole number of degrees of freedom (Abramowitz and Stegun 26.7.3 and 26.7.4).
    private static func inside(_ t: Double, _ freedom: Int) -> Double {
        let angle = atan(t / Double(freedom).squareRoot())
        let isOdd = freedom % 2 == 1
        var term = isOdd ? cos(angle) : 1
        var sum = freedom == 1 ? 0 : term
        for k in stride(from: isOdd ? 3 : 2, to: freedom, by: 2) {
            term *= Double(k - 1) / Double(k) * cos(angle) * cos(angle)
            sum += term
        }
        return isOdd ? 2 / .pi * (angle + sin(angle) * sum) : sin(angle) * sum
    }
}
