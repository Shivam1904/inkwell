import { useStore } from '../core/store'
import { bridge, type Clip } from '../services/bridge'
import { libraryActions, libraryStore } from '../state/library'
import { attempt } from '../state/ui'
import { workspace } from '../state/workspace'
import { IconButton } from './icons'

export const insertClip = (id: string): Promise<void> =>
  attempt(async () => {
    const text = await bridge.clipText(id)
    if (text !== null) workspace.insert(text)
  })

function ClipRow({ clip }: { clip: Clip }) {
  return (
    <div className="row">
      <button type="button" className="row-main clip" title="Insert at the cursor" onClick={() => void insertClip(clip.id)}>
        <span className="clip-text">{clip.preview}</span>
        {clip.lineCount > 1 && <span className="row-detail">{clip.lineCount} lines</span>}
      </button>
      <span className="row-actions">
        <IconButton icon="copy" label="Copy" onClick={() => void libraryActions.copyClip(clip.id)} />
        <IconButton icon="pin" label={clip.isPinned ? 'Unpin' : 'Pin'} onClick={() => void libraryActions.togglePinClip(clip.id)} />
        <IconButton icon="close" label="Remove" onClick={() => void libraryActions.removeClip(clip.id)} />
      </span>
    </div>
  )
}

function ClipboardNotice() {
  const status = useStore(libraryStore, (state) => state.clipboardStatus)
  if (status === 'on') return null
  if (status === 'paused') return <p className="hint">Paused. New copies are not kept.</p>
  return (
    <div className="hint">
      <p>
        Only copies made in Inkwell are kept. To include other apps, set Inkwell to Allow under Paste from Other Apps in
        System Settings.
      </p>
      <button type="button" className="text-button" onClick={() => void libraryActions.allowClipboard()}>
        Include other apps
      </button>
    </div>
  )
}

export function ClipList({ filter }: { filter: string }) {
  const clips = useStore(libraryStore, (state) => state.clips)
  const shown = clips.filter((clip) => clip.preview.toLowerCase().includes(filter.toLowerCase()))
  return (
    <>
      <ClipboardNotice />
      {shown.map((clip) => <ClipRow key={clip.id} clip={clip} />)}
      {shown.length === 0 && <p className="hint">{filter ? 'No matching copies.' : 'Text you copy appears here.'}</p>}
    </>
  )
}
