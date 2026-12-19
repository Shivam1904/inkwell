export const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

export const folderOf = (path: string): string => path.slice(0, path.lastIndexOf('/')) || '/'

/** Shortens the home folder to "~". */
export const displayPath = (path: string): string => path.replace(/^\/Users\/[^/]+(?=\/|$)/, '~')
