import TennisCore

/// What the two places ask of the phone and of the drawing.
extension CameraPlace {
    var title: String { self == .corner ? "Sau góc sân" : "Ở lưới, nhìn về bạn" }

    /// Metres, over the marked points of the player's half: more than this is not good enough.
    var maxRMS: Double { self == .corner ? TennisConfig.calibrationMaxNearRMS : TennisConfig.calibrationMaxNetRMS }

    /// The ends of lines the player drags: those of the own baseline and service line. Where the player stands follows from them alone.
    static let handles = ["near_base_left_doubles", "near_base_right_doubles", "near_service_left_singles", "near_service_right_singles"]
    /// The two far corners, for whoever wants the opponent's half to fit as well. From the net it is behind the phone.
    var moreHandles: [String] { self == .corner ? ["far_base_left_doubles", "far_base_right_doubles"] : [] }

    /// The player's baseline, as the player would call it.
    var baseline: String { self == .corner ? "vạch cuối gần máy" : "vạch cuối phía bạn đứng" }
}
