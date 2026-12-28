import SwiftUI
import TennisCore

/// Every colour of both apps. Outdoors (the Watch, the recording screen) is black with a ball-yellow button; indoors follows the phone.
enum Palette {
    static let background = Color(light: 0xF3F5F2, dark: 0x0E1210)
    static let surface = Color(light: 0xFFFFFF, dark: 0x1B1F1D)
    /// Tracks of bars, chips that are not chosen.
    static let sunken = Color(light: 0xE6EAE7, dark: 0x2A302D)
    static let ink = Color(light: 0x111613, dark: 0xF1F5F2)
    static let faint = Color(light: 0x5A625E, dark: 0xA3ADA8)
    static let accent = Color(light: 0x0B6B55, dark: 0x5CD4AE)
    static let onAccent = Color(light: 0xFFFFFF, dark: 0x06231B)

    /// Only on black or on the court: too pale to read on white.
    static let ball = Color(hex: 0xD9F04A)
    static let onBall = Color(hex: 0x10140A)
    static let stop = Color(hex: 0xC62828)
    /// Fills the whole recording screen, to be seen from the court.
    static let alarm = Color(hex: 0xB3261E)

    static let good = Color(light: 0x127A45, dark: 0x5FD38D)
    static let warning = Color(light: 0x8A4B00, dark: 0xFFC24D)
    static let warningFill = Color(light: 0xFFF3DC, dark: 0x332813)
    static let danger = Color(light: 0xB3261E, dark: 0xFF8A80)
    static let dangerFill = Color(light: 0xFCE8E6, dark: 0x3A1C1A)

    static let courtOutside = Color(hex: 0x0F3D31)
    static let courtInside = Color(hex: 0x17503F)
}

enum Space {
    static let xs: CGFloat = 4
    static let s: CGFloat = 8
    static let m: CGFloat = 12
    static let l: CGFloat = 16
    static let xl: CGFloat = 24
    static let xxl: CGFloat = 32
}

enum Radius {
    static let card: CGFloat = 20
    static let court: CGFloat = 14
    static let button: CGFloat = 14
    static let bar: CGFloat = 6
}

enum Touch {
    static let small: CGFloat = 44
    static let button: CGFloat = 52
    /// For a wet hand in the sun.
    static let field: CGFloat = 64
}

extension StrokeKind {
    /// Always drawn with `KindMark`, so colour is never the only sign. Pairs stay apart for red-blind and green-blind eyes.
    var color: Color {
        switch self {
        case .forehand: return Color(light: 0x1A3FBF, dark: 0x4F9BF0)
        case .backhand: return Color(light: 0xDB6106, dark: 0xFFA23F)
        case .forehandVolley: return Color(light: 0x1A9A95, dark: 0x7CF2DC)
        case .backhandVolley: return Color(light: 0x8C1A3F, dark: 0xF56BA6)
        case .overhead: return Color(light: 0xB067E6, dark: 0xCDBBFF)
        case .none, .unknown: return Palette.faint
        }
    }

    /// The court is dark in both appearances.
    var colorOnCourt: Color {
        switch self {
        case .forehand: return Color(hex: 0x4F9BF0)
        case .backhand: return Color(hex: 0xFFA23F)
        case .forehandVolley: return Color(hex: 0x7CF2DC)
        case .backhandVolley: return Color(hex: 0xF56BA6)
        case .overhead: return Color(hex: 0xCDBBFF)
        case .none, .unknown: return Color(hex: 0xA3ADA8)
        }
    }
}

extension ShotOutcome {
    /// For bars and buttons, never for text.
    var fill: Color {
        switch self {
        case .in: return Color(light: 0x0A5C46, dark: 0x7FE3B0)
        case .net: return Color(light: 0xE8574A, dark: 0xF0563F)
        case .out: return Color(light: 0xF2C14E, dark: 0xFFD166)
        case .unsure: return Color(light: 0xC9D0CC, dark: 0x5A625E)
        }
    }

    /// Readable as text on a card and on `fill` at 12 %.
    var ink: Color {
        switch self {
        case .in: return Palette.good
        case .net: return Palette.danger
        case .out: return Palette.warning
        case .unsure: return Palette.faint
        }
    }

    /// Readable on `fill`.
    var onFill: Color {
        switch self {
        case .in: return Color(light: 0xFFFFFF, dark: 0x06231B)
        case .net: return Color(hex: 0x1A0503)
        case .out: return Color(hex: 0x241800)
        case .unsure: return Color(light: 0x111613, dark: 0xF1F5F2)
        }
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }

    /// The Watch has no light appearance.
    init(light: UInt32, dark: UInt32) {
        #if os(watchOS)
        self.init(hex: dark)
        #else
        self.init(uiColor: UIColor { $0.userInterfaceStyle == .dark ? UIColor(Color(hex: dark)) : UIColor(Color(hex: light)) })
        #endif
    }
}
