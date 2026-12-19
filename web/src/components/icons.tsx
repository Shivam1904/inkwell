const paths = {
  pin: 'M9.5 2.5l4 4-2 .6-2.4 2.4.1 2.9-1 1-5.6-5.6 1-1 2.9.1L8.900 4.500zM5 11l-2.500 2.500',
  trash: 'M3 4.500h10M6.500 4.500V3h3v1.500M4.500 4.500l.5 8.500h6l.5-8.500M7 7v3.500M9 7v3.500',
  finder: 'M2.500 12.500v-9h4l1.200 1.500h5.800v7.500zM8 11V7.500M6.300 9L8 7.300 9.700 9',
  folder: 'M2.500 12.500v-9h4l1.200 1.500h5.800v7.500z',
  file: 'M4 2.500h5l3 3v8H4zM9 2.500v3h3',
  plus: 'M8 3.500v9M3.500 8h9',
  close: 'M4.500 4.500l7 7M11.500 4.500l-7 7',
  search: 'M7 11.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM10.300 10.300l3.200 3.200',
  copy: 'M5.500 5.500h7.500v8H5.500zM10.500 5.500v-3H3v8h2.500',
  pause: 'M6 4v8M10 4v8',
  play: 'M5.500 3.500l6.500 4.500-6.500 4.500z',
  chevron: 'M6 4l4 4-4 4',
}

export type IconName = keyof typeof paths

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function IconButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button" className="icon-button" title={label} aria-label={label}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
    >
      <Icon name={icon} />
    </button>
  )
}
