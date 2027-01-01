/// How a session is filmed, as the player set it. Taken over at Start and stored in `film.json`, so every part of a film is made the same way.
/// The defaults of the sound are guesses: nobody has tried them on a court yet.
public struct CaptureOptions: Codable, Equatable, Sendable {
    public var framesPerSecond = 60
    /// The longest a picture may take light: one part in so many of a second. 100 is one beat of a lamp on 50 Hz mains, so lamps do not flicker;
    /// more blurs a racket less. By daylight the camera itself stays below all of them.
    public var shutter = 100
    /// The screen goes dark when nobody touched it for so long; 0: never.
    public var darkAfterS = 5
    /// The main switch. Off: nothing is looked for, and every picture is kept.
    public var saves = false
    public var showsSenses = true

    // Fewer pictures while the court is empty
    public var slowsEmptyCourt = true
    public var lookEveryS = 5
    /// Looks without anybody, one after another, until the court counts as empty.
    public var emptyLooks = 2
    public var emptyFPS = 2

    // The sound of the ball
    /// Of the loudest 5 ms, dB below full scale.
    public var minLoudness = -60.0
    /// How many times the energy of the background.
    public var backgroundRatio = 5.0
    public var onlyTennisSounds = true
    /// 0…1
    public var minTennisConfidence = 0.5
    /// A loud sound that may be something else keeps its pictures.
    public var keepsUnsureSounds = true

    // Plays
    public var findsPlays = true
    public var usesSound = true
    public var usesPicture = true
    public var usesWatch = true
    /// A play is over when nothing told of a ball for so long.
    public var playEndS = 5.0
    public var minSigns = 1
    /// Kept before the first and after the last sign of a play.
    public var marginS = 5.0
    public var watchWaitS = 60.0
    public var thinsRests = true
    public var restFPS = 2

    public init() {}

    // MARK: What follows from the switches

    public var slowsCamera: Bool { saves && slowsEmptyCourt }
    /// The Watch only helps: it is out of reach whenever the player runs far from the phone.
    public var looksForPlays: Bool { saves && findsPlays && (usesSound || usesPicture) }
    /// Pictures wait in memory until it is known whether they belong to a play.
    public var thinsFilm: Bool { looksForPlays && thinsRests }
    public var listens: Bool { looksForPlays && usesSound }
    public var watchesBall: Bool { looksForPlays && usesPicture }
    public var hearsWatch: Bool { looksForPlays && usesWatch }
    public var keeps: FilmRecord.Keeps { slowsCamera || thinsFilm ? .thinned : .all }

    /// What it tells of counts for the plays.
    public func uses(_ source: BallSign.Source) -> Bool {
        switch source {
        case .sound: return usesSound
        case .picture: return usesPicture
        case .watch: return usesWatch
        }
    }

    // MARK: Stored

    enum CodingKeys: String, CodingKey {
        case framesPerSecond = "fps", shutter, darkAfterS = "dark_after_s", saves, showsSenses = "shows_senses"
        case slowsEmptyCourt = "slows_empty_court", lookEveryS = "look_every_s", emptyLooks = "empty_looks", emptyFPS = "empty_fps"
        case minLoudness = "min_loudness_db", backgroundRatio = "background_ratio", onlyTennisSounds = "only_tennis_sounds"
        case minTennisConfidence = "min_tennis_confidence", keepsUnsureSounds = "keeps_unsure_sounds"
        case findsPlays = "finds_plays", usesSound = "uses_sound", usesPicture = "uses_picture", usesWatch = "uses_watch"
        case playEndS = "play_end_s", minSigns = "min_signs", marginS = "margin_s", watchWaitS = "watch_wait_s"
        case thinsRests = "thins_rests", restFPS = "rest_fps"
    }

    /// A setting this file does not know keeps its default: a new one must not make an old film unreadable.
    public init(from decoder: Decoder) throws {
        self.init()
        let box = try decoder.container(keyedBy: CodingKeys.self)
        func read<Value: Decodable>(_ key: CodingKeys, _ value: inout Value) throws {
            value = try box.decodeIfPresent(Value.self, forKey: key) ?? value
        }
        try read(.framesPerSecond, &framesPerSecond)
        try read(.shutter, &shutter)
        try read(.darkAfterS, &darkAfterS)
        try read(.saves, &saves)
        try read(.showsSenses, &showsSenses)
        try read(.slowsEmptyCourt, &slowsEmptyCourt)
        try read(.lookEveryS, &lookEveryS)
        try read(.emptyLooks, &emptyLooks)
        try read(.emptyFPS, &emptyFPS)
        try read(.minLoudness, &minLoudness)
        try read(.backgroundRatio, &backgroundRatio)
        try read(.onlyTennisSounds, &onlyTennisSounds)
        try read(.minTennisConfidence, &minTennisConfidence)
        try read(.keepsUnsureSounds, &keepsUnsureSounds)
        try read(.findsPlays, &findsPlays)
        try read(.usesSound, &usesSound)
        try read(.usesPicture, &usesPicture)
        try read(.usesWatch, &usesWatch)
        try read(.playEndS, &playEndS)
        try read(.minSigns, &minSigns)
        try read(.marginS, &marginS)
        try read(.watchWaitS, &watchWaitS)
        try read(.thinsRests, &thinsRests)
        try read(.restFPS, &restFPS)
    }
}
