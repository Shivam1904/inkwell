# Inkwell

A small Mac text editor with Sublime Text's shortcuts. It saves by itself, keeps new documents in one folder, and
shows your documents, frequent folders and copied text in the left panel.

- **Autosave.** There is no save step. New documents are named from their first line. If a file changed on disk
  since you opened it, Inkwell keeps both versions.
- **History.** Every document you open stays in the left panel, and you can pin the ones you use most.
- **Folders.** The folders you visit most often are listed first.
- **Clipboard.** Text you copy is kept so you can paste it again. Copies that password managers mark as private are
  skipped.
- **Search** in the current document or in all of them.

Everything stays on your Mac. There is no account.

## Install

There is no download yet, so build it yourself. You need macOS 14 or later, Xcode 16 or later, and Node 22.12 or
later.

    git clone https://github.com/Shivam1904/inkwell.git
    cd inkwell
    scripts/build-app.sh
    cp -R build/Inkwell.app /Applications/

## Shortcuts

| Keys | Action |
| --- | --- |
| ⌘D | Select the next occurrence of a word |
| ⌘K ⌘D | Skip this occurrence |
| ⌃⌘G | Select all occurrences |
| ⌘⇧L | Split the selection into lines |
| ⌃⇧↑ / ⌃⇧↓ | Add a cursor above or below |
| ⌃⌘↑ / ⌃⌘↓ | Move the line up or down |
| ⌘⇧D | Duplicate the line |
| ⌘P | Go to a file |
| ⌘⇧F | Find in all documents |
| ⌘⇧P | Command palette, which lists every command |
| ⌥⌘V | Paste from clipboard history |

Split panes, a minimap, plugins and custom shortcut files are not supported.

## Your data

Documents are plain files in `~/Documents/Notes`, or the folder you choose. The app's own state, including copied
text, is in `~/Library/Application Support/Inkwell`, readable only by your user account but not encrypted.

## Development

    swift test                                     # backend tests
    npm --prefix web ci && npm --prefix web test   # interface tests

To try a build without touching your own documents or clipboard, give it a separate folder:

    INKWELL_HOME=/tmp/inkwell-trial build/Inkwell.app/Contents/MacOS/Inkwell

- `Sources/InkwellCore`: files, history, folders, clipboard and search
- `Sources/Inkwell`: the Mac app: window, menus, clipboard watching
- `web/src/editor/keymap.ts`: editor shortcuts
- `web/src/state/commands.ts`: app shortcuts
- `web/src/styles/tokens.css`: colors and sizes

The editor is [CodeMirror 6](https://codemirror.net), and the interface is built with [React](https://react.dev).

Inkwell is not affiliated with Sublime HQ, the maker of Sublime Text.

## License

[MIT](LICENSE)
