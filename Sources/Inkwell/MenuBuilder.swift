import AppKit

/// A command defined by the web side, shown in the menu bar.
struct MenuCommand: Decodable {
    let id: String
    let title: String
    let menu: String
    /// Such as "Mod-Shift-f". Nil for commands without a single-key shortcut.
    let key: String?
}

enum MenuBuilder {
    static func build(commands: [MenuCommand], target: AnyObject, action: Selector) -> NSMenu {
        let bar = NSMenu()
        bar.addItem(submenu("Inkwell", appItems()))
        for title in ["File", "Edit", "Selection", "Find", "View"] {
            var items = commands.filter { $0.menu == title }.map { commandItem($0, target: target, action: action) }
            if title == "Edit" { items.insert(contentsOf: pasteboardItems(), at: min(2, items.count)) }
            bar.addItem(submenu(title, items))
        }
        let window = submenu("Window", [
            NSMenuItem(title: "Minimize", action: #selector(NSWindow.performMiniaturize), keyEquivalent: "m"),
            NSMenuItem(title: "Zoom", action: #selector(NSWindow.performZoom), keyEquivalent: ""),
        ])
        bar.addItem(window)
        return bar
    }

    private static func appItems() -> [NSMenuItem] {
        let hideOthers = NSMenuItem(
            title: "Hide Others", action: #selector(NSApplication.hideOtherApplications), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        return [
            NSMenuItem(title: "About Inkwell", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: ""),
            .separator(),
            NSMenuItem(title: "Hide Inkwell", action: #selector(NSApplication.hide), keyEquivalent: "h"),
            hideOthers,
            .separator(),
            NSMenuItem(title: "Quit Inkwell", action: #selector(NSApplication.terminate), keyEquivalent: "q"),
        ]
    }

    private static func pasteboardItems() -> [NSMenuItem] {
        [
            .separator(),
            NSMenuItem(title: "Cut", action: #selector(NSText.cut), keyEquivalent: "x"),
            NSMenuItem(title: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c"),
            NSMenuItem(title: "Paste", action: #selector(NSText.paste), keyEquivalent: "v"),
            .separator(),
        ]
    }

    private static func submenu(_ title: String, _ items: [NSMenuItem]) -> NSMenuItem {
        let menu = NSMenu(title: title)
        items.forEach(menu.addItem)
        let holder = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        holder.submenu = menu
        return holder
    }

    private static func commandItem(_ command: MenuCommand, target: AnyObject, action: Selector) -> NSMenuItem {
        let item = NSMenuItem(title: command.title, action: action, keyEquivalent: "")
        item.target = target
        item.representedObject = command.id
        guard let key = command.key else { return item }
        // A trailing "-" is the key itself, as in "Mod--".
        var parts = key.split(separator: "-", omittingEmptySubsequences: true).map(String.init)
        let name = key.hasSuffix("--") ? "-" : parts.removeLast()
        var modifiers: NSEvent.ModifierFlags = []
        for part in parts {
            switch part {
            case "Mod", "Cmd": modifiers.insert(.command)
            case "Shift": modifiers.insert(.shift)
            case "Alt": modifiers.insert(.option)
            case "Ctrl": modifiers.insert(.control)
            default: break
            }
        }
        item.keyEquivalent = specialKeys[name] ?? name.lowercased()
        item.keyEquivalentModifierMask = modifiers
        return item
    }

    private static let specialKeys: [String: String] = [
        "Enter": "\r", "Tab": "\t",
        "ArrowUp": String(UnicodeScalar(NSUpArrowFunctionKey)!), "ArrowDown": String(UnicodeScalar(NSDownArrowFunctionKey)!),
        "F5": String(UnicodeScalar(NSF5FunctionKey)!),
    ]
}
