const SYMBOLS: Record<string, string> = {
  Mod: '⌘', Cmd: '⌘', Shift: '⇧', Alt: '⌥', Ctrl: '⌃', Enter: '↩', Tab: '⇥', ArrowUp: '↑', ArrowDown: '↓',
  ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫',
}

function split(key: string): { modifiers: Set<string>; name: string } {
  const name = key.endsWith('--') ? '-' : key.slice(key.lastIndexOf('-') + 1)
  const modifiers = new Set(key.slice(0, key.length - name.length).split('-').filter(Boolean))
  return { modifiers, name }
}

/** "Mod-k Mod-b" becomes "⌘K ⌘B". */
export function displayKey(key: string): string {
  return key
    .split(' ')
    .map((stroke) => {
      const { modifiers, name } = split(stroke)
      const order = ['Ctrl', 'Alt', 'Shift', 'Mod'].filter((modifier) => modifiers.has(modifier))
      return order.map((modifier) => SYMBOLS[modifier]).join('') + (SYMBOLS[name] ?? name.toUpperCase())
    })
    .join(' ')
}

/** Matches a single stroke. Letters use the physical key, since Option changes the typed character. */
export function matchesKey(key: string, event: KeyboardEvent): boolean {
  const { modifiers, name } = split(key)
  if (event.metaKey !== modifiers.has('Mod') || event.ctrlKey !== modifiers.has('Ctrl')) return false
  if (event.altKey !== modifiers.has('Alt')) return false
  if (event.shiftKey !== modifiers.has('Shift')) return false
  if (event.key.toLowerCase() === name.toLowerCase()) return true
  if (/^[a-z]$/.test(name)) return event.altKey && event.code === `Key${name.toUpperCase()}`
  return (name === '[' && event.code === 'BracketLeft') || (name === ']' && event.code === 'BracketRight')
}
