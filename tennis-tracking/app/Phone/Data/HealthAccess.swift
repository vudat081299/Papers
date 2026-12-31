import Foundation
import HealthKit
import TennisCore

/// Everything the iPhone asks of Health, in one question: to write the workout of the Watch, to read the player's body.
@MainActor
enum HealthAccess {
    static let store = HKHealthStore()
    private static let toWrite: Set<HKSampleType> = [HKObjectType.workoutType()]
    private static let toRead: Set<HKObjectType> = [HKCharacteristicType(.dateOfBirth), HKCharacteristicType(.biologicalSex), HKQuantityType(.height), HKQuantityType(.bodyMass)]

    static func ask() async {
        guard await isUnasked() else { return }
        do {
            try await store.requestAuthorization(toShare: toWrite, read: toRead)
        } catch {
            Log.fail(.app, "ask for Health", error)
        }
    }

    private static func isUnasked() async -> Bool {
        guard HKHealthStore.isHealthDataAvailable() else { return false }
        return (try? await store.statusForAuthorizationRequest(toShare: toWrite, read: toRead)) == .shouldRequest
    }

    /// Health does not tell a refusal from an empty field: both are missing here.
    static func body() async -> BodyNumbers {
        guard HKHealthStore.isHealthDataAvailable(), await !isUnasked() else { return [:] }
        var numbers = BodyNumbers()
        numbers[.birthYear] = (try? store.dateOfBirthComponents())?.year
        numbers[.sex] = (try? store.biologicalSex()).flatMap { sex($0.biologicalSex)?.rawValue }
        numbers[.height] = await newest(.height, in: .meterUnit(with: .centi))
        numbers[.weight] = await newest(.bodyMass, in: .gramUnit(with: .kilo))
        return numbers
    }

    private static func sex(_ sex: HKBiologicalSex) -> BodySex? {
        switch sex {
        case .female: return .female
        case .male: return .male
        case .other: return .other
        default: return nil
        }
    }

    private static func newest(_ type: HKQuantityTypeIdentifier, in unit: HKUnit) async -> Int? {
        let query = HKSampleQueryDescriptor(predicates: [.quantitySample(type: HKQuantityType(type))], sortDescriptors: [SortDescriptor(\.startDate, order: .reverse)], limit: 1)
        do {
            return try await query.result(for: store).first.map { Int($0.quantity.doubleValue(for: unit).rounded()) }
        } catch {
            Log.fail(.app, "read from Health", error)
            return nil
        }
    }
}

extension BodySource {
    static let health = BodySource(ask: { await HealthAccess.ask() }, read: { await HealthAccess.body() })
}
