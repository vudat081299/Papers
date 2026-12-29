import Foundation

/// The real function (FIPS 180-4), because the hash of a row has to be the same as everywhere else.
public enum SHA256 {
    public static func hash(data: Data) -> [UInt8] {
        var state = roots(8, power: 1.0 / 2)
        let constants = roots(64, power: 1.0 / 3)
        var message = [UInt8](data) + [0x80]
        while message.count % 64 != 56 { message.append(0) }
        message += (0..<8).reversed().map { UInt8(truncatingIfNeeded: (data.count * 8) >> ($0 * 8)) }
        for start in stride(from: 0, to: message.count, by: 64) {
            var w = (0..<16).map { i in (0..<4).reduce(UInt32(0)) { $0 << 8 | UInt32(message[start + i * 4 + $1]) } }
            for i in 16..<64 {
                let a = turn(w[i - 15], 7) ^ turn(w[i - 15], 18) ^ w[i - 15] >> 3
                let b = turn(w[i - 2], 17) ^ turn(w[i - 2], 19) ^ w[i - 2] >> 10
                w.append(w[i - 16] &+ a &+ w[i - 7] &+ b)
            }
            var s = state
            for i in 0..<64 {
                let choice = (s[4] & s[5]) ^ (~s[4] & s[6])
                let majority = (s[0] & s[1]) ^ (s[0] & s[2]) ^ (s[1] & s[2])
                let one = s[7] &+ (turn(s[4], 6) ^ turn(s[4], 11) ^ turn(s[4], 25)) &+ choice &+ constants[i] &+ w[i]
                let two = (turn(s[0], 2) ^ turn(s[0], 13) ^ turn(s[0], 22)) &+ majority
                s = [one &+ two, s[0], s[1], s[2], s[3] &+ one, s[4], s[5], s[6]]
            }
            state = zip(state, s).map { $0 &+ $1 }
        }
        return state.flatMap { word in (0..<4).reversed().map { UInt8(truncatingIfNeeded: word >> ($0 * 8)) } }
    }

    private static func turn(_ x: UInt32, _ n: UInt32) -> UInt32 { x >> n | x << (32 - n) }

    /// The first 32 bits after the point of the roots of the first primes.
    private static func roots(_ count: Int, power: Double) -> [UInt32] {
        (2..<320).filter { n in !(2..<n).contains { n % $0 == 0 } }.prefix(count).map { prime in
            let root = pow(Double(prime), power)
            return UInt32((root - root.rounded(.down)) * 4_294_967_296)
        }
    }
}
