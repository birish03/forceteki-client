import React from 'react';
import { Box, Typography } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { useDiscardPilePopup } from '@/app/_hooks/useDiscardPilePopup';
import { heldCounters } from './twinSunsSeats';

interface ISeatStripProps {
    playerId: string;
}

/**
 * The edge of a seat at the Twin Suns table: the player's name, whether it is their turn or they are out, the counters
 * they hold, and, for an opponent, their resources and how many cards they have in hand, deck and discard (which can be
 * opened, as in 1v1). The connected player's own counts are in their tray at the bottom of the screen.
 */
const SeatStrip: React.FC<ISeatStripProps> = ({ playerId }) => {
    const { gameState, connectedPlayer } = useGame();
    const toggleDiscard = useDiscardPilePopup(playerId);
    const player = gameState.players[playerId];
    const isConnectedPlayer = playerId === connectedPlayer;
    const sideColor = isConnectedPlayer ? 'var(--initiative-blue)' : 'var(--initiative-red)';

    const isEliminated = !!player.isEliminated;
    const isTheirTurn = !isEliminated && player.isActionPhaseActivePlayer === true;
    const name = player.user?.username ?? player.name;
    const piles = player.cardPiles;
    const discard: ICardData[] = piles.discard ?? [];
    const hasSelectableDiscard = discard.some((card) => card.selectable === true);
    const credits = player.credits?.length ?? 0;

    const counts: [string, string | number][] = isConnectedPlayer ? [] : [
        ['Resources', `${player.availableResources ?? 0}/${piles.resources?.length ?? 0}`],
        ...(credits > 0 ? [['Credits', credits] as [string, number]] : []),
        ['Hand', piles.hand?.length ?? 0],
        ['Deck', player.numCardsInDeck ?? 0],
    ];

    // ----------------Styles----------------//
    const styles = {
        strip: {
            flex: '0 0 auto',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            minWidth: 0,
            padding: '0 0.5rem',
            height: '2rem',
        },
        name: {
            color: 'white',
            fontWeight: 700,
            fontSize: '1rem',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            minWidth: 0,
            textShadow: '1px 1px 4px black',
        },
        badge: {
            flexShrink: 0,
            fontSize: '0.7rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            borderRadius: '6px',
            padding: '1px 6px',
            color: 'black',
        },
        chip: {
            flexShrink: 0,
            fontSize: '0.75rem',
            fontWeight: 600,
            borderRadius: '20px',
            padding: '0 8px',
            border: `2px solid ${sideColor}`,
            color: sideColor,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
        },
        counts: {
            marginLeft: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            flexShrink: 0,
            fontSize: '0.8rem',
            color: 'rgba(255, 255, 255, 0.75)',
        },
        countValue: {
            fontWeight: 700,
            color: 'white',
            marginLeft: '0.25rem',
        },
        discardButton: {
            cursor: 'pointer',
            borderRadius: '6px',
            padding: '1px 6px',
            border: `1px solid ${hasSelectableDiscard ? 'var(--selection-green)' : 'rgba(255, 255, 255, 0.25)'}`,
            boxShadow: hasSelectableDiscard ? '0 0 8px var(--selection-green)' : 'none',
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
        },
    };

    return (
        <Box sx={styles.strip} data-testid={`twin-suns-strip-${playerId}`}>
            <Typography sx={styles.name} title={name}>{name}</Typography>
            {isEliminated && <Box component="span" sx={{ ...styles.badge, backgroundColor: 'rgba(255, 255, 255, 0.8)' }}>Eliminated</Box>}
            {isTheirTurn && (
                <Box component="span" sx={{ ...styles.badge, backgroundColor: sideColor }}>
                    {isConnectedPlayer ? 'Your turn' : 'Their turn'}
                </Box>
            )}
            {heldCounters(player).map((counter) => (
                <Box key={counter} component="span" sx={styles.chip} data-testid={`twin-suns-counter-${counter.toLowerCase()}`}>{counter}</Box>
            ))}
            {!isConnectedPlayer && (
                <Box sx={styles.counts}>
                    {counts.map(([label, value]) => (
                        <span key={label}>
                            {label}
                            <Box component="span" sx={styles.countValue} data-testid={`twin-suns-count-${label.toLowerCase()}`}>{value}</Box>
                        </span>
                    ))}
                    <Box component="button" type="button" sx={{ ...styles.discardButton, font: 'inherit', color: 'inherit' }} onClick={toggleDiscard}>
                        Discard
                        <Box component="span" sx={styles.countValue} data-testid="twin-suns-count-discard">{discard.length}</Box>
                    </Box>
                </Box>
            )}
        </Box>
    );
};

export default SeatStrip;
