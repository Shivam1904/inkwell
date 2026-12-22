# Inkwell

A small Mac text editor with Sublime Text's shortcuts. It saves by itself, keeps new documents in one folder, and
shows your documents, frequent folders and copied text in the left panel. Everything stays on your Mac, and there is
no account.

**How to use:** [install it](#install), open Inkwell and press ⌘N to start writing. It saves as you type. Press ⌘D to
select the next match of a word, ⌘P to open a file, and ⌘⇧P to find any command.

![Inkwell with a note open and every "report" selected at once](docs/screenshot.png)

[Install](#install) · [First steps](#first-steps) · [The left panel](#the-left-panel) · [Search](#search) ·
[Shortcuts](#shortcuts) · [Questions](#questions) · [Development](#development)

## Install

There is no ready-made download yet. One command builds Inkwell on your Mac and puts it in Applications.

**1. Get the tools, if you don't have them.** You need macOS 14 or later, and:

- [Xcode](https://apps.apple.com/app/xcode/id497799835) 16 or later, free from the App Store. Open it once after
  installing so it can finish setting up.
- [Node.js](https://nodejs.org) 22.12 or later.

**2. Install Inkwell.** Open the Terminal app and paste:

    git clone https://github.com/Shivam1904/inkwell.git
    cd inkwell
    scripts/install.sh

If something is missing, the script stops and tells you what to do.

**3. Open it** from Applications or Spotlight. If macOS asks whether Inkwell can use your Documents folder, choose
Allow. That is where your notes are kept.

### Update

Quit Inkwell with ⌘Q. Then, in the `inkwell` folder:

    git pull
    scripts/install.sh

Your documents and settings are kept.

### Uninstall

Quit Inkwell and drag it from Applications to the Trash. To remove its history and saved copies too, delete
`~/Library/Application Support/Inkwell`. Your documents stay in `~/Documents/Notes`.

## First steps

1. **Write something.** Press ⌘N, type a title, press Return and keep writing. The document is named after its first
   line. You never need to save: the bottom bar shows **Saved**.
2. **Change a word everywhere.** Click a word and press ⌘D to select it. Each further ⌘D adds the next place it
   appears. Type to change them all at once, and press Esc to go back to one cursor.
3. **Open what you already have.** Press ⌘O to choose a file or folder, or drag files onto the window.
4. **Find any command.** Press ⌘⇧P and type part of its name. Its shortcut is shown beside it.

## The left panel

Drag the panel's edge to resize it, or press ⌘K ⌘B to hide it. Click a heading to fold that section away. The box at
the top filters documents by name and copies by their text.

**History** lists every document in your default folder and every other file you have opened, most recently changed
first. Click one to open it, or double-click to rename it. Point at it for buttons to pin it, show it in Finder or
move it to the Trash. Pinned documents also appear in their own section at the top.

**Folders** shows your default folder, then the ones you use most. Click a folder to see its files. Point at it and
click the magnifying glass to search inside it.

**Clipboard** keeps text you copy. Click a copy to insert it at the cursor, or press ⌥⌘V to pick one from a list.
Point at a copy to pin or remove it. The last 100 are kept, plus any you pin.

- At first, only copies made in Inkwell are kept. To keep copies from other apps too, click **Include other apps** and
  set Inkwell to Allow in System Settings.
- Copies that password managers mark as private are skipped. The pause button stops keeping new ones.

## Search

- **In this document:** ⌘F to find, ⌥⌘F to replace, ⌘G for the next match.
- **In all documents:** ⌘⇧F searches everything in your History. Choose a result to jump to it. **Aa** matches case
  and **.\*** uses a regular expression.
- **By file name:** ⌘P finds files in your History and your frequent folders. Add a line number, as in `plan:12`, to
  go straight to that line.

## Shortcuts

Press ⌘⇧P in the app, or look in the menu bar, for the full list. Shortcuts with two parts, such as ⌘K ⌘D, are
pressed one after the other.

| Selecting | |
| --- | --- |
| ⌘D or ⌃D | Select the word, then its next occurrence |
| ⌘K ⌘D | Skip this occurrence |
| ⌃⌘G | Select all occurrences |
| ⌘L | Select the line |
| ⌘⇧L | Split the selection into lines |
| ⌃⇧↑ and ⌃⇧↓ | Add a cursor above or below |
| ⌘-click | Add a cursor where you click |
| Esc | Back to one cursor |

| Editing | |
| --- | --- |
| ⌃⌘↑ and ⌃⌘↓ | Move the line up or down |
| ⌘⇧D | Duplicate the line |
| ⌃⇧K | Delete the line |
| ⌘J | Join lines |
| ⌘Return | New line below |
| ⌘/ | Comment or uncomment |
| ⌘] and ⌘[ | Indent or unindent |
| F5 | Sort lines |
| ⌘K ⌘U and ⌘K ⌘L | Upper case or lower case |

| Getting around | |
| --- | --- |
| ⌘P | Go to a file |
| ⌃G | Go to a line |
| ⌘⇧F | Find in all documents |
| ⌘1 to ⌘9 | Go to that tab |
| ⌃Tab | Next tab |
| ⌘W and ⌘⇧T | Close a tab, or reopen it |
| ⌘K ⌘B | Show or hide the left panel |
| ⌘= and ⌘- | Larger or smaller text |

## Questions

**Where are my documents?** They are ordinary files in `~/Documents/Notes`. To use another folder for new documents,
choose File > Change Default Folder.

**What if another app changes a file I have open?** Inkwell keeps both. The other app's text is saved beside it as
"name (other version …)".

**I deleted something by mistake.** Documents you delete go to the Mac's Trash, so you can put them back.

**I closed the window. Is Inkwell still running?** Yes, so it can keep your copies and reopen quickly. Click its Dock
icon to bring the window back, or press ⌘Q to quit.

**Is my clipboard history private?** It never leaves your Mac. It is stored in `~/Library/Application Support/Inkwell`,
readable only by your user account, but it is not encrypted.

**Why won't a file open?** Inkwell opens UTF-8 text files up to 20 MB.

**What is missing compared with Sublime Text?** Split panes, a minimap, plugins and a settings file for your own
shortcuts.

## Development

    scripts/build-app.sh                           # makes build/Inkwell.app without installing it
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
