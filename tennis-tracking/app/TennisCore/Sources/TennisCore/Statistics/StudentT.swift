import Foundation

enum StudentT {
    /// The value that |t| exceeds with probability `alpha`.
    static func quantile(twoSided alpha: Double, freedom: Double) -> Double {
        var (low, high) = (0.0, 1.0)
        while tail(high, freedom: freedom) > alpha { (low, high) = (high, 2 * high) }
        while high - low > 1e-12 * high {
            let middle = (low + high) / 2
            if tail(middle, freedom: freedom) > alpha { low = middle } else { high = middle }
        }
        return (low + high) / 2
    }

    /// P(|T| > t). `freedom` need not be whole: sessions that know different amounts give a number in between.
    static func tail(_ t: Double, freedom: Double) -> Double {
        guard t.isFinite else { return 0 }
        let (a, b, sum) = (freedom / 2, 0.5, freedom + t * t)
        // Both parts, because one minus the other loses the digits of a small one.
        let (x, rest) = (freedom / sum, t * t / sum)
        guard x > 0, rest > 0 else { return x > 0 ? 1 : 0 }
        let front = exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * log(x) + b * log(rest))
        return x < (a + 1) / (a + b + 2) ? front * fraction(a, b, x) / a : 1 - front * fraction(b, a, rest) / b
    }

    /// The continued fraction of the incomplete beta function (Abramowitz and Stegun 26.5.8), by Lentz's method.
    private static func fraction(_ a: Double, _ b: Double, _ x: Double) -> Double {
        var (c, d) = (1.0, 1 / (1 - (a + b) * x / (a + 1)))
        var value = d
        for step in 1...500 {
            let m = Double(step)
            let even = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m))
            let odd = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1))
            var change = 1.0
            for term in [even, odd] {
                d = 1 / (1 + term * d)
                c = 1 + term / c
                change = c * d
                value *= change
            }
            if abs(change - 1) < 1e-15 { break }
        }
        return value
    }

    /// Stirling's series, which is exact enough from 15 on.
    private static func logGamma(_ value: Double) -> Double {
        var (x, below) = (value, 0.0)
        while x < 15 { (x, below) = (x + 1, below + log(x)) }
        let s = 1 / (x * x)
        return (x - 0.5) * log(x) - x + 0.5 * log(2 * .pi) + (1.0 / 12 - s * (1.0 / 360 - s * (1.0 / 1260 - s / 1680))) / x - below
    }
}
