import Foundation

/// Every constant of SPEC section 4. `analysis/tennis_tracking/config.py` holds the same names in UPPER_SNAKE_CASE.
public enum TennisConfig {
    public static let schema = 1

    // Recording
    public static let sampleRate = 100.0
    public static let chunkSeconds = 60.0
    public static let gapSeconds = 0.050
    public static let gyroLimitDPS = 2000.0
    public static let statusIntervalSeconds = 3.0

    // Stroke detection
    public static let strokeThresholdDPS = 400.0
    public static let strokeMinDistance = 0.8
    public static let swingHalfWindow = 0.25

    /// A stroke this close to one of an earlier analysis is the same stroke and keeps its `event_id`.
    public static let eventMatchSeconds = 0.25
    /// After the strokes were found in another way.
    public static let eventRematchSeconds = 0.8

    // Model window
    public static let windowSamples = 90
    public static let windowRate = 60.0
    public static let windowBefore = 1.0
    public static let windowChannels = 6
    public static let minConfidence = 0.6
    /// Slices look like volleys; at 0.6 volleys are counted 1.5 times.
    public static let minConfidenceVolley = 0.85

    /// Samples a second a sensor must give before its strokes are named.
    public static let kindMinRate = 50.0

    // The other wrist: score a window every step, smooth, take the peaks
    public static let scanStep = 0.1
    public static let scanSmooth = 5
    public static let scanThreshold = 0.5
    public static let modelClasses: [StrokeKind] = [.forehand, .backhand, .forehandVolley, .backhandVolley, .overhead, .none]

    // Are the declared hands right? Asked after the session, never changed by itself
    public static let handMinStrokes = 20
    /// Of the strokes: where the mirrored version is the surer one.
    public static let handSwappedShare = 0.55
    public static let handMinPeaks = 100
    public static let handSure = 0.9
    /// Of the peaks that are sure: hardly ever this few on the racket arm, hardly ever that many on the other one.
    public static let handOtherArmUpto = 0.10
    public static let handRacketArmFrom = 0.22

    // Claps
    public static let clapWatchG = 2.5
    public static let clapAudioRatio = 8.0
    public static let clapAudioFrame = 0.005
    /// Wind is louder than a clap, but only below this.
    public static let clapHighpassHz = 1000.0
    /// One clap rings for a while; peaks closer than this belong to the same clap.
    public static let clapMinDistance = 0.25
    public static let clapShort: ClosedRange<Double> = 0.35...0.75
    public static let clapLong: ClosedRange<Double> = 0.85...1.6

    /// The same three claps on both devices may differ by this much in each interval.
    public static let clapGapTolerance = 0.06
    /// Offsets of the groups kept together may differ by this much.
    public static let clapOffsetTolerance = 0.25

    // Parts of the film with a ball in play
    public static let playBefore = 3.0
    public static let playAfter = 3.0
    /// Two sounds closer than this are one ball.
    public static let playMinGap = 0.2
    /// A sound counts for nothing when nobody was in the picture this close to it.
    public static let playPeopleReach = 3.0
    /// Always kept while filming: the background sound is not known yet, and the claps are made now.
    public static let playKeepFirst = 60.0

    /// Seconds between a stroke and the heart rate shown with it.
    public static let heartReachS = 15.0

    // Clock sync
    /// Over a shorter span the slope would be clap noise, not drift.
    public static let syncMinSpan = 600.0
    public static let syncMaxDrift = 2e-4
    public static let syncMaxHoldout = 0.100
    public static let alignStep = 0.05
    public static let alignTolerance = 0.15
    public static let alignMinStrokes = 20
    /// A peak further away than this is another answer.
    public static let alignRivalSeconds = 0.5
    /// The best peak beats every other one by this many square roots of its height.
    public static let alignClear = 1.5
    /// Both devices know the real time to about a second.
    public static let syncWallWindow = 10.0
    /// Without it, only that the two recordings began around the same time.
    public static let syncStartWindow = 600.0

    // Court
    public static let courtLength = 23.77
    public static let courtWidth = 10.97
    public static let homographyMinPoints = 4
    public static let calibrationMinPoints = 8
    /// Of those, on the near baseline: points bunched at the far end leave errors of metres near the camera.
    public static let calibrationMinNearBaseline = 2
    /// Metres. Simulated: stops 9 in 10 wrong taps that move the player by over a metre, and 1 in 150 fits of a steady hand.
    public static let calibrationMaxRMS = 0.7

    // Player tracking
    public static let trackGateBase = 0.6
    public static let trackGateSpeed = 3.6
    public static let trackLostSeconds = 1.0
    /// Two readings of one frame whose misfits differ by less than this cannot be told apart. Set by simulation, see REPORT.
    public static let trackDoubt = 0.3
    /// The same once in doubt, or with the player out of sight: people have had time to turn.
    public static let trackDoubtAfterGap = 0.7
    /// How long somebody else out of sight may still be the one who shows up.
    public static let trackOthersSeconds = 3.0
    public static let trackNoiseM = 0.15
    public static let trackAccel = 3.0
    /// Standard deviation of the unknown speed at the start of a track, m/s.
    public static let trackInitialSpeed = 3.0
    public static let speedSpan = 0.5
    public static let standingBelow = 1.0
    public static let runningFrom = 2.0

    // Frames to look at
    public static let framesBaseFPS = 2.0
    public static let framesStrokeFPS = 30.0
    public static let framesStrokeHalf = 0.5
    public static let framesLostFPS = 10.0
    public static let framesLostSeconds = 1.0

    // Statistics
    public static let missMinTotal = 240
    public static let missMinGroup = 30
    public static let missMaxUnsure = 0.10
    /// Of the usable forehands of a session, before it counts.
    public static let missMinRecorded = 0.8
    public static let missMaxIter = 50
    public static let missTolerance = 1e-9
    public static let missRidge = 1e-6
    /// Of one look; simulated four looks together are wrong 2–7% of the time.
    public static let missLookAlpha = 0.025
    /// Fewer cannot show how much a habit differs from day to day.
    public static let missMinSessions = 4
    public static let missBetaLimit = 10.0
    public static let trialMinBlocks = 13
    public static let trialPermutations = 10_000
    public static let trialBlockStrokes = 10
    public static let trialAlpha = 0.05
    public static let positionMinStrokes = 30
    public static let swingMinStrokes = 30
    public static let unusualMinHistory = 10
    public static let unusualMADs = 3.0
    public static let unusualNoise = 2.0
    public static let unusualMinStrokes = 30
    public static let madScale = 1.4826

    // The forearm around a stroke
    /// Each side of the stroke: samples that must all be there.
    public static let armWindowS = 1.0
    /// The way the hand goes between these two instants is "ahead".
    public static let armAimFromS = -0.2
    public static let armAimToS = 0.1
    /// Of a forearm: a hand that goes less far on the level points nowhere.
    public static let armMinAim = 0.5
    public static let armMinUpG = 0.5
    /// Measured 0.61 to 0.94 in 21 sessions.
    public static let armMinHangG = 0.2

    // The export for the web page
    public static let webSchema = 1
    /// The curve goes as far after the stroke as before it.
    public static let webCurveFromS = -1.0
    public static let webCurveStepS = 0.02
    /// Without a sample this near, a point of the curve stays empty.
    public static let webCurveReachS = 0.05
    public static let webTrackStepS = 0.5
    public static let webTrackMaxGapS = 1.0
    public static let webArmFromS = -0.6
    public static let webArmToS = 0.4
    public static let webArmStepS = 0.02
    /// With more, the row of the session could pass the 2 MB of the server.
    public static let webArmMaxStrokes = 1500
}
