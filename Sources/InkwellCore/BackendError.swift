import Foundation

/// An error whose message is shown to the user as is.
public struct BackendError: LocalizedError, Equatable {
    public let message: String
    public var errorDescription: String? { message }

    public init(_ message: String) {
        self.message = message
    }
}
