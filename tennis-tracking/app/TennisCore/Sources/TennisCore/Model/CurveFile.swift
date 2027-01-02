/// `curves.json`: the wrist speed and the way of the wrist around every stroke, so that a stroke can be shown among the others
/// without reading the whole recording. Can be deleted and made again.
public struct CurveFile: Codable, Equatable, Sendable {
    public struct Record: Codable, Equatable, Sendable {
        public var eventID: String
        public var tWatch: Double
        /// °/s; `nil` where there was no sample.
        public var curve: [Int?]
        public var path: WristRecord

        public init(eventID: String, tWatch: Double, curve: [Int?], path: WristRecord = WristRecord()) {
            self.eventID = eventID; self.tWatch = tWatch; self.curve = curve; self.path = path
        }

        enum CodingKeys: String, CodingKey { case eventID = "event_id", tWatch = "t_watch", curve }

        public init(from decoder: Decoder) throws {
            let box = try decoder.container(keyedBy: CodingKeys.self)
            self.init(eventID: try box.decode(String.self, forKey: .eventID), tWatch: try box.decode(Double.self, forKey: .tWatch),
                      curve: try box.decode([Int?].self, forKey: .curve), path: try WristRecord(from: decoder))
        }

        public func encode(to encoder: Encoder) throws {
            var box = encoder.container(keyedBy: CodingKeys.self)
            try box.encode(eventID, forKey: .eventID)
            try box.encode(tWatch, forKey: .tWatch)
            try box.encode(curve, forKey: .curve)
            try path.encode(to: encoder)
        }
    }

    public var fromS: Double
    public var stepS: Double
    /// `nil`, like `wristStepS`, in a file from before the way of the wrist was worked out.
    public var wristFromS: Double?
    public var wristStepS: Double?
    /// When the Watch is looked at, before the hit. `nil` in a file from before its face and top edge were kept.
    public var wristHoldS: Double?
    public var curves: [Record]

    public init(fromS: Double = TennisConfig.webCurveFromS, stepS: Double = TennisConfig.webCurveStepS,
                wristFromS: Double? = TennisConfig.webWristFromS, wristStepS: Double? = TennisConfig.webWristStepS,
                wristHoldS: Double? = TennisConfig.wristHoldS, curves: [Record]) {
        self.fromS = fromS; self.stepS = stepS; self.wristFromS = wristFromS; self.wristStepS = wristStepS; self.wristHoldS = wristHoldS; self.curves = curves
    }

    /// `samples`: of the whole session, because only that tells which way round the Watch is worn. `measuresPath`: as for the kinds of the strokes.
    public init(strokes: [StrokeEvent], samples: [MotionSample], hand: Hand, measuresPath: Bool) {
        let side = measuresPath ? WristPath.side(samples) : 0
        self.init(curves: strokes.compactMap { stroke in
            SwingCurve.make(samples, around: stroke.tWatch).map {
                Record(eventID: stroke.eventID, tWatch: stroke.tWatch, curve: $0,
                       path: measuresPath ? WristRecord(samples, around: stroke.tWatch, side: side, hand: hand) : WristRecord())
            }
        })
    }

    /// Every one of these strokes is here, at the time it has now, in the form this version draws. Otherwise the file is made again.
    public func holds(_ strokes: [StrokeEvent]) -> Bool {
        guard hasThisCurve, hasThisPath, wristHoldS == TennisConfig.wristHoldS else { return false }
        let times = Dictionary(curves.map { ($0.eventID, $0.tWatch) }, uniquingKeysWith: { first, _ in first })
        return strokes.allSatisfy { times[$0.eventID] == $0.tWatch }
    }

    /// For a recording that is gone: what is still true of these strokes. `nil` when that is nothing.
    public func remainder(for strokes: [StrokeEvent]) -> CurveFile? {
        guard hasThisCurve else { return nil }
        let times = Dictionary(strokes.map { ($0.eventID, $0.tWatch) }, uniquingKeysWith: { first, _ in first })
        var file = self
        file.curves = curves.filter { times[$0.eventID] == $0.tWatch }
        if !hasThisPath {
            for index in file.curves.indices { file.curves[index].path = WristRecord() }
        }
        return file.curves.isEmpty ? nil : file
    }

    private var hasThisCurve: Bool { fromS == TennisConfig.webCurveFromS && stepS == TennisConfig.webCurveStepS }
    private var hasThisPath: Bool { wristFromS == TennisConfig.webWristFromS && wristStepS == TennisConfig.webWristStepS }

    enum CodingKeys: String, CodingKey { case fromS = "from_s", stepS = "step_s", wristFromS = "wrist_from_s", wristStepS = "wrist_step_s", wristHoldS = "wrist_hold_s", curves }
}
