import Foundation

/// Logistic regression with a tiny ridge on every coefficient but the first (the intercept).
struct LogisticModel {
    typealias Interval = (coefficient: Double, low: Double?, high: Double?)

    /// Non-zero entries of each row: with many sessions nearly all the dummies are zero.
    private let rows: [[(column: Int, value: Double)]]
    private let isOne: [Bool]
    private let size: Int
    private(set) var beta: [Double]
    private var top = 0.0

    /// `nil` when Newton's method breaks down.
    init?(_ design: [[Double]], _ isOne: [Bool]) {
        guard let size = design.first?.count else { return nil }
        self.size = size
        self.isOne = isOne
        rows = design.map { row in row.indices.filter { row[$0] != 0 }.map { ($0, row[$0]) } }
        beta = [Double](repeating: 0, count: size)
        guard let best = maximise(from: beta, holding: nil) else { return nil }
        beta = best.beta
        top = best.value
    }

    func probabilities(setting column: Int, to value: Double) -> [Double] {
        rows.map { row in
            let rest = row.reduce(0) { $1.column == column ? $0 : $0 + $1.value * beta[$1.column] }
            return Self.logistic(rest + value * beta[column])
        }
    }

    /// How far twice the log-likelihood may drop inside the interval of a coefficient. A habit that differs from day to day
    /// makes every stroke of a session wrong in the same way, so the sessions, not the strokes, say how sure the answer is:
    /// Student's t over sessions, times how much more they differ than chance alone explains.
    private func cutoff(_ column: Int, groups: [Int]) -> Double? {
        guard let row = Cholesky(lower: curvature(at: beta).hessian)?.solve((0..<size).map { $0 == column ? 1 : 0 }) else { return nil }
        var pull = [Double](repeating: 0, count: (groups.max() ?? 0) + 1)
        var information = pull
        for (index, entries) in rows.enumerated() {
            let p = Self.logistic(entries.reduce(0) { $0 + $1.value * beta[$1.column] })
            // The part of the column that no other column explains.
            let own = entries.reduce(0) { $0 + $1.value * row[$1.column] } / row[column]
            pull[groups[index]] += own * ((isOne[index] ? 1 : 0) - p)
            information[groups[index]] += p * (1 - p) * own * own
        }
        let known = information.indices.filter { information[$0] > 0 }
        guard known.count > 1 else { return .infinity }
        let excess = known.reduce(0) { $0 + pull[$1] * pull[$1] / information[$1] } / Double(known.count - 1)
        let t = StudentT.quantile(twoSided: TennisConfig.missLookAlpha, freedom: Double(known.count - 1))
        return max(1, excess) * t * t
    }

    /// Profile-likelihood interval at the level of one look: where fixing the coefficient costs more than chance would, with all others refitted.
    /// `groups`: the session of each row. An end is `nil` when the search range ends first. `nil` as a whole when a refit breaks down.
    func interval(_ column: Int, groups: [Int]) -> Interval? {
        guard let cutoff = cutoff(column, groups: groups) else { return nil }
        let limit = TennisConfig.missBetaLimit
        let center = min(max(beta[column], -limit), limit)

        func isOutside(_ value: Double) -> Bool? {
            var start = beta
            start[column] = value
            return maximise(from: start, holding: column).map { 2 * (top - $0.value) > cutoff }
        }
        // Outer `nil`: a refit failed. Inner `nil`: unbounded.
        func end(_ edge: Double) -> Double?? {
            guard edge != center else { return .some(nil) }
            guard let centerIsOutside = isOutside(center), let edgeIsOutside = isOutside(edge) else { return nil }
            guard edgeIsOutside, !centerIsOutside else { return .some(nil) }
            var inside = center
            var outside = edge
            while abs(outside - inside) > 1e-9 {
                let middle = (inside + outside) / 2
                guard let isOut = isOutside(middle) else { return nil }
                if isOut { outside = middle } else { inside = middle }
            }
            return .some((inside + outside) / 2)
        }
        guard let low = end(-limit), let high = end(limit) else { return nil }
        return (beta[column], low, high)
    }

    private static func logistic(_ x: Double) -> Double { 1 / (1 + exp(-x)) }

    /// Log-likelihood minus the ridge. Written so that it neither overflows nor loses a tiny probability.
    private func objective(_ beta: [Double]) -> Double {
        var sum = 0.0
        for (row, one) in zip(rows, isOne) {
            let x = row.reduce(0) { $0 + $1.value * beta[$1.column] }
            let signed = one ? x : -x
            sum -= signed > 0 ? log1p(exp(-signed)) : log1p(exp(signed)) - signed
        }
        return sum - TennisConfig.missRidge / 2 * beta.dropFirst().reduce(0) { $0 + $1 * $1 }
    }

    /// Lower triangle of the negative second derivative of `objective`, and the first derivative.
    private func curvature(at beta: [Double]) -> (hessian: [[Double]], gradient: [Double]) {
        var hessian = [[Double]](repeating: [Double](repeating: 0, count: size), count: size)
        var gradient = [Double](repeating: 0, count: size)
        for (row, one) in zip(rows, isOne) {
            let p = Self.logistic(row.reduce(0) { $0 + $1.value * beta[$1.column] })
            let residual = (one ? 1 : 0) - p
            let weight = p * (1 - p)
            // Columns ascend within a row, so this fills the lower triangle only.
            for (position, a) in row.enumerated() {
                gradient[a.column] += a.value * residual
                for b in row[...position] { hessian[a.column][b.column] += weight * a.value * b.value }
            }
        }
        for i in 1..<max(1, size) {
            hessian[i][i] += TennisConfig.missRidge
            gradient[i] -= TennisConfig.missRidge * beta[i]
        }
        return (hessian, gradient)
    }

    /// Newton's method, halving a step that would make the fit worse.
    private func maximise(from start: [Double], holding fixed: Int?) -> (beta: [Double], value: Double)? {
        var beta = start
        var value = objective(beta)
        for _ in 0..<TennisConfig.missMaxIter {
            var (hessian, gradient) = curvature(at: beta)
            if let fixed {
                for i in 0..<size { hessian[max(i, fixed)][min(i, fixed)] = i == fixed ? 1 : 0 }
                gradient[fixed] = 0
            }
            guard let factor = Cholesky(lower: hessian) else { return nil }
            var step = factor.solve(gradient)
            guard step.allSatisfy(\.isFinite) else { return nil }
            if step.map(abs).max() ?? 0 < TennisConfig.missTolerance { break }
            var next = zip(beta, step).map { $0 + $1 }
            var nextValue = objective(next)
            // The slack is rounding noise: near the top a good step can look worse by a few units in the last place.
            let slack = 1e-12 * (1 + abs(value))
            while !(nextValue >= value - slack) {
                step = step.map { $0 / 2 }
                guard step.map(abs).max() ?? 0 >= TennisConfig.missTolerance else { return (beta, value) }
                next = zip(beta, step).map { $0 + $1 }
                nextValue = objective(next)
            }
            beta = next
            value = nextValue
        }
        return (beta, value)
    }

    private struct Cholesky {
        private var l: [[Double]]

        /// `nil` when the matrix is not positive definite. Only the lower triangle is read.
        init?(lower a: [[Double]]) {
            l = a
            for i in a.indices {
                for j in 0...i {
                    var sum = a[i][j]
                    for k in 0..<j { sum -= l[i][k] * l[j][k] }
                    if i == j {
                        guard sum > 0 else { return nil }
                        l[i][i] = sum.squareRoot()
                    } else {
                        l[i][j] = sum / l[j][j]
                    }
                }
            }
        }

        func solve(_ b: [Double]) -> [Double] {
            var x = b
            for i in x.indices {
                for k in 0..<i { x[i] -= l[i][k] * x[k] }
                x[i] /= l[i][i]
            }
            for i in x.indices.reversed() {
                for k in (i + 1)..<max(i + 1, x.count) { x[i] -= l[k][i] * x[k] }
                x[i] /= l[i][i]
            }
            return x
        }
    }
}
