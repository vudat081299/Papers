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

    /// Enough crossings, and not all of them at the far end, where a fit leaves errors of metres near the camera.
    func hasEnough(_ crossings: [String]) -> Bool {
        func count(_ line: String) -> Int { crossings.filter { $0.hasPrefix(line) }.count }
        return crossings.count >= minPoints && count("near_base_") >= minBaseline && count("near_service_") >= minService && count("near_") >= minNear
    }

    /// The ends of lines the player drags: the corners of the doubles court, or from the net the ends of the player's baseline and service line.
    var handles: [String] {
        self == .corner ? ["near_base_left_doubles", "near_base_right_doubles", "far_base_left_doubles", "far_base_right_doubles"]
            : ["near_base_left_doubles", "near_base_right_doubles", "near_service_left_singles", "near_service_right_singles"]
    }

    /// The crossings that test the lines, those of the service line first: a handle on the wrong line shows there at once.
    var crossings: [String] {
        let names = Court.points.map(\.name)
        let near = names.filter { $0.hasPrefix("near_service_") } + names.filter { $0.hasPrefix("near_base_") }
        return self == .corner ? near + names.filter { !$0.hasPrefix("near_") } : near
    }

    /// The player's baseline, as the player would call it.
    var baseline: String { self == .corner ? "vạch cuối gần máy" : "vạch cuối phía bạn đứng" }
}
