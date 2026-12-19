import Foundation

public struct HistoryItem: Codable, Equatable {
    public let path: String
    public let modified: Double
    public let isPinned: Bool
    /// True for files kept outside the default folder.
    public let isElsewhere: Bool
}

/// Remembers opened and pinned files, and lists them together with the default folder's documents.
public final class HistoryStore {
    struct Record: Codable {
        var opened: [String: Double] = [:]
        var pinned: [String] = []
    }

    static let maximumOpened = 500
    private let file: JSONFile<Record>
    private var record: Record

    public init(file: URL) {
        self.file = JSONFile(url: file)
        record = self.file.load() ?? Record()
    }

    public func recordOpened(_ path: String, at date: Date = Date()) throws {
        record.opened[path] = date.timeIntervalSince1970
        if record.opened.count > Self.maximumOpened {
            let newest = record.opened.sorted { $0.value > $1.value }.prefix(Self.maximumOpened)
            record.opened = Dictionary(uniqueKeysWithValues: newest.map { ($0.key, $0.value) })
        }
        try file.save(record)
    }

    public func togglePin(_ path: String) throws {
        if let index = record.pinned.firstIndex(of: path) {
            record.pinned.remove(at: index)
        } else {
            record.pinned.append(path)
        }
        try file.save(record)
    }

    public func renamed(from old: String, to new: String) throws {
        if let opened = record.opened.removeValue(forKey: old) { record.opened[new] = opened }
        record.pinned = record.pinned.map { $0 == old ? new : $0 }
        try file.save(record)
    }

    public func forget(_ path: String) throws {
        record.opened.removeValue(forKey: path)
        record.pinned.removeAll { $0 == path }
        try file.save(record)
    }

    /// Every document, most recently edited first. Files that have since been deleted are left out.
    public func items(notesFolder: URL) -> [HistoryItem] {
        let local = FileIndex.files(under: notesFolder)
        let known = Set(local.map(\.path))
        let pinned = Set(record.pinned)
        let elsewhere = Set(record.opened.keys).union(pinned).subtracting(known).compactMap { path -> HistoryItem? in
            let attributes = try? FileManager.default.attributesOfItem(atPath: path)
            guard let modified = attributes?[.modificationDate] as? Date else { return nil }
            return HistoryItem(
                path: path, modified: modified.timeIntervalSince1970,
                isPinned: pinned.contains(path), isElsewhere: !path.hasPrefix(notesFolder.path + "/"))
        }
        let items = local.map {
            HistoryItem(path: $0.path, modified: $0.modified, isPinned: pinned.contains($0.path), isElsewhere: false)
        }
        return (items + elsewhere).sorted { ($0.modified, $1.path) > ($1.modified, $0.path) }
    }
}
