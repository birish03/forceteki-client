import React from 'react';
import { Box } from '@mui/material';
import { keyframes } from '@mui/system';
import { POP_MS, DEFEAT_FADE_MS } from './clarityConfig';
import { useClarityOfCard } from './ClarityContext';
import { PopKind } from './ClarityStore';
import { BotPickRole } from './clarityTypes';

/** The label a bot's pick of a card shows */
export const pickLabels: Record<BotPickRole, string> = {
    [BotPickRole.Using]: 'Using',
    [BotPickRole.Attacker]: 'Attacker',
    [BotPickRole.Defender]: 'Defender',
    [BotPickRole.Target]: 'Target',
};

const floatUp = keyframes`
    0% { opacity: 0; transform: translate(-50%, -30%) scale(0.8); }
    12% { opacity: 1; transform: translate(-50%, -50%) scale(1.1); }
    70% { opacity: 1; }
    100% { opacity: 0; transform: translate(-50%, -150%) scale(1); }
`;

const fadeInOut = keyframes`
    0% { opacity: 0; }
    12% { opacity: 1; }
    75% { opacity: 1; }
    100% { opacity: 0; }
`;

interface IClarityCardFrameProps {
    uuid: string | undefined;
    children: React.ReactNode;

    /** A defeated unit still drawn where it was: it cannot be clicked, and fades out once its defeat is shown */
    ghost?: { fading: boolean };
}

/**
 * A card at the Twin Suns table with what clarity draws over it: a bot's pick of it (lit in the bot's colour, with what
 * it was picked as), a dashed mark when the latest action changed it, and the damage dealt to it floating up. Draws the
 * card alone when there is none of these.
 */
const ClarityCardFrame: React.FC<IClarityCardFrameProps> = ({ uuid, children, ghost }) => {
    const { pick, mark, pops } = useClarityOfCard(uuid);

    // a defeated unit's glow and mark go as it fades; what floats over it stays until it is over
    const fading = !!ghost?.fading;

    // ----------------Styles----------------//
    const styles = {
        frame: {
            position: 'relative',
            borderRadius: '8px',
            boxShadow: pick && !fading ? `0 0 0 2px ${pick.color}, 0 0 16px 3px ${pick.color}` : 'none',
            outline: mark && !fading ? `2px dashed ${mark}` : '2px dashed transparent',
            outlineOffset: '3px',
            transition: 'box-shadow .25s, outline-color .25s',
            ...(ghost ? { pointerEvents: 'none' } : {}),
        },
        card: ghost ? {
            opacity: fading ? 0 : 0.85,
            transform: fading ? 'scale(0.6) rotate(-12deg)' : 'none',
            transition: `opacity ${DEFEAT_FADE_MS}ms, transform ${DEFEAT_FADE_MS}ms`,
            '@media (prefers-reduced-motion: reduce)': { transform: 'none' },
        } : {},
        tag: {
            position: 'absolute',
            left: '50%',
            // just inside the card's top edge: above it, the arena's edge can cut it off
            top: '3px',
            transform: 'translateX(-50%)',
            zIndex: 4,
            background: pick?.color ?? 'transparent',
            color: '#07101a',
            fontWeight: 800,
            fontSize: '11px',
            lineHeight: 1,
            padding: '3px 7px',
            borderRadius: '999px',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
        },
        // each later number on the same card starts lower, so two shown one step apart do not cover each other
        pop: (kind: PopKind, index: number) => ({
            position: 'absolute',
            left: '50%',
            top: `${45 + index * 24}%`,
            zIndex: 5,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            fontWeight: 800,
            fontSize: kind === PopKind.Damage ? '28px' : '16px',
            color: kind === PopKind.Damage ? '#ff6a55' : '#ffd27a',
            textShadow: '0 2px 6px #000, 0 0 2px #000',
            ...(kind === PopKind.Defeat ? {
                backgroundColor: 'rgba(20, 12, 4, 0.85)',
                border: '1px solid #ffd27a',
                borderRadius: '6px',
                padding: '1px 8px',
            } : {}),
            animation: `${floatUp} ${POP_MS}ms ease-out forwards`,
            '@media (prefers-reduced-motion: reduce)': {
                animation: `${fadeInOut} ${POP_MS}ms linear forwards`,
                transform: 'translate(-50%, -50%)',
            },
        }),
    };

    return (
        <Box sx={styles.frame} data-clarity-uuid={uuid} data-clarity-mark={mark ? 'true' : undefined} aria-hidden={ghost ? true : undefined}>
            {ghost ? <Box sx={styles.card}>{children}</Box> : children}
            {pick && !fading && (
                <Box component="span" sx={styles.tag} data-testid="clarity-pick">
                    {pickLabels[pick.role]}
                </Box>
            )}
            {pops.map((pop, index) => (
                <Box key={pop.id} component="span" sx={styles.pop(pop.kind, index)} role="status" data-testid="clarity-pop">
                    {pop.text}
                </Box>
            ))}
        </Box>
    );
};

export default ClarityCardFrame;
