import Foundation

public struct SearchQuery: Codable {
    public let text: String
    public let isRegex: Bool
    public let matchCase: Bool

    public init(text: String, isRegex: Bool = false, matchCase: Bool = false) {
        self.text = text
        self.isRegex = isRegex
        self.matchCase = matchCase
    }
}

/// One match. Columns count UTF-16 units, the same as JavaScript strings.
public struct SearchMatch: Codable, Equatable {
    public let path: String
    public let line: Int
    public let column: Int
    public let length: Int
    public let preview: String
    public let previewColumn: Int
}

public struct SearchResult: Codable {
    public let matches: [SearchMatch]
    public let isTruncated: Bool
}

public enum FileSearch {
    static let maximumBytes = 2 * 1024 * 1024
    static let previewLead = 40
    static let previewLength = 200

    public static func run(_ query: SearchQuery, in paths: [String], limit: Int = 500) throws -> SearchResult {
        guard !query.text.isEmpty else { return SearchResult(matches: [], isTruncated: false) }
        let pattern = query.isRegex ? query.text : NSRegularExpression.escapedPattern(for: query.text)
        guard let regex = try? NSRegularExpression(
            pattern: pattern, options: query.matchCase ? [] : [.caseInsensitive])
        else { throw BackendError("That is not a valid regular expression.") }

        var matches: [SearchMatch] = []
        for path in paths {
            for (index, line) in lines(of: path).enumerated() {
                let range = NSRange(location: 0, length: line.length)
                for match in regex.matches(in: line as String, range: range) where match.range.length > 0 {
                    if matches.count == limit { return SearchResult(matches: matches, isTruncated: true) }
                    matches.append(makeMatch(path: path, line: index + 1, text: line, range: match.range))
                }
            }
        }
        return SearchResult(matches: matches, isTruncated: false)
    }

    private static func lines(of path: String) -> [NSString] {
        let url = URL(fileURLWithPath: path)
        guard let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize, size <= maximumBytes,
              let data = try? Data(contentsOf: url), !data.contains(0),
              let text = String(data: data, encoding: .utf8)
        else { return [] }
        return text.replacingOccurrences(of: "\r\n", with: "\n")
            .replacingOccurrences(of: "\r", with: "\n")
            .components(separatedBy: "\n")
            .map { $0 as NSString }
    }

    private static func makeMatch(path: String, line: Int, text: NSString, range: NSRange) -> SearchMatch {
        var start = max(0, range.location - previewLead)
        if start > 0 { start = text.rangeOfComposedCharacterSequence(at: start).location }
        let end = min(text.length, start + previewLength)
        let safe = text.rangeOfComposedCharacterSequences(for: NSRange(location: start, length: end - start))
        return SearchMatch(
            path: path, line: line, column: range.location, length: range.length,
            preview: text.substring(with: safe), previewColumn: range.location - safe.location)
    }
}
