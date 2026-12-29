import TennisCore

/// What the two places ask of the phone and of the taps.
extension CameraPlace {
    var title: String { self == .corner ? "Sau góc sân" : "Ở lưới, nhìn về bạn" }

    /// From the net only eight crossings are in view. Simulated: with six of them the player is placed as well as with all.
    var minPoints: Int { self == .corner ? TennisConfig.calibrationMinPoints : 6 }
    var minBaseline: Int { self == .corner ? TennisConfig.calibrationMinNearBaseline : 3 }
    /// On the player's service line. Without two of them nothing fixes the direction along the court.
    var minService: Int { self == .corner ? 0 : 2 }

    /// On the player's half. The net has no others.
    var minNear: Int { self == .corner ? TennisConfig.calibrationMinNear : 0 }
    /// Metres, over the crossings of the player's half.
    var maxRMS: Double { self == .corner ? TennisConfig.calibrationMaxNearRMS : TennisConfig.calibrationMaxNetRMS }

    /// The crossings to tap, the ends of the player's baseline first: they matter most for where the player stands.
    var crossings: [String] {
        let names = Court.points.map(\.name)
        let near = names.filter { $0.hasPrefix("near_") }
        return self == .corner ? near + names.filter { !$0.hasPrefix("near_") } : near
    }

    /// The player's baseline, as the player would call it.
    var baseline: String { self == .corner ? "vạch cuối gần máy" : "vạch cuối phía bạn đứng" }
}
