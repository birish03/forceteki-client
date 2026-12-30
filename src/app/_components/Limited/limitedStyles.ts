/** The look the Sealed and Draft pages share, after the self-hosted home page */
export const panelSx = {
    padding: { xs: '0.75rem', md: '1rem 1.25rem' },
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    backdropFilter: 'blur(12px)',
    color: 'white',
} as const;

export const headingSx = { margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'white' } as const;
export const hintSx = { margin: 0, color: 'rgba(255, 255, 255, 0.8)', fontSize: '0.95rem' } as const;

export const rowSx = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' } as const;

/** As many cards a row as fit, each at least `min` wide */
export const cardGridSx = (min: string) => ({
    display: 'grid',
    gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 30%), 1fr))`,
    gap: '0.5rem',
    alignItems: 'start',
});

/** The button that goes on to the next step, told apart from the theme's grey ones */
export const mainButtonSx = {
    backgroundColor: '#1f6fa8',
    '&:hover': { backgroundColor: '#2a86c8' },
    '&.Mui-disabled': { backgroundColor: '#292929', color: '#8a8a8a' },
} as const;

export const toggleSx = {
    color: 'white',
    textTransform: 'none',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    '&.Mui-selected, &.Mui-selected:hover': { color: 'white', backgroundColor: '#1f6fa8' },
    '&.Mui-disabled': { color: 'rgba(255, 255, 255, 0.45)', borderColor: 'rgba(255, 255, 255, 0.2)' },
} as const;
