import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, useMediaQuery } from '@mui/material';
import { packAnimations, TearMs } from './packAnimations';

interface IBoosterPackProps {
    set: string;
    setName: string;

    /** `Pack 1 of 6` */
    label: string;

    /** Whether it tears open by itself, rather than when it is clicked */
    opensItself?: boolean;
    onOpened: () => void;
}

/** Each set's packs have a colour of their own */
const hueOf = (set: string) => ([...set].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) * 47) % 360;

/** A sealed booster, drawn here rather than pictured: its top tears off, and it is gone */
const BoosterPack: React.FC<IBoosterPackProps> = ({ set, setName, label, opensItself = false, onOpened }) => {
    const [isTearing, setIsTearing] = useState(opensItself);
    const isStill = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
    const opened = useRef(onOpened);
    opened.current = onOpened;

    useEffect(() => {
        if (!isTearing) {
            return;
        }
        const timer = setTimeout(() => opened.current(), isStill ? 0 : TearMs);
        return () => clearTimeout(timer);
    }, [isTearing, isStill]);

    // ----------------Styles----------------//
    const hue = hueOf(set);
    const nextHue = (hue + 330) % 360;
    const foil = `linear-gradient(120deg, hsl(${hue} 70% 16%), hsl(${hue} 75% 34%) 28%, hsl(${hue} 85% 62%) 46%, hsl(${nextHue} 75% 36%) 62%, hsl(${nextHue} 70% 15%))`;
    const crimp = 'repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.22) 0 2px, rgba(0, 0, 0, 0.25) 2px 5px)';
    const styles = {
        pack: {
            position: 'relative',
            display: 'block',
            width: '13rem',
            height: '19rem',
            margin: '1rem auto',
            padding: 0,
            border: 0,
            background: 'none',
            color: 'white',
            cursor: isTearing ? 'default' : 'pointer',
            ...(isTearing ? packAnimations.shaking : packAnimations.waiting),
            '&:focus-visible': { outline: '3px solid white', outlineOffset: '6px' },
        },
        top: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '1.6rem',
            background: `${crimp}, ${foil}`,
            borderRadius: '4px 4px 0 0',
            zIndex: 2,
            ...(isTearing ? packAnimations.tearingOff : {}),
        },
        body: {
            position: 'absolute',
            top: '1.6rem',
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            background: foil,
            borderRadius: '0 0 4px 4px',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6), inset 0 0 40px rgba(0, 0, 0, 0.35)',
            '&::after': { content: '""', position: 'absolute', left: 0, right: 0, bottom: 0, height: '1.2rem', background: crimp },
            ...(isTearing ? packAnimations.emptying : {}),
        },
        flash: {
            position: 'absolute',
            top: '15%',
            left: '50%',
            width: '20rem',
            height: '20rem',
            zIndex: 1,
            pointerEvents: 'none',
            background: 'radial-gradient(circle, rgba(255, 250, 225, 0.95), rgba(255, 225, 140, 0.45) 35%, transparent 65%)',
            ...packAnimations.flash,
        },
    } as const;

    return (
        <Box
            component="button"
            type="button"
            aria-label={isTearing ? `Opening ${label}` : `Open ${label}`}
            disabled={isTearing}
            onClick={() => setIsTearing(true)}
            sx={styles.pack}
            data-testid="booster-pack"
        >
            <Box sx={styles.top} />
            <Box sx={styles.body}>
                <Typography sx={{ fontSize: '2.6rem', fontWeight: 800, letterSpacing: '0.12em', lineHeight: 1, margin: 0, textShadow: '0 2px 8px rgba(0, 0, 0, 0.6)' }}>{set}</Typography>
                <Typography sx={{ margin: 0, fontSize: '1rem', fontWeight: 600, textAlign: 'center', padding: '0 0.75rem', textShadow: '0 1px 4px rgba(0, 0, 0, 0.7)' }}>{setName}</Typography>
                <Typography sx={{ margin: 0, fontSize: '0.8rem', opacity: 0.85 }}>{label}</Typography>
            </Box>
            {isTearing && <Box sx={styles.flash} />}
        </Box>
    );
};

export default BoosterPack;
