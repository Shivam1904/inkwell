import Foundation

public struct FrequentFolder: Codable, Equatable {
    public let path: String
    public let name: String
    public let isDefault: Bool
}

/// Ranks folders by how often and how recently they are used. A visit counts half as much after a week.
public final class FolderStore {
    struct Visit: Codable {
        var score: Double
        var last: Double
    }

    static let halfLife: Double = 7 * 24 * 60 * 60
    static let maximumStored = 200
    private let file: JSONFile<[String: Visit]>
    private var visits: [String: Visit]

    public init(file: URL) {
        self.file = JSONFile(url: file)
        visits = self.file.load() ?? [:]
    }

    public func recordVisit(_ path: String, at date: Date = Date()) throws {
        let now = date.timeIntervalSince1970
        visits[path] = Visit(score: score(path, at: now) + 1, last: now)
        if visits.count > Self.maximumStored {
            let kept = visits.keys.sorted { score($0, at: now) > score($1, at: now) }.prefix(Self.maximumStored)
            visits = visits.filter { kept.contains($0.key) }
        }
        try file.save(visits)
    }

    public func forget(_ path: String) throws {
        visits.removeValue(forKey: path)
        try file.save(visits)
    }

    /// The default folder first, then the most used folders that still exist.
    public func frequent(notesFolder: URL, limit: Int = 8, at date: Date = Date()) -> [FrequentFolder] {
        let now = date.timeIntervalSince1970
        let others = visits.keys
            .filter { $0 != notesFolder.path && Self.isFolder($0) }
            .sorted { (score($0, at: now), $1) > (score($1, at: now), $0) }
            .prefix(limit)
            .map { FrequentFolder(path: $0, name: ($0 as NSString).lastPathComponent, isDefault: false) }
        let home = FrequentFolder(path: notesFolder.path, name: notesFolder.lastPathComponent, isDefault: true)
        return [home] + others
    }

    private func score(_ path: String, at now: Double) -> Double {
        guard let visit = visits[path] else { return 0 }
        return visit.score * pow(0.5, max(0, now - visit.last) / Self.halfLife)
    }

    private static func isFolder(_ path: String) -> Bool {
        var isFolder: ObjCBool = false
        return FileManager.default.fileExists(atPath: path, isDirectory: &isFolder) && isFolder.boolValue
    }
}
