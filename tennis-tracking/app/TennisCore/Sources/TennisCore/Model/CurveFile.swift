/// `curves.json`: the wrist speed around every stroke, so that a stroke can be shown among the others without reading the whole recording.
/// Can be deleted and made again.
public struct CurveFile: Codable, Equatable, Sendable {
    public struct Record: Codable, Equatable, Sendable {
        public var eventID: String
        public var tWatch: Double
        /// °/s; `nil` where there was no sample.
        public var curve: [Int?]

        public init(eventID: String, tWatch: Double, curve: [Int?]) { self.eventID = eventID; self.tWatch = tWatch; self.curve = curve }

        enum CodingKeys: String, CodingKey { case eventID = "event_id", tWatch = "t_watch", curve }
    }

    public var fromS: Double
    public var stepS: Double
    public var curves: [Record]

    public init(fromS: Double = TennisConfig.webCurveFromS, stepS: Double = TennisConfig.webCurveStepS, curves: [Record]) {
        self.fromS = fromS; self.stepS = stepS; self.curves = curves
    }

    public init(strokes: [StrokeEvent], samples: [MotionSample]) {
        self.init(curves: strokes.compactMap { stroke in
            SwingCurve.make(samples, around: stroke.tWatch).map { Record(eventID: stroke.eventID, tWatch: stroke.tWatch, curve: $0) }
        })
    }

    enum CodingKeys: String, CodingKey { case fromS = "from_s", stepS = "step_s", curves }
}
