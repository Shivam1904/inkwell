import { type ReactNode, useEffect, useState } from 'react'
import { fuzzyFilter } from '../core/fuzzy'
import { displayKey } from '../core/keys'
import { displayPath, fileName, folderOf } from '../core/paths'
import { useStore } from '../core/store'
import { bridge, type SearchMatch, type SearchResult } from '../services/bridge'
import { commands } from '../state/commands'
import { libraryStore } from '../state/library'
import { attempt, describe, type PaletteMode } from '../state/ui'
import { workspace } from '../state/workspace'
import { insertClip } from './ClipList'

export interface PaletteItem {
  id: string
  label: ReactNode
  detail?: string
  run: () => void
}
export interface PaletteQuery {
  mode: PaletteMode
  text: string
  isRegex: boolean
  matchCase: boolean
  folder?: string
}

const LIMIT = 100

function fileItems(text: string, files: string[]): PaletteItem[] {
  const [, name = text, line] = /^(.*?):(\d*)$/.exec(text) ?? []
  return fuzzyFilter(name, files, displayPath, LIMIT).map((path) => ({
    id: path, label: fileName(path), detail: displayPath(folderOf(path)),
    run: () => void attempt(() => (line ? workspace.openAt(path, Number(line)) : workspace.open(path))),
  }))
}

const commandItems = (text: string): PaletteItem[] =>
  fuzzyFilter(text, commands, ({ title }) => title, LIMIT).map(({ id, title, key, run }) => ({
    id, label: title, detail: key && displayKey(key), run: () => void run(),
  }))

function matchItem(match: SearchMatch): PaletteItem {
  const end = match.previewColumn + match.length
  return {
    id: `${match.path}:${match.line}:${match.column}`,
    label: (
      <>
        {match.preview.slice(0, match.previewColumn).trimStart()}
        <mark>{match.preview.slice(match.previewColumn, end)}</mark>
        {match.preview.slice(end)}
      </>
    ),
    detail: `${fileName(match.path)}:${match.line}`,
    run: () => void attempt(() => workspace.openAt(match.path, match.line, match.column, match.length)),
  }
}

function useFiles(isActive: boolean): string[] {
  const [files, setFiles] = useState<string[]>([])
  useEffect(() => {
    if (isActive) void attempt(async () => setFiles(await bridge.quickOpenFiles()))
  }, [isActive])
  return files
}

interface SearchState {
  /** What the result is for. It trails the typed text until the search has finished. */
  searched: string
  result: SearchResult
  problem: string
}

function useSearch({ mode, text, isRegex, matchCase, folder }: PaletteQuery): SearchState {
  const [state, setState] = useState<SearchState>({
    searched: '', result: { matches: [], isTruncated: false }, problem: '',
  })
  useEffect(() => {
    if (mode !== 'search') return
    let isCurrent = true
    const timer = setTimeout(async () => {
      const next = await bridge.search({ text, isRegex, matchCase, folder }).then(
        (result) => ({ result, problem: '' }),
        (error: unknown) => ({ result: { matches: [], isTruncated: false }, problem: describe(error) }),
      )
      if (isCurrent) setState({ ...next, searched: text })
    }, 150)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [mode, text, isRegex, matchCase, folder])
  return state
}

function searchStatus(text: string, { matches, isTruncated }: SearchResult, problem: string): string {
  if (problem) return problem
  if (!text) return ''
  const files = new Set(matches.map(({ path }) => path)).size
  if (isTruncated) return `Showing the first ${matches.length} matches`
  return matches.length ? `${matches.length} in ${files} ${files === 1 ? 'file' : 'files'}` : 'No matches'
}

export function usePaletteItems(query: PaletteQuery): { items: PaletteItem[]; status: string } {
  const files = useFiles(query.mode === 'files')
  const clips = useStore(libraryStore, (state) => state.clips)
  const { searched, result, problem } = useSearch(query)
  switch (query.mode) {
    case 'files': return { items: fileItems(query.text, files), status: '' }
    case 'commands': return { items: commandItems(query.text), status: '' }
    case 'search': return { items: result.matches.map(matchItem), status: searchStatus(searched, result, problem) }
    case 'clips': {
      const items = fuzzyFilter(query.text, clips, ({ preview }) => preview, LIMIT).map((clip) => ({
        id: clip.id, label: clip.preview, detail: clip.lineCount > 1 ? `${clip.lineCount} lines` : undefined,
        run: () => void insertClip(clip.id),
      }))
      return { items, status: items.length ? '' : 'Nothing copied yet' }
    }
  }
}
