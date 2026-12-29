/// `curves.json`: the wrist speed and the way of the forearm around every stroke, so that a stroke can be shown among the others
/// without reading the whole recording. Can be deleted and made again.
public struct CurveFile: Codable, Equatable, Sendable {
    public struct Record: Codable, Equatable, Sendable {
        public var eventID: String
        public var tWatch: Double
        /// °/s; `nil` where there was no sample.
        public var curve: [Int?]
        /// As `ForearmPath` packs it; `nil` when the samples do not tell.
        public var arm: String?

        public init(eventID: String, tWatch: Double, curve: [Int?], arm: String? = nil) {
            self.eventID = eventID; self.tWatch = tWatch; self.curve = curve; self.arm = arm
        }

        enum CodingKeys: String, CodingKey { case eventID = "event_id", tWatch = "t_watch", curve, arm }
    }

    public var fromS: Double
    public var stepS: Double
    /// `nil`, like `armStepS`, in a file from before the forearm was worked out.
    public var armFromS: Double?
    public var armStepS: Double?
    public var curves: [Record]

    public init(fromS: Double = TennisConfig.webCurveFromS, stepS: Double = TennisConfig.webCurveStepS,
                armFromS: Double? = TennisConfig.webArmFromS, armStepS: Double? = TennisConfig.webArmStepS, curves: [Record]) {
        self.fromS = fromS; self.stepS = stepS; self.armFromS = armFromS; self.armStepS = armStepS; self.curves = curves
    }

    /// `samples`: of the whole session, because only that tells which way round the Watch is worn. `measuresArm`: as for the kinds of the strokes.
    public init(strokes: [StrokeEvent], samples: [MotionSample], measuresArm: Bool) {
        let side = measuresArm ? ForearmPath.side(samples) : 0
        self.init(curves: strokes.compactMap { stroke in
            SwingCurve.make(samples, around: stroke.tWatch).map {
                Record(eventID: stroke.eventID, tWatch: stroke.tWatch, curve: $0, arm: ForearmPath.make(samples, around: stroke.tWatch, side: side))
            }
        })
    }

    /// Every one of these strokes is here, at the time it has now, in the form this version draws. Otherwise the file is made again.
    public func holds(_ strokes: [StrokeEvent]) -> Bool {
        guard hasThisCurve, armFromS == TennisConfig.webArmFromS, armStepS == TennisConfig.webArmStepS else { return false }
        let times = Dictionary(curves.map { ($0.eventID, $0.tWatch) }, uniquingKeysWith: { first, _ in first })
        return strokes.allSatisfy { times[$0.eventID] == $0.tWatch }
    }

    /// For a recording that is gone: what is still true of these strokes. `nil` when that is nothing.
    public func remainder(for strokes: [StrokeEvent]) -> CurveFile? {
        guard hasThisCurve else { return nil }
        let times = Dictionary(strokes.map { ($0.eventID, $0.tWatch) }, uniquingKeysWith: { first, _ in first })
        var file = self
        file.curves = curves.filter { times[$0.eventID] == $0.tWatch }
        if armFromS != TennisConfig.webArmFromS || armStepS != TennisConfig.webArmStepS {
            for index in file.curves.indices { file.curves[index].arm = nil }
        }
        return file.curves.isEmpty ? nil : file
    }

    private var hasThisCurve: Bool { fromS == TennisConfig.webCurveFromS && stepS == TennisConfig.webCurveStepS }

    enum CodingKeys: String, CodingKey { case fromS = "from_s", stepS = "step_s", armFromS = "arm_from_s", armStepS = "arm_step_s", curves }
}
