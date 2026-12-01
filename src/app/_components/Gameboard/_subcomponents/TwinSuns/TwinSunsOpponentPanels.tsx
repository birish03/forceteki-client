import React from 'react';
import { Box, Typography } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import LeaderBaseCard from '@/app/_components/_sharedcomponents/Cards/LeaderBaseCard';
import { ICardData, LeaderBaseCardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { ITwinSunsOpponentPanelsProps } from '@/app/_components/Gameboard/GameboardTypes';

interface IOpponentPanelProps {
    opponentId: string;
    isFocused: boolean;
    onFocus: (opponentId: string) => void;
}

/** The counters an opponent holds, as their panel lists them. */
const heldCounters = (opponent: { hasInitiative?: boolean; hasClaimedPlan?: boolean; hasClaimedBlast?: boolean }): string[] => [
    opponent.hasInitiative ? 'Initiative' : null,
    opponent.hasClaimedPlan ? 'Plan' : null,
    opponent.hasClaimedBlast ? 'Blast' : null,
].filter((counter): counter is string => !!counter);

/** Whether any of the opponent's cards on the board can be selected by the player right now. */
const hasSelectableCards = (opponent: { cardPiles: Record<string, ICardData[]>; leaders?: ICardData[]; base?: ICardData }): boolean =>
    [
        ...(opponent.cardPiles.groundArena ?? []),
        ...(opponent.cardPiles.spaceArena ?? []),
        ...(opponent.leaders ?? []),
        ...(opponent.base ? [opponent.base] : []),
    ].some((card) => !!card.selectable);

/**
 * One opponent in a Twin Suns game, summarised: their base (which can be clicked like the board's, e.g. to attack it),
 * leaders, the counters they hold, and how many cards they have in hand, deck, resources and each arena. Clicking the
 * panel shows that opponent's arenas on the board.
 */
const OpponentPanel: React.FC<IOpponentPanelProps> = ({ opponentId, isFocused, onFocus }) => {
    const { gameState } = useGame();
    const opponent = gameState.players[opponentId];
    if (!opponent) {
        return null;
    }

    const isEliminated = !!opponent.isEliminated;
    const isTheirTurn = opponent.isActionPhaseActivePlayer === true;
    const counters = heldCounters(opponent);
    const hasTargets = !isFocused && !isEliminated && hasSelectableCards(opponent);
    const piles = opponent.cardPiles;
    const groundUnits = (piles.groundArena ?? []).filter((card: ICardData) => !card.parentCardId).length;
    const spaceUnits = (piles.spaceArena ?? []).filter((card: ICardData) => !card.parentCardId).length;
    const resources = piles.resources?.length ?? 0;
    const name = opponent.user?.username ?? opponent.name;

    const stats: [string, string | number][] = [
        ['Hand', piles.hand?.length ?? 0],
        ['Deck', opponent.numCardsInDeck ?? 0],
        ['Resources', `${opponent.availableResources ?? 0}/${resources}`],
        ['Ground', groundUnits],
        ['Space', spaceUnits],
    ];

    const borderColor = hasTargets ? 'var(--selection-yellow, #ffd400)'
        : isTheirTurn ? 'var(--initiative-red)'
            : isFocused ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.2)';

    // ----------------Styles----------------//
    const styles = {
        panel: {
            position: 'relative',
            flex: '1 1 0',
            minWidth: 0,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.3rem',
            padding: '0.35rem 0.6rem 0.45rem',
            boxSizing: 'border-box',
            borderRadius: '10px',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor,
            backgroundColor: isFocused ? 'rgba(30, 40, 70, 0.75)' : 'rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            boxShadow: isTheirTurn ? '0 0 18px var(--initiative-red)' : hasTargets ? '0 0 14px rgba(255, 212, 0, 0.7)' : 'none',
            cursor: isFocused ? 'default' : 'pointer',
            transition: 'border-color .3s, box-shadow .3s, background-color .3s',
            filter: isEliminated ? 'grayscale(1) brightness(0.6)' : 'none',
            '&:hover': isFocused ? {} : { backgroundColor: 'rgba(30, 40, 70, 0.6)' },
        },
        header: {
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            minWidth: 0,
            flex: '0 0 auto',
        },
        content: {
            flex: '1 1 0',
            minHeight: 0,
            display: 'flex',
            gap: '0.6rem',
            alignItems: 'center',
        },
        baseColumn: {
            flex: '0 1 30%',
            minWidth: 0,
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
        },
        // the base keeps its card's proportions and fits the height left under the header
        baseCard: {
            height: '100%',
            maxWidth: '100%',
            aspectRatio: '1.39',
            display: 'flex',
            alignItems: 'center',
        },
        leaders: {
            height: '72%',
            flex: '0 0 auto',
            display: 'flex',
            gap: '4px',
        },
        // a leader cut down to its art (see BoardLeaders), as tall as the row allows
        leader: {
            height: '100%',
            aspectRatio: '0.695',
        },
        stats: {
            flex: '1 0 auto',
            minWidth: 'max-content',
            display: 'grid',
            gridTemplateColumns: 'auto auto',
            alignContent: 'center',
            columnGap: '0.5rem',
            fontSize: 'clamp(0.55rem, 1.25vh, 0.8rem)',
            color: 'rgba(255, 255, 255, 0.85)',
            lineHeight: 1.35,
        },
        statValue: {
            fontWeight: 700,
            color: 'white',
            textAlign: 'right',
        },
        name: {
            color: 'white',
            fontWeight: 700,
            fontSize: 'clamp(0.7rem, 1.6vh, 1rem)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            minWidth: 0,
        },
        status: {
            flexShrink: 0,
            fontSize: 'clamp(0.55rem, 1.2vh, 0.75rem)',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            borderRadius: '6px',
            padding: '0 6px',
            color: 'black',
        },
        chips: {
            marginLeft: 'auto',
            display: 'flex',
            gap: '3px',
            flexShrink: 0,
        },
        chip: {
            fontSize: 'clamp(0.55rem, 1.2vh, 0.75rem)',
            fontWeight: 600,
            borderRadius: '10px',
            padding: '0 7px',
            border: '1px solid var(--initiative-red)',
            color: 'var(--initiative-red)',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
        },
    };

    const handleFocus = () => {
        if (!isFocused) {
            onFocus(opponentId);
        }
    };

    return (
        <Box
            sx={styles.panel}
            onClick={handleFocus}
            role="group"
            aria-label={`Opponent ${name}`}
            aria-current={isFocused ? 'true' : undefined}
            data-testid={`twin-suns-opponent-${opponentId}`}
        >
            <Box sx={styles.header}>
                <Typography sx={styles.name} title={name}>{name}</Typography>
                {isEliminated && <Box component="span" sx={{ ...styles.status, backgroundColor: 'rgba(255,255,255,0.8)' }}>Eliminated</Box>}
                {!isEliminated && isTheirTurn && <Box component="span" sx={{ ...styles.status, backgroundColor: 'var(--initiative-red)' }}>Their turn</Box>}
                {hasTargets && <Box component="span" sx={{ ...styles.status, backgroundColor: '#ffd400' }}>Targets</Box>}
                <Box sx={styles.chips}>
                    {counters.map((counter) => (
                        <Box key={counter} component="span" sx={styles.chip} data-testid={`twin-suns-counter-${counter.toLowerCase()}`}>{counter}</Box>
                    ))}
                </Box>
            </Box>
            <Box sx={styles.content}>
                {/* a selectable base is clicked like the board's (e.g. to attack it), so the click does not change the board's view */}
                <Box sx={styles.baseColumn} onClick={(event) => opponent.base?.selectable && event.stopPropagation()}>
                    <Box sx={styles.baseCard}>
                        <Box sx={{ width: '100%' }}>
                            <LeaderBaseCard
                                cardStyle={LeaderBaseCardStyle.Base}
                                card={opponent.base}
                                upgrades={opponent.base?.upgrades || []}
                            />
                        </Box>
                    </Box>
                </Box>
                <Box sx={styles.leaders}>
                    {(opponent.leaders ?? []).map((leader: ICardData) => (
                        <Box key={leader.uuid} sx={styles.leader}>
                            <LeaderBaseCard card={leader} cardStyle={LeaderBaseCardStyle.Leader} isLeader={true} artOnly={true} />
                        </Box>
                    ))}
                </Box>
                <Box sx={styles.stats}>
                    {stats.map(([label, value]) => (
                        <React.Fragment key={label}>
                            <span>{label}</span>
                            <Box component="span" sx={styles.statValue} data-testid={`twin-suns-stat-${label.toLowerCase()}`}>{value}</Box>
                        </React.Fragment>
                    ))}
                </Box>
            </Box>
        </Box>
    );
};

/**
 * Twin Suns: every opponent in a row across the top of the board, in turn order from left to right (the player after the
 * connected player first). The one whose arenas the board shows is outlined; clicking another shows theirs instead. An
 * opponent taking their turn glows red, and one with cards the player can select now glows yellow.
 */
const TwinSunsOpponentPanels: React.FC<ITwinSunsOpponentPanelsProps> = ({ opponentIds, focusedOpponentId, onFocus }) => {
    const styles = {
        row: {
            height: '100%',
            display: 'flex',
            gap: '0.75rem',
            padding: '0.6rem 1rem 0.4rem',
            boxSizing: 'border-box',
            position: 'relative',
            zIndex: 2,
        },
    };

    return (
        <Box sx={styles.row} data-testid="twin-suns-opponent-panels">
            {opponentIds.map((opponentId) => (
                <OpponentPanel
                    key={opponentId}
                    opponentId={opponentId}
                    isFocused={opponentId === focusedOpponentId}
                    onFocus={onFocus}
                />
            ))}
        </Box>
    );
};

export default TwinSunsOpponentPanels;
