/** The deck builder's colours: a dark play mat and a black card binder, with the site's initiative blue for controls */
export const Palette = {
    ink: '#eef3f8',
    muted: 'rgba(226, 236, 246, 0.68)',
    line: 'rgba(190, 215, 240, 0.16)',
    bar: '#121a24',
    mat: '#1b2836',
    matEdge: '#111a24',
    binder: '#0b0d10',
    pocket: 'rgba(255, 255, 255, 0.045)',
    accent: '#00BAFF',
    highlight: '#FFFE50',
    warning: '#ffb25e',
    cut: '#ff6b61',
    drawer: '#8fdcb0',
};

export const smallButton = {
    minWidth: 0,
    height: '36px',
    padding: '0 10px',
    borderRadius: '8px',
    border: 'none',
    background: 'rgba(255, 255, 255, 0.07)',
    color: Palette.ink,
    font: 'inherit',
    fontSize: '14px',
    fontWeight: 600,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transition: 'background 120ms',
    '@media (hover: hover)': { '&:hover:not(:disabled, [aria-pressed="true"], [aria-selected="true"])': { background: 'rgba(255, 255, 255, 0.15)' } },
    '&:disabled': { opacity: 0.35, cursor: 'default' },
    '&:focus-visible': { outline: `2px solid ${Palette.accent}`, outlineOffset: '1px' },
    '&[aria-pressed="true"], &[aria-selected="true"]': { background: Palette.accent, color: '#00131c' },
    '& svg': { fontSize: '20px' },
};

/** Shared by everything that shows a card's image */
export const cardFaceStyles = {
    '& .cardFace': {
        position: 'relative',
        display: 'block',
        width: '100%',
        height: '100%',
        borderRadius: '5% / 3.6%',
        overflow: 'hidden',
        background: '#1d2733',
        '&.landscape': { borderRadius: '3.6% / 5%' },
        '& img': { display: 'block', width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' },
        '&.highlighted': { boxShadow: `0 0 0 3px ${Palette.highlight}, 0 0 14px 2px rgba(255, 254, 80, 0.45)` },
    },
    '& .cardFaceText': {
        position: 'absolute',
        inset: 0,
        padding: '8%',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        fontSize: '13px',
        lineHeight: 1.15,
        fontWeight: 600,
        color: Palette.ink,
        overflow: 'hidden',
        '& span': { fontWeight: 400, color: Palette.muted },
    },
};

/** On anything that can be dragged: a long touch picks it up, rather than opening the browser's own menu */
export const draggableStyles = {
    cursor: 'grab',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
    '&:focus-visible': { outline: `3px solid ${Palette.accent}`, outlineOffset: '2px' },
} as const;

/** The paper of a dialog: a heading, a few words, fields, and its buttons */
export const dialogStyles = {
    boxSizing: 'border-box',
    width: 'min(460px, calc(100vw - 32px))',
    margin: 0,
    padding: '20px',
    borderRadius: '14px',
    background: Palette.bar,
    backgroundImage: 'none',
    color: Palette.ink,
    border: `1px solid ${Palette.line}`,
    '& h2': { margin: '0 0 6px', fontSize: '20px', fontWeight: 600 },
    '& p': { margin: '0 0 12px', color: Palette.muted, fontSize: '15px', lineHeight: 1.4 },
    '& .error': { color: Palette.cut },
    '& input, & textarea': { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '8px', border: `1px solid ${Palette.line}`, background: 'rgba(0, 0, 0, 0.35)', color: Palette.ink, font: 'inherit', fontSize: '16px', resize: 'vertical' },
    '& .buttons': { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' },
    '& button': { ...smallButton, height: '42px', padding: '0 16px' },
    '& button.main': { background: Palette.accent, color: '#00131c' },
};

/** A message at the bottom of the page */
export const messageStyles = { background: '#0a1017', color: Palette.ink, border: `1px solid ${Palette.line}`, fontSize: '15px' };
