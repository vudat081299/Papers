"""Every constant of SPEC section 4. Swift keeps the same values in TennisCore/Config.swift."""

from __future__ import annotations

SCHEMA = 1

# Recording
SAMPLE_RATE = 100.0
CHUNK_SECONDS = 60.0
GAP_SECONDS = 0.050
GYRO_LIMIT_DPS = 2000.0
STATUS_INTERVAL_SECONDS = 3.0
FLAG_GAP = 1
FLAG_SATURATED = 2

# Stroke detection
STROKE_THRESHOLD_DPS = 400.0
STROKE_MIN_DISTANCE = 0.8
SWING_HALF_WINDOW = 0.25
LABEL_MATCH_SECONDS = 0.5
EVENT_MATCH_SECONDS = 0.25
EVENT_REMATCH_SECONDS = 0.8  # after the strokes were found in another way

# Model window
WINDOW_RATE = 60.0
WINDOW_SAMPLES = 90
WINDOW_BEFORE = 1.0
WINDOW_CHANNELS = 6
MIN_CONFIDENCE = 0.6
MIN_CONFIDENCE_VOLLEY = 0.85  # slices look like volleys; at 0.6 volleys are counted 1.5 times
STROKE_KINDS = ("forehand", "backhand", "forehand_volley", "backhand_volley", "overhead")
KIND_MIN_RATE = 50.0  # samples a second a sensor must give before its strokes are named
MODEL_CLASSES = STROKE_KINDS + ("none",)

# The other wrist: score a window every step, smooth, take the peaks
SCAN_STEP = 0.1
SCAN_SMOOTH = 5
SCAN_THRESHOLD = 0.5

# Are the declared hands right? Asked after the session, never changed by itself
HAND_MIN_STROKES = 20
HAND_SWAPPED_SHARE = 0.55  # of the strokes, where the mirrored version is the surer one
HAND_MIN_PEAKS = 100
HAND_SURE = 0.9
HAND_OTHER_ARM_UPTO = 0.10  # of the peaks are sure: hardly ever that few on the racket arm
HAND_RACKET_ARM_FROM = 0.22  # and hardly ever that many on the other one

# Claps
CLAP_WATCH_G = 2.5
CLAP_AUDIO_RATIO = 8.0
CLAP_AUDIO_FRAME = 0.005
CLAP_HIGHPASS_HZ = 1000.0  # wind is louder than a clap, but only below this
CLAP_MIN_DISTANCE = 0.25
CLAP_SHORT = (0.35, 0.75)
CLAP_LONG = (0.85, 1.6)
CLAP_GAP_TOLERANCE = 0.06
CLAP_OFFSET_TOLERANCE = 0.25

# Parts of the film with a ball in play
PLAY_BEFORE = 3.0
PLAY_AFTER = 3.0
PLAY_MIN_GAP = 0.2  # two sounds closer than this are one ball
PLAY_PEOPLE_REACH = 3.0  # a sound counts for nothing when nobody was in the picture this close to it

HEART_REACH_S = 15.0  # between a stroke and the heart rate shown with it

# Clock sync
SYNC_MAX_DRIFT = 2e-4
SYNC_MAX_HOLDOUT = 0.100
SYNC_MIN_SPAN = 600.0
ALIGN_STEP = 0.05
ALIGN_TOLERANCE = 0.15
ALIGN_MIN_STROKES = 20
ALIGN_RIVAL_SECONDS = 0.5  # a peak further away than this is another answer
ALIGN_CLEAR = 1.5  # the best peak beats every other one by this many square roots of its height
SYNC_WALL_WINDOW = 10.0  # both devices know the real time to about a second
SYNC_START_WINDOW = 600.0  # without it, only that the two recordings began around the same time

# Court
COURT_LENGTH = 23.77
COURT_WIDTH = 10.97
HOMOGRAPHY_MIN_POINTS = 4
CALIBRATION_MAX_NEAR_RMS = 0.35  # metres, over the marked points of the half of the player
CALIBRATION_MAX_NET_RMS = 0.25  # the same with the phone at the net

# Player tracking
TRACK_NOISE_M = 0.15
TRACK_ACCEL = 3.0
TRACK_INITIAL_SPEED = 3.0
TRACK_LOST_SECONDS = 1.0
SPEED_SPAN = 0.5
STANDING_BELOW = 1.0
RUNNING_FROM = 2.0

# Frame sampling: (level, frames per second)
FRAMES_BASE_FPS = 2.0
FRAMES_STROKE_FPS = 30.0
FRAMES_STROKE_HALF = 0.5
FRAMES_LOST_FPS = 10.0
FRAMES_LOST_SECONDS = 1.0

# Statistics
MISS_MIN_TOTAL = 240
MISS_MIN_GROUP = 30
MISS_MAX_UNSURE = 0.10
MISS_MIN_RECORDED = 0.8  # of the usable forehands of a session, before it counts
MISS_RIDGE = 1e-6
MISS_MAX_ITER = 50
MISS_TOLERANCE = 1e-9
MISS_LOOK_ALPHA = 0.025  # of one look; simulated four looks together are wrong 2-7% of the time
MISS_MIN_SESSIONS = 4  # fewer cannot show how much a habit differs from day to day
MISS_BETA_LIMIT = 10.0
TRIAL_PERMUTATIONS = 10_000
TRIAL_MIN_BLOCKS = 13
TRIAL_ALPHA = 0.05
TRIAL_BLOCK_STROKES = 10
UNUSUAL_MIN_HISTORY = 10
UNUSUAL_MADS = 3.0
UNUSUAL_NOISE = 2.0
UNUSUAL_MIN_STROKES = 30
MAD_SCALE = 1.4826
SWING_MIN_STROKES = 30
POSITION_MIN_STROKES = 30

# How sure an answer is, for the page and for the app: one session is one sample
ASK_CLEAR = 0.001  # p. Asked eight at a time and again after every session, so far stricter than 0.05
ASK_HINT = 0.05
ASK_CLEAR_SESSIONS = 6
ASK_HINT_SESSIONS = 3
ASK_RALLY_GAP_S = 5.0  # a longer wait between two strokes begins a new rally
ASK_SERVE_GAP_S = 60.0  # a serve this soon after a missed first one is the second
ASK_FED_MISSES = 10  # fewer misses cannot show whether the balls are fed
TIRED_SPAN_S = 1200.0  # from the first stroke to the last: a shorter session does not tire
TIRED_SESSIONS = 4
TIRED_BIN_S = 600.0
TIRED_MAX_BINS = 12
TIRED_MIN_STROKES = 150  # of one sign, over all sessions

# Where the balls go, what to practise next
ADVICE_MIN_STROKES = 30
ADVICE_SCORED = 0.8  # of the strokes of one kind in one session: whoever scores only a few picks the misses
ADVICE_SESSIONS = 40  # the last ones with results: the weak spot of last year is not the work of tomorrow
ADVICE_WHOLE = 1.25  # a whole kind is named only when it loses this many times the balls of its worst part
ADVICE_PART = 0.8  # a cell with more of its kind than this has nothing to be compared with
ADVICE_REVIEW = 3
ADVICE_LOOK = 240  # strokes with a clear result: worked out at 240, 480, 960, then every 960 more, so that "sure" is not taken back a session later
ADVICE_ENOUGH = 960  # below this, seeing nothing only means that it is too early to know

# The way of the wrist around a stroke
SNAP_BEFORE_S = 0.25  # the ball is hit from here before the fastest turn of the wrist ...
SNAP_AFTER_S = 0.15  # ... to here after it
SNAP_MIN_G = 2.0  # a jump of the force in one sample: 99% of 2,257 strokes have it, 2-3% of ground strokes before the ball
SNAP_ONSET = 0.5  # the hit begins at the first jump half as large as the largest ...
SNAP_ONSET_S = 0.045  # ... this close before it
TURN_IN_POINTS = 4  # of the curve, up to one step before the snap: how fast the wrist turns into the ball
TURN_IN_SERVE_POINTS = 10  # the fastest of them, for a serve or a smash
WRIST_WINDOW_S = 1.0  # each side of the snap: samples that must all be there
WRIST_AIM_S = 0.06  # the way the wrist goes this long before the snap is "ahead"
WRIST_MIN_AIM_M = 0.05  # less than this on the level points nowhere
WRIST_MIN_UP_G = 0.5
WRIST_MIN_HANG_G = 0.2  # measured 0.61 to 0.94 in 21 sessions
WRIST_HOLD_S = 0.015  # before the snap: how the forearm is held into the ball

# Strokes that go the same way
GROUP_FROM_S = -0.4  # of the path: the way in ...
GROUP_TO_S = 0.2  # ... and just after the snap
GROUP_HOP_S = 0.04
GROUP_AFTER = 0.5  # what comes after the snap weighs less than the way in
GROUP_SPLIT = 0.7  # how thin it must be between two groups, against the lower peak
GROUP_KEEP = 0.9  # two old groups become one again only above this
GROUP_HINT = 0.85  # one group with a place thinner than this may be two
GROUP_MIN = 30  # strokes, before a split is tried
GROUP_ENOUGH = 60  # before "one way only" means anything
GROUP_AGAIN = 1.25  # look again when there are this many times the strokes of the last look
GROUP_SMALL = 10
GROUP_SHARE = 0.03
GROUP_LEAST = 8
GROUP_MOST = 5
GROUP_ODD = 2.0  # times the usual distance: like no group

# The export for the web page
WEB_SCHEMA = 5
WEB_CURVE_FROM_S = -1.0  # and as far after the stroke
WEB_CURVE_STEP_S = 0.02
WEB_CURVE_REACH_S = 0.05
WEB_TRACK_STEP_S = 0.5
WEB_TRACK_MAX_GAP_S = 1.0
WEB_WRIST_FROM_S = -0.6
WEB_WRIST_TO_S = 0.4
WEB_WRIST_STEP_S = 0.02
WEB_WRIST_REACH_S = 0.012
WEB_WRIST_UNIT_M = 0.004
WEB_WRIST_UNIT_G = 0.2
WEB_WRIST_MAX_STROKES = 1500  # with more the row of the session could pass the 3 MB of the server
