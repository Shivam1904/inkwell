import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { fileName } from '../core/paths'
import { type PaletteMode, uiStore } from '../state/ui'
import { workspace } from '../state/workspace'
import { type PaletteItem, usePaletteItems } from './paletteItems'

const prompts: Record<PaletteMode, string> = {
  files: 'Go to file. Add :12 for a line',
  commands: 'Run a command',
  search: 'Find in all documents',
  clips: 'Paste from history',
}

function close(): void {
  uiStore.set({ palette: null })
  workspace.view?.focus()
}

interface ToggleProps {
  label: string
  text: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

const Toggle = ({ label, text, isOn, onChange }: ToggleProps) => (
  <button type="button" className="toggle" title={label} aria-label={label} aria-pressed={isOn} onClick={() => onChange(!isOn)}>
    {text}
  </button>
)

export function Palette({ mode, folder }: { mode: PaletteMode; folder?: string }) {
  const [text, setText] = useState(() => (mode === 'search' ? selectedText() : ''))
  const [isRegex, setRegex] = useState(false)
  const [matchCase, setMatchCase] = useState(false)
  const [index, setIndex] = useState(0)
  const { items, status } = usePaletteItems({ mode, text, isRegex, matchCase, folder })
  const selected = useRef<HTMLButtonElement>(null)
  const current = Math.min(index, Math.max(0, items.length - 1))

  useEffect(() => {
    selected.current?.scrollIntoView?.({ block: 'nearest' })
  }, [current])

  const choose = (item: PaletteItem | undefined) => {
    if (!item) return
    close()
    item.run()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step && items.length) setIndex((current + step + items.length) % items.length)
    else if (event.key === 'Enter') choose(items[current])
    else if (event.key === 'Escape') close()
    else return
    event.preventDefault()
  }
  const prompt = folder ? `Find in ${fileName(folder)}` : prompts[mode]
  return (
    <div className="palette-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="palette" role="dialog" aria-label={prompt} onKeyDown={onKeyDown}>
        <div className="palette-input">
          <input
            autoFocus value={text} placeholder={prompt} aria-label={prompt} spellCheck={false}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              setText(event.target.value)
              setIndex(0)
            }}
          />
          {mode === 'search' && (
            <>
              <Toggle label="Match case" text="Aa" isOn={matchCase} onChange={setMatchCase} />
              <Toggle label="Regular expression" text=".*" isOn={isRegex} onChange={setRegex} />
            </>
          )}
        </div>
        {status && <p className="palette-status" role="status">{status}</p>}
        <div className="palette-list">
          {items.map((item, position) => (
            <button
              key={item.id} ref={position === current ? selected : null} type="button" tabIndex={-1}
              className={`palette-item${position === current ? ' is-selected' : ''}`} onClick={() => choose(item)}
            >
              <span className="palette-label">{item.label}</span>
              {item.detail && <span className="palette-detail">{item.detail}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function selectedText(): string {
  const state = workspace.view?.state
  if (!state) return ''
  const text = state.sliceDoc(state.selection.main.from, state.selection.main.to)
  return text.includes('\n') ? '' : text
}
