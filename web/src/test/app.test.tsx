import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeBackend, NOTES } from '../dev/fakeBackend'

type Backend = ReturnType<typeof createFakeBackend>
const plan = `${NOTES}/Plan.md`
const list = `${NOTES}/List.md`

/** Starts the whole app with fresh state, as launching it would. */
async function launch(backend: Backend) {
  vi.resetModules()
  window.webkit = { messageHandlers: { native: backend } }
  const { App } = await import('../components/App')
  const { start } = await import('../state/startup')
  const { workspace } = await import('../state/workspace')
  const { runCommand } = await import('../state/commands')
  render(<App />)
  await start()
  const type = (text: string) => workspace.insert(text)
  return { workspace, runCommand, type, user: userEvent.setup() }
}

let backend: Backend
beforeEach(() => {
  backend = createFakeBackend({ [plan]: 'call the bank', [list]: 'milk\r\neggs\r\n' })
})
const history = () => within(screen.getByRole('region', { name: 'History' }))
const names = () => [...backend.files.keys()].map((path) => path.slice(path.lastIndexOf('/') + 1))

describe('automatic saving', () => {
  it('saves an edit without being asked', async () => {
    const { user, type } = await launch(backend)
    await user.click(await history().findByText('Plan.md'))
    await screen.findByRole('tab', { name: 'Plan.md' })
    type('today: ')
    await waitFor(() => expect(backend.files.get(plan)).toBe('today: call the bank'), { timeout: 2000 })
  })

  it('names a new document after its first line once that line is finished', async () => {
    const { type } = await launch(backend)
    type('Shopping')
    await waitFor(() => expect(names().some((name) => name.startsWith('Untitled'))).toBe(true), { timeout: 2000 })
    type(' trip\n')
    await waitFor(() => expect(names()).toContain('Shopping trip.md'), { timeout: 2000 })
    expect(names()).toHaveLength(3)
  })

  it('never creates a file for an empty document', async () => {
    const { workspace } = await launch(backend)
    expect(await workspace.flush()).toBeNull()
    expect(names()).toHaveLength(2)
  })

  it('keeps text typed while a save is still running', async () => {
    const { workspace, type } = await launch(backend)
    await workspace.open(plan)
    backend.behaviour.saveDelay = 50
    type('a')
    const flushed = workspace.flush()
    await new Promise((resolve) => setTimeout(resolve, 10))
    type('b')
    expect(await flushed).toBeNull()
    expect(backend.files.get(plan)).toBe('abcall the bank')
  })

  it('keeps the tab open and says so when saving fails', async () => {
    const { workspace, type } = await launch(backend)
    const { id } = await workspace.open(plan)
    backend.behaviour.failSaves = true
    type('x')
    await workspace.close(id)
    expect(screen.getByRole('tab', { name: 'Plan.md' })).toBeTruthy()
    expect(await screen.findByText(/Not saved: The disk is full/)).toBeTruthy()
    expect(await workspace.flush()).toContain('The disk is full.')
  })

  it('keeps Windows line endings', async () => {
    const { workspace, type } = await launch(backend)
    await workspace.open(list)
    type('bread\n')
    await workspace.flush()
    expect(backend.files.get(list)).toBe('bread\r\nmilk\r\neggs\r\n')
  })

  it('keeps both versions when another app changed the file', async () => {
    const { workspace, type } = await launch(backend)
    await workspace.open(plan)
    backend.files.set(plan, 'edited elsewhere')
    type('mine ')
    await workspace.flush()
    expect(backend.files.get(plan)).toBe('mine call the bank')
    expect([...backend.files.values()]).toContain('edited elsewhere')
  })

  it('shows outside edits when there is nothing unsaved', async () => {
    const { workspace } = await launch(backend)
    await workspace.open(plan)
    backend.files.set(plan, 'edited elsewhere')
    await workspace.reloadChanged()
    expect(workspace.view?.state.doc.toString()).toBe('edited elsewhere')
    expect(backend.calls).not.toContain('save')
  })
})

describe('tabs', () => {
  it('opens a file once, even when asked twice at the same time', async () => {
    const { workspace } = await launch(backend)
    await Promise.all([workspace.open(plan), workspace.open(plan)])
    expect(screen.getAllByRole('tab', { name: 'Plan.md' })).toHaveLength(1)
  })

  it('comes back with the same tabs after a restart', async () => {
    const first = await launch(backend)
    await first.workspace.open(plan)
    await first.workspace.open(list)
    await window.inkwell?.flush()
    document.body.innerHTML = ''
    await launch(backend)
    expect((await screen.findByRole('tab', { name: 'List.md' })).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Plan.md' })).toBeTruthy()
  })
})

describe('left panel and palette', () => {
  it('renames on double-click and follows with the open tab', async () => {
    const { user, workspace } = await launch(backend)
    await workspace.open(plan)
    await user.dblClick(await history().findByText('Plan.md'))
    const field = await screen.findByRole('textbox', { name: 'New name' })
    await user.clear(field)
    await user.type(field, 'Week.md{Enter}')
    expect(await screen.findByRole('tab', { name: 'Week.md' })).toBeTruthy()
    expect(names()).toContain('Week.md')
  })

  it('lists a folder after a file in it was opened', async () => {
    backend.files.set('/Users/me/code/shop/server.ts', 'start()')
    const { workspace } = await launch(backend)
    await workspace.open('/Users/me/code/shop/server.ts')
    const folders = within(screen.getByRole('region', { name: 'Folders' }))
    expect(await folders.findByText('shop', {}, { timeout: 2000 })).toBeTruthy()
  })

  it('inserts a copied text at the cursor', async () => {
    const { user, workspace } = await launch(backend)
    await backend.postMessage({ method: 'copied', params: JSON.stringify({ text: 'from the clipboard' }) })
    window.inkwell?.receive('clipsChanged', null as never)
    await user.click(await screen.findByText('from the clipboard'))
    await waitFor(() => expect(workspace.view?.state.doc.toString()).toBe('from the clipboard'))
  })

  it('finds text in all documents and goes to the match', async () => {
    const { user, workspace } = await launch(backend)
    await user.keyboard('{Meta>}{Shift>}f{/Shift}{/Meta}')
    await user.type(await screen.findByRole('textbox', { name: 'Find in all documents' }), 'eggs')
    await screen.findByText('1 in 1 file')
    await user.keyboard('{Enter}')
    await screen.findByRole('tab', { name: 'List.md' })
    await waitFor(() => {
      const state = workspace.view?.state
      expect(state?.sliceDoc(state.selection.main.from, state.selection.main.to)).toBe('eggs')
    })
  })

  it('closes the find panel with Escape while typing in it', async () => {
    const { user, runCommand } = await launch(backend)
    runCommand('find')
    const field = await screen.findByRole('textbox', { name: 'Find' })
    field.focus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('textbox', { name: 'Find' })).toBeNull()
  })

  it('goes to a file by a few letters', async () => {
    const { user } = await launch(backend)
    await user.keyboard('{Meta>}p{/Meta}')
    await user.type(await screen.findByRole('textbox', { name: /Go to file/ }), 'pln')
    await waitFor(() => expect(within(screen.getByRole('dialog')).getAllByRole('button')).toHaveLength(1))
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('tab', { name: 'Plan.md' })).toBeTruthy()
  })
})
