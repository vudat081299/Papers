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
CALIBRATION_MIN_POINTS = 8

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

# The forearm around a stroke
ARM_WINDOW_S = 1.0  # each side of the stroke: samples that must all be there
ARM_AIM_FROM_S = -0.2  # the way the hand goes from here ...
ARM_AIM_TO_S = 0.1  # ... to here is "ahead"
ARM_MIN_AIM = 0.5  # of a forearm: a hand that goes less far on the level points nowhere
ARM_MIN_UP_G = 0.5
ARM_MIN_HANG_G = 0.2  # measured 0.61 to 0.94 in 21 sessions

# The export for the web page
WEB_SCHEMA = 1
WEB_CURVE_FROM_S = -1.0  # and as far after the stroke
WEB_CURVE_STEP_S = 0.02
WEB_CURVE_REACH_S = 0.05
WEB_TRACK_STEP_S = 0.5
WEB_TRACK_MAX_GAP_S = 1.0
WEB_ARM_FROM_S = -0.6
WEB_ARM_TO_S = 0.4
WEB_ARM_STEP_S = 0.02
WEB_ARM_MAX_STROKES = 1500  # with more the row of the session could pass the 2 MB of the server
