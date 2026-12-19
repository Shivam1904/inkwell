/** An in-memory stand-in for the Mac app, used by the tests and by `npm run dev`. */
import { fileName, folderOf } from '../core/paths'

interface Params {
  path: string
  name: string
  content: string
  expectedVersion: string
  session: string
  text: string
  id: string
  isRestore?: boolean
  makeUnique?: boolean
  isPaused?: boolean
}
export const NOTES = '/Users/me/Documents/Notes'

export function createFakeBackend(initial: Record<string, string> = {}) {
  const files = new Map(Object.entries(initial))
  const modified = new Map([...files.keys()].map((path, index) => [path, Date.now() / 1000 - index * 50_000]))
  const pinned = new Set<string>()
  const visits = new Map<string, number>()
  let clips: { id: string; text: string; isPinned: boolean }[] = []
  let session: string | null = null
  let status = 'on'
  const calls: string[] = []
  const behaviour = { failSaves: false, saveDelay: 0 }

  const write = (path: string, content: string) => {
    files.set(path, content)
    modified.set(path, Date.now() / 1000)
  }
  const free = (path: string): string => {
    let candidate = path
    for (let number = 2; files.has(candidate); number++) candidate = path.replace(/(\.\w+)?$/, ` ${number}$1`)
    return candidate
  }

  const methods: Record<string, (params: Params) => unknown> = {
    library: () => ({
      notesFolder: NOTES,
      history: [...files.keys()]
        .map((path) => ({
          path, modified: modified.get(path) ?? 0, isPinned: pinned.has(path), isElsewhere: !path.startsWith(`${NOTES}/`),
        }))
        .sort((a, b) => b.modified - a.modified),
      folders: [NOTES, ...visits.keys()].map((path) => ({ path, name: fileName(path), isDefault: path === NOTES })),
    }),
    session: () => session,
    saveSession: (params) => { session = params.session },
    open: ({ path, isRestore }) => {
      const content = files.get(path)
      if (content === undefined) throw new Error(`“${fileName(path)}” no longer exists.`)
      if (!isRestore && folderOf(path) !== NOTES) visits.set(folderOf(path), 1)
      return { path, content, version: content }
    },
    create: ({ name, content }) => {
      const path = free(`${NOTES}/${name}`)
      write(path, content)
      return { path, content, version: content }
    },
    save: ({ path, content, expectedVersion }) => {
      if (behaviour.failSaves) throw new Error('The disk is full.')
      const current = files.get(path)
      const isConflict = current !== undefined && current !== expectedVersion && current !== content
      const conflictCopy = isConflict ? free(path.replace(/(\.\w+)?$/, ' (other version)$1')) : null
      if (conflictCopy && current !== undefined) write(conflictCopy, current)
      write(path, content)
      return { version: content, conflictCopy }
    },
    version: ({ path }) => files.get(path) ?? null,
    rename: ({ path, name, makeUnique }) => {
      const wanted = `${folderOf(path)}/${name}`
      if (wanted === path) return path
      if (files.has(wanted) && !makeUnique) throw new Error(`“${name}” already exists in this folder.`)
      const target = free(wanted)
      write(target, files.get(path) ?? '')
      files.delete(path)
      return target
    },
    trash: ({ path }) => { files.delete(path) },
    togglePin: ({ path }) => { if (!pinned.delete(path)) pinned.add(path) },
    folderContents: ({ path }) =>
      [...files.keys()].filter((file) => folderOf(file) === path).map((file) => ({ path: file, name: fileName(file), isFolder: false })),
    visitFolder: ({ path }) => { visits.set(path, 1) },
    forgetFolder: ({ path }) => { visits.delete(path) },
    quickOpenFiles: () => [...files.keys()],
    search: ({ text }) => ({
      isTruncated: false,
      matches: !text ? [] : [...files].flatMap(([path, content]) =>
        content.split('\n').flatMap((line, index) => {
          const column = line.toLowerCase().indexOf(text.toLowerCase())
          return column < 0 ? [] : [{ path, line: index + 1, column, length: text.length, preview: line, previewColumn: column }]
        })),
    }),
    clips: () => clips.map(({ id, text, isPinned }) => ({
      id, preview: text.trim().slice(0, 240), lineCount: text.split('\n').length, copiedAt: 0, isPinned,
    })),
    clipText: ({ id }) => clips.find((clip) => clip.id === id)?.text ?? null,
    copied: ({ text }) => {
      clips = [{ id: text, text, isPinned: false }, ...clips.filter((clip) => clip.text !== text)]
    },
    removeClip: ({ id }) => { clips = clips.filter((clip) => clip.id !== id) },
    togglePinClip: ({ id }) => { clips = clips.map((clip) => (clip.id === id ? { ...clip, isPinned: !clip.isPinned } : clip)) },
    clearClips: () => { clips = clips.filter((clip) => clip.isPinned) },
    pauseClipboard: ({ isPaused }) => { status = isPaused ? 'paused' : 'on' },
    clipboardStatus: () => status,
  }

  const postMessage = async ({ method, params }: { method: string; params: string }): Promise<string> => {
    calls.push(method)
    if (method === 'save' && behaviour.saveDelay) await new Promise((resolve) => setTimeout(resolve, behaviour.saveDelay))
    return JSON.stringify(methods[method]?.(JSON.parse(params) as Params) ?? null)
  }
  return { files, calls, behaviour, postMessage }
}

export function installFakeBackend(): void {
  const backend = createFakeBackend({
    [`${NOTES}/Plan for the week.md`]: '# Plan for the week\n\n- Call the bank\n- **Finish** the report\n- Book `train` tickets\n\n```js\nconst total = items.reduce((sum, item) => sum + item.price, 0)\n```\n',
    [`${NOTES}/Reading list.md`]: '# Reading list\n\nThe report on editors\n',
    '/Users/me/code/shop/server.ts': 'import { createServer } from "http"\n\n// Starts the shop\nexport function start(port: number) {\n  const server = createServer()\n  server.listen(port)\n  return server\n}\n',
  })
  void backend.postMessage({ method: 'copied', params: JSON.stringify({ text: 'npm run build\nnpm test' }) })
  void backend.postMessage({ method: 'copied', params: JSON.stringify({ text: 'https://example.com/a-long-address' }) })
  window.webkit = { messageHandlers: { native: backend } }
}
