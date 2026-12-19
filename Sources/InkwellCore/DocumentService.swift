import CryptoKit
import Foundation

public struct OpenedDocument: Codable, Equatable {
    public let path: String
    public let content: String
    public let version: String
}

public struct SavedDocument: Codable, Equatable {
    public let version: String
    /// Set when the file had changed on disk: where that other version was kept.
    public let conflictCopy: String?
}

/// Reads and writes documents. Never overwrites content it has not seen.
public struct DocumentService {
    public static let maximumBytes = 20 * 1024 * 1024

    public init() {}

    public func open(_ path: String) throws -> OpenedDocument {
        let url = URL(fileURLWithPath: path)
        var isFolder: ObjCBool = false
        guard FileManager.default.fileExists(atPath: path, isDirectory: &isFolder) else {
            throw BackendError("“\(url.lastPathComponent)” no longer exists.")
        }
        guard !isFolder.boolValue else {
            throw BackendError("“\(url.lastPathComponent)” is a folder.")
        }
        let size = try FileManager.default.attributesOfItem(atPath: url.resolvingSymlinksInPath().path)[.size] as? Int ?? 0
        guard size <= Self.maximumBytes else {
            throw BackendError("“\(url.lastPathComponent)” is over 20 MB, which is too large to edit here.")
        }
        let data = try Data(contentsOf: url)
        // String(data:encoding:) drops a byte-order mark, which the next save would then remove from the file.
        let content = String(decoding: data, as: UTF8.self)
        guard !data.contains(0), Data(content.utf8) == data else {
            throw BackendError("“\(url.lastPathComponent)” is not a UTF-8 text file.")
        }
        return OpenedDocument(path: path, content: content, version: Self.version(of: data))
    }

    /// The current version on disk, or nil when the file cannot be read.
    public func version(_ path: String) -> String? {
        (try? Data(contentsOf: URL(fileURLWithPath: path))).map(Self.version(of:))
    }

    /// Writes `content`. If the file no longer matches `expectedVersion`, what is on disk is copied first.
    public func save(path: String, content: String, expectedVersion: String) throws -> SavedDocument {
        let url = URL(fileURLWithPath: path).resolvingSymlinksInPath()
        let data = Data(content.utf8)
        let newVersion = Self.version(of: data)
        var conflictCopy: String?

        if FileManager.default.fileExists(atPath: url.path) {
            let current = try Data(contentsOf: url)
            let currentVersion = Self.version(of: current)
            if currentVersion == newVersion { return SavedDocument(version: newVersion, conflictCopy: nil) }
            if currentVersion != expectedVersion {
                conflictCopy = try keepCopy(of: current, beside: url).path
            }
        } else {
            try FileManager.default.createDirectory(
                at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        }
        try write(data, to: url)
        return SavedDocument(version: newVersion, conflictCopy: conflictCopy)
    }

    public func create(in folder: URL, name: String, content: String) throws -> OpenedDocument {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = Self.freeURL(in: folder, name: Self.cleanName(name))
        let data = Data(content.utf8)
        try data.write(to: url, options: .withoutOverwriting)
        return OpenedDocument(path: url.path, content: content, version: Self.version(of: data))
    }

    /// Renames within the same folder. With `makeUnique`, a taken name gets a number instead of an error.
    public func rename(path: String, to newName: String, makeUnique: Bool) throws -> String {
        let source = URL(fileURLWithPath: path)
        let folder = source.deletingLastPathComponent()
        var name = Self.cleanName(newName)
        guard !name.isEmpty else { throw BackendError("Enter a name for the file.") }
        if (name as NSString).pathExtension.isEmpty, !source.pathExtension.isEmpty {
            name += ".\(source.pathExtension)"
        }
        var target = folder.appendingPathComponent(name)
        if target.path == source.path { return path }
        let onlyCaseDiffers = target.path.lowercased() == source.path.lowercased()
        if !onlyCaseDiffers, FileManager.default.fileExists(atPath: target.path) {
            guard makeUnique else { throw BackendError("“\(name)” already exists in this folder.") }
            target = Self.freeURL(in: folder, name: name)
        }
        try FileManager.default.moveItem(at: source, to: target)
        return target.path
    }

    public func trash(_ path: String) throws {
        try FileManager.default.trashItem(at: URL(fileURLWithPath: path), resultingItemURL: nil)
    }

    // MARK: - Helpers

    static func version(of data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    static func cleanName(_ name: String) -> String {
        let unsafe = CharacterSet(charactersIn: "/:\\").union(.controlCharacters).union(.newlines)
        let cleaned = name.components(separatedBy: unsafe).joined(separator: " ")
            .trimmingCharacters(in: .whitespaces)
        let visible = String(cleaned.drop(while: { $0 == "." }))
        return String(visible.prefix(120))
    }

    static func freeURL(in folder: URL, name: String) -> URL {
        let fallback = name.isEmpty ? "Untitled.md" : name
        let stem = (fallback as NSString).deletingPathExtension
        let suffix = (fallback as NSString).pathExtension
        var candidate = folder.appendingPathComponent(fallback)
        var number = 2
        while FileManager.default.fileExists(atPath: candidate.path) {
            let numbered = suffix.isEmpty ? "\(stem) \(number)" : "\(stem) \(number).\(suffix)"
            candidate = folder.appendingPathComponent(numbered)
            number += 1
        }
        return candidate
    }

    private func keepCopy(of data: Data, beside url: URL) throws -> URL {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd HH.mm.ss"
        let stem = url.deletingPathExtension().lastPathComponent
        let suffix = url.pathExtension.isEmpty ? "" : ".\(url.pathExtension)"
        let name = "\(stem) (other version \(formatter.string(from: Date())))\(suffix)"
        let copy = Self.freeURL(in: url.deletingLastPathComponent(), name: name)
        try data.write(to: copy, options: .withoutOverwriting)
        return copy
    }

    private func write(_ data: Data, to url: URL) throws {
        let permissions = try? FileManager.default.attributesOfItem(atPath: url.path)[.posixPermissions]
        try data.write(to: url, options: .atomic)
        if let permissions {
            try FileManager.default.setAttributes([.posixPermissions: permissions], ofItemAtPath: url.path)
        }
    }
}
