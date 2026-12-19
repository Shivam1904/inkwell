import Foundation

public struct Clip: Codable, Equatable {
    public let id: String
    public let text: String
    public var copiedAt: Double
    public var isPinned: Bool
}

/// What the panel shows. The full text is only fetched when a clip is used.
public struct ClipSummary: Codable, Equatable {
    public let id: String
    public let preview: String
    public let lineCount: Int
    public let copiedAt: Double
    public let isPinned: Bool
}

public final class ClipboardStore {
    static let maximumClips = 100
    static let maximumBytes = 200 * 1024
    static let previewLength = 240

    private let file: JSONFile<[Clip]>
    private var clips: [Clip]

    public init(file: URL) {
        self.file = JSONFile(url: file)
        clips = self.file.load() ?? []
    }

    /// Adds text to the top. Text copied before moves up instead of appearing twice. Returns whether it was kept.
    @discardableResult
    public func add(_ text: String, at date: Date = Date()) throws -> Bool {
        let isBlank = text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        guard !isBlank, text.utf8.count <= Self.maximumBytes else { return false }
        let now = date.timeIntervalSince1970
        if let index = clips.firstIndex(where: { $0.text == text }) {
            var clip = clips.remove(at: index)
            clip.copiedAt = now
            clips.insert(clip, at: 0)
        } else {
            clips.insert(Clip(id: UUID().uuidString, text: text, copiedAt: now, isPinned: false), at: 0)
        }
        let dropped = Set(clips.filter { !$0.isPinned }.dropFirst(Self.maximumClips).map(\.id))
        clips.removeAll { dropped.contains($0.id) }
        try file.save(clips)
        return true
    }

    public func text(of id: String) -> String? {
        clips.first { $0.id == id }?.text
    }

    public func remove(_ id: String) throws {
        clips.removeAll { $0.id == id }
        try file.save(clips)
    }

    public func togglePin(_ id: String) throws {
        guard let index = clips.firstIndex(where: { $0.id == id }) else { return }
        clips[index].isPinned.toggle()
        try file.save(clips)
    }

    /// Removes everything that is not pinned.
    public func clear() throws {
        clips.removeAll { !$0.isPinned }
        try file.save(clips)
    }

    /// Pinned clips first, each group newest first.
    public func summaries() -> [ClipSummary] {
        (clips.filter(\.isPinned) + clips.filter { !$0.isPinned }).map { clip in
            let trimmed = clip.text.trimmingCharacters(in: .whitespacesAndNewlines)
            return ClipSummary(
                id: clip.id, preview: String(trimmed.prefix(Self.previewLength)),
                lineCount: clip.text.components(separatedBy: .newlines).count,
                copiedAt: clip.copiedAt, isPinned: clip.isPinned)
        }
    }
}
