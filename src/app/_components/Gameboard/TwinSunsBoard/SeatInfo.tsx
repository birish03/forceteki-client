import React from 'react';
import { Box, Typography } from '@mui/material';
import { Groups } from '@mui/icons-material';
import { useGame } from '@/app/_contexts/Game.context';
import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { useDiscardPilePopup, usePilePopup } from '@/app/_hooks/useDiscardPilePopup';
import { areTeammates, sideColorOf, teamNumberOf } from '@/app/_utils/teams';
import { heldCounters } from './twinSunsSeats';
import { s3ImageURL } from '@/app/_utils/s3Utils';

interface ISeatInfoProps {
    playerId: string;

    /** In a seat the width of the table, where it sits between the leaders and base rather than filling the space */
    fullWidth?: boolean;
}

/**
 * A player's details at the Twin Suns table, between their leaders and their base: their name, whether it is their turn
 * or they are out, the counters they hold, and, for an opponent, their resources and how many cards they have in hand,
 * deck and discard (which can be opened, as in 1v1). Their hand and deck show in their card back, as their hand does
 * across a 1v1 table. In 2v2 Twin Suns the teammate is marked, in the connected player's colour, and their hand can be
 * opened too. The connected player's own counts are in their tray at the bottom of the screen.
 */
const SeatInfo: React.FC<ISeatInfoProps> = ({ playerId, fullWidth = false }) => {
    const { gameState, connectedPlayer, isSpectator } = useGame();
    const toggleDiscard = useDiscardPilePopup(playerId);
    const toggleHand = usePilePopup(playerId, 'hand');
    const toggleCredits = usePilePopup(playerId, 'credits');
    const player = gameState.players[playerId];
    const isConnectedPlayer = playerId === connectedPlayer;
    // 2v2 Twin Suns: the teammate of the player whose seat the table is seen from is on their side. A player can open
    // their teammate's hand; a spectator sees which team each player is on instead.
    const isTeammate = !isSpectator && areTeammates(gameState, connectedPlayer, playerId);
    const spectatedTeam = isSpectator ? teamNumberOf(gameState, playerId) : null;
    const sideColor = sideColorOf(gameState, connectedPlayer, playerId);

    const isEliminated = !!player.isEliminated;
    // 2v2: a player whose base is defeated is not eliminated, and plays on
    const isBaseDefeated = !isEliminated && !!player.baseDefeated;
    const isTheirTurn = !isEliminated && player.isActionPhaseActivePlayer === true;
    const name = player.user?.username ?? player.name;
    const piles = player.cardPiles;
    const discard: ICardData[] = piles.discard ?? [];
    const hasSelectableDiscard = discard.some((card) => card.selectable === true);
    const creditTokens: ICardData[] = piles.credits ?? [];
    const credits = creditTokens.length;
    const hasSelectableCredit = creditTokens.some((card) => card.selectable === true);
    const hasSelectedCredit = creditTokens.some((card) => card.selected === true);
    const handCount = piles.hand?.length ?? 0;
    const deckCount = player.numCardsInDeck ?? 0;
    // a spectator is sent nobody's cosmetics, so sees the default
    const cardbackPath = player.user?.cosmetics?.cardback?.path ?? s3ImageURL('game/swu-cardback.webp');

    // each count, with the card backs it shows (a small fan for the hand, one for the deck)
    const counts: [string, string | number, number][] = isConnectedPlayer ? [] : [
        ['Resources', `${player.availableResources ?? 0}/${piles.resources?.length ?? 0}`, 0],
        ...(isTeammate ? [] : [['Hand', handCount, Math.min(handCount, 3)] as [string, number, number]]),
        ['Deck', deckCount, Math.min(deckCount, 1)],
    ];

    // ----------------Styles----------------//
    // The details are sized to their box, in container query units, so they fit a quarter of a small window as well
    // as a large one: the text is a share of the box's height (or of its width, in a narrow box), between 0.6rem and
    // 0.78rem, and the rest is in ems. In a narrow box the counts leave out their card backs, so they take two rows.
    const styles = {
        info: {
            // between the leaders and the base: in a quarter it takes the space between them (the cards shrink a little
            // rather than squeeze it past its minimum), in a seat the width of the table it has a width of its own
            flex: fullWidth ? '0 1 22rem' : '1 1 0',
            minWidth: '8.5rem',
            height: '100%',
            containerType: 'size',
            overflow: 'hidden',
        },
        content: {
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            // when the details are taller than the box, it is the counts at the bottom that are cut off, not the name
            justifyContent: 'safe center',
            alignItems: 'center',
            gap: '0.35em',
            fontSize: 'clamp(0.6rem, min(12.5cqh, 9cqw), 0.78rem)',
            lineHeight: 1.3,
        },
        row: {
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            columnGap: '0.5em',
            rowGap: '0.25em',
            maxWidth: '100%',
        },
        name: {
            color: 'white',
            fontWeight: 700,
            fontSize: '1.3em',
            lineHeight: 1.2,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: '100%',
            textShadow: '1px 1px 4px black',
        },
        badge: {
            flexShrink: 0,
            fontSize: '0.88em',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            borderRadius: '6px',
            padding: '0.1em 0.6em',
            color: 'black',
        },
        teamBadge: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.2em',
            padding: '0.05em 0.45em',
        },
        teamIcon: {
            fontSize: '1.35em',
        },
        chip: {
            flexShrink: 0,
            fontSize: '0.9em',
            fontWeight: 600,
            borderRadius: '20px',
            padding: '0 0.8em',
            border: `2px solid ${sideColor}`,
            color: sideColor,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
        },
        counts: {
            columnGap: '0.9em',
            color: 'rgba(255, 255, 255, 0.75)',
        },
        countValue: {
            fontWeight: 700,
            color: 'white',
            marginLeft: '0.3em',
        },
        count: {
            display: 'flex',
            alignItems: 'center',
            whiteSpace: 'nowrap',
            textShadow: '1px 1px 3px black',
        },
        cardBacks: {
            display: 'flex',
            marginRight: '0.35em',
            '@container (max-width: 12rem)': {
                display: 'none',
            },
        },
        cardBack: {
            width: '0.95em',
            height: '1.35em',
            borderRadius: '2px',
            backgroundImage: `url(${cardbackPath})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            boxShadow: '0 0 3px rgba(0, 0, 0, 0.9)',
            '& + &': {
                marginLeft: '-0.55em',
            },
        },
        handButton: {
            cursor: 'pointer',
            borderRadius: '6px',
            padding: '0.05em 0.6em',
            whiteSpace: 'nowrap',
            border: `1px solid ${sideColor}`,
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
        },
        // an opponent's Credit tokens open like their discard pile: an ability that defeats any player's Credit token
        // chooses it there, so they light up in the colour of an enemy's card that can be chosen
        creditsButton: {
            cursor: 'pointer',
            borderRadius: '6px',
            padding: '0.05em 0.6em',
            whiteSpace: 'nowrap',
            border: `1px solid ${hasSelectedCredit ? 'var(--selection-blue)' : hasSelectableCredit ? 'var(--selection-red)' : 'rgba(255, 255, 255, 0.25)'}`,
            boxShadow: hasSelectedCredit ? '0 0 8px var(--selection-blue)' : hasSelectableCredit ? '0 0 8px var(--selection-red)' : 'none',
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
        },
        discardButton: {
            cursor: 'pointer',
            borderRadius: '6px',
            padding: '0.05em 0.6em',
            whiteSpace: 'nowrap',
            border: `1px solid ${hasSelectableDiscard ? 'var(--selection-green)' : 'rgba(255, 255, 255, 0.25)'}`,
            boxShadow: hasSelectableDiscard ? '0 0 8px var(--selection-green)' : 'none',
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
        },
    };

    return (
        <Box sx={styles.info} data-testid={`twin-suns-info-${playerId}`}>
            <Box sx={styles.content}>
                <Box sx={styles.row}>
                    <Typography sx={styles.name} title={name}>{name}</Typography>
                    {/* 2v2: a small marker, so the turn and the counters still fit beside the name */}
                    {isTeammate && (
                        <Box component="span" sx={{ ...styles.badge, ...styles.teamBadge, backgroundColor: sideColor }} title="Teammate" aria-label="Teammate" data-testid="twin-suns-teammate">
                            <Groups sx={styles.teamIcon} />
                        </Box>
                    )}
                    {spectatedTeam && (
                        <Box component="span" sx={{ ...styles.badge, ...styles.teamBadge, backgroundColor: sideColor }} title={`Team ${spectatedTeam}`} aria-label={`Team ${spectatedTeam}`} data-testid="twin-suns-team">
                            <Groups sx={styles.teamIcon} />
                            {spectatedTeam}
                        </Box>
                    )}
                    {isEliminated && <Box component="span" sx={{ ...styles.badge, backgroundColor: 'rgba(255, 255, 255, 0.8)' }}>Eliminated</Box>}
                    {isBaseDefeated && <Box component="span" sx={{ ...styles.badge, backgroundColor: 'rgba(255, 255, 255, 0.8)' }} data-testid="twin-suns-base-defeated">Base defeated</Box>}
                    {isTheirTurn && (
                        <Box component="span" sx={{ ...styles.badge, backgroundColor: sideColor }}>
                            {isConnectedPlayer ? 'Your turn' : 'Their turn'}
                        </Box>
                    )}
                    {heldCounters(player).map((counter) => (
                        <Box key={counter} component="span" sx={styles.chip} data-testid={`twin-suns-counter-${counter.toLowerCase()}`}>{counter}</Box>
                    ))}
                </Box>
                {!isConnectedPlayer && (
                    <Box sx={{ ...styles.row, ...styles.counts }}>
                        {counts.map(([label, value, cardBacks]) => (
                            <Box component="span" key={label} sx={styles.count}>
                                {cardBacks > 0 && (
                                    <Box component="span" sx={styles.cardBacks} data-testid={`twin-suns-cardbacks-${label.toLowerCase()}`} data-cardback={cardbackPath}>
                                        {Array.from({ length: cardBacks }, (_, index) => <Box key={index} component="span" sx={styles.cardBack} />)}
                                    </Box>
                                )}
                                {label}
                                <Box component="span" sx={styles.countValue} data-testid={`twin-suns-count-${label.toLowerCase()}`}>{value}</Box>
                            </Box>
                        ))}
                        {credits > 0 && (
                            <Box
                                component="button"
                                type="button"
                                sx={{ ...styles.creditsButton, font: 'inherit', color: 'inherit' }}
                                onClick={toggleCredits}
                                data-testid={`twin-suns-credits-${playerId}`}
                                data-selectable={hasSelectableCredit ? 'true' : undefined}
                            >
                                Credits
                                <Box component="span" sx={styles.countValue} data-testid="twin-suns-count-credits">{credits}</Box>
                            </Box>
                        )}
                        {isTeammate && (
                            <Box component="button" type="button" sx={{ ...styles.handButton, font: 'inherit', color: 'inherit' }} onClick={toggleHand}>
                                Hand
                                <Box component="span" sx={styles.countValue} data-testid="twin-suns-count-hand">{handCount}</Box>
                            </Box>
                        )}
                        <Box component="button" type="button" sx={{ ...styles.discardButton, font: 'inherit', color: 'inherit' }} onClick={toggleDiscard}>
                            Discard
                            <Box component="span" sx={styles.countValue} data-testid="twin-suns-count-discard">{discard.length}</Box>
                        </Box>
                    </Box>
                )}
            </Box>
        </Box>
    );
};

export default SeatInfo;
