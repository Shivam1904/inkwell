import Foundation

public struct IndexedFile: Codable, Equatable {
    public let path: String
    public let modified: Double
}

public struct FolderEntry: Codable, Equatable {
    public let path: String
    public let name: String
    public let isFolder: Bool
}

/// Lists the text files in a folder, skipping hidden, generated and binary ones.
public enum FileIndex {
    static let skippedFolders: Set<String> = [
        "node_modules", "bower_components", "build", "dist", "DerivedData", "Pods", "venv", "__pycache__", "target",
    ]
    static let binaryExtensions: Set<String> = [
        "png", "jpg", "jpeg", "gif", "webp", "heic", "tiff", "bmp", "ico", "icns", "psd", "ai", "sketch", "fig",
        "mp3", "wav", "m4a", "aac", "flac", "mp4", "mov", "avi", "mkv", "webm",
        "zip", "gz", "tar", "tgz", "bz2", "xz", "7z", "rar", "dmg", "pkg", "iso", "jar",
        "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "pages", "numbers", "key", "epub",
        "ttf", "otf", "woff", "woff2", "eot",
        "o", "a", "so", "dylib", "exe", "dll", "class", "pyc", "wasm", "bin", "sqlite", "db",
    ]

    public static func files(under root: URL, limit: Int = 5000) -> [IndexedFile] {
        let keys: [URLResourceKey] = [.isDirectoryKey, .isRegularFileKey, .contentModificationDateKey]
        guard let walker = FileManager.default.enumerator(
            at: root, includingPropertiesForKeys: keys, options: [.skipsHiddenFiles, .skipsPackageDescendants])
        else { return [] }
        // The walker can report paths with symlinks resolved. Keep them as the caller spelled the root.
        let resolvedRoot = realpath(root.path, nil).map { pointer in
            defer { free(pointer) }
            return String(cString: pointer)
        } ?? root.path
        var found: [IndexedFile] = []
        for case let url as URL in walker {
            guard let values = try? url.resourceValues(forKeys: Set(keys)) else { continue }
            if values.isDirectory == true {
                if skippedFolders.contains(url.lastPathComponent) { walker.skipDescendants() }
                continue
            }
            guard values.isRegularFile == true, isProbablyText(url) else { continue }
            let modified = values.contentModificationDate?.timeIntervalSince1970 ?? 0
            let path = url.path.hasPrefix(root.path + "/")
                ? url.path : root.path + url.path.dropFirst(resolvedRoot.count)
            found.append(IndexedFile(path: path, modified: modified))
            if found.count >= limit { break }
        }
        return found
    }

    /// Direct children, folders first.
    public static func children(of folder: URL) throws -> [FolderEntry] {
        let urls = try FileManager.default.contentsOfDirectory(
            at: folder, includingPropertiesForKeys: [.isDirectoryKey], options: [.skipsHiddenFiles])
        return urls.compactMap { url -> FolderEntry? in
            let isFolder = (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? false
            guard isFolder || isProbablyText(url) else { return nil }
            let name = url.lastPathComponent
            return FolderEntry(path: folder.appendingPathComponent(name).path, name: name, isFolder: isFolder)
        }.sorted {
            $0.isFolder == $1.isFolder
                ? $0.name.localizedStandardCompare($1.name) == .orderedAscending
                : $0.isFolder
        }
    }

    static func isProbablyText(_ url: URL) -> Bool {
        !binaryExtensions.contains(url.pathExtension.lowercased())
    }
}
