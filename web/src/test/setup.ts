import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no layout, which CodeMirror asks about when it draws.
const noRects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList
Range.prototype.getClientRects = noRects
Range.prototype.getBoundingClientRect = () => new DOMRect()

afterEach(cleanup)
