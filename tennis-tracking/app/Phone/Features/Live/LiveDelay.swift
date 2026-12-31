/// How long ago the moment at the right edge of the live picture was.
struct LiveDelay: Equatable, Sendable {
    let seconds: Double
    /// `false`: the clocks of the two devices do not fit together, and the way from the Watch to here is left out.
    let isMeasured: Bool

    /// What a quick packet takes. Below zero the clocks are certainly wrong; a longer time says they may be.
    private static let trip = 0.0...0.5

    /// `held`: seconds the picture is behind a quick packet. `trip`: age of the newest sample when that packet came, by the clocks of both devices.
    init(held: Double, trip: Double?) {
        let trip = trip.flatMap { Self.trip.contains($0) ? $0 : nil }
        isMeasured = trip != nil
        seconds = held + (trip ?? 0)
    }

    var text: String { "trễ \(isMeasured ? "" : "khoảng ")\(Format.number(seconds, digits: 1)) giây" }
}
