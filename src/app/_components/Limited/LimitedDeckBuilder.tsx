import React, { useMemo, useState } from 'react';
import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import {
    aspectPenalty,
    byAspect,
    byCost,
    cardsOf,
    EmptyDeck,
    groupCards,
    ILimitedDeckChoice,
    ILimitedEvent,
    leftInPool,
    LimitedCardType,
    LimitedDeckSize,
    toDecklistJson,
} from '@/app/_utils/limited';
import LimitedCardTile from './LimitedCardTile';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx, toggleSx } from './limitedStyles';

interface ILimitedDeckBuilderProps {
    event: ILimitedEvent;
    deck: ILimitedDeckChoice;
    isBusy: boolean;
    onChange: (deck: ILimitedDeckChoice) => void;
    onSuggest: () => void;
}

enum PoolFilter {
    All = 'all',
    InAspect = 'in-aspect',
}

/** Builds a deck from the pool: a click moves a card into the deck, and another takes it out */
const LimitedDeckBuilder: React.FC<ILimitedDeckBuilderProps> = ({ event, deck, isBusy, onChange, onSuggest }) => {
    const [filter, setFilter] = useState(PoolFilter.All);
    const [copied, setCopied] = useState<string | null>(null);
    const { pool } = event;

    const leaders = useMemo(() => groupCards(pool.leaders, byAspect), [pool]);
    const bases = useMemo(() => groupCards(pool.bases, byAspect), [pool]);
    const cards = useMemo(() => cardsOf(pool, deck), [pool, deck]);
    const left = useMemo(() => leftInPool(pool, deck), [pool, deck]);

    const leader = pool.leaders.find(({ id }) => id === deck.leader);
    const base = pool.bases.find(({ id }) => id === deck.base);
    const deckAspects = [...(leader?.aspects ?? []), ...(base?.aspects ?? [])];
    // until there is a leader, nothing is known to cost more
    const penaltyOf = (card: Parameters<typeof aspectPenalty>[0]) => (leader ? aspectPenalty(card, deckAspects) : 0);
    const shownPool = groupCards(filter === PoolFilter.InAspect ? left.filter((card) => penaltyOf(card) === 0) : left, byAspect);

    const units = cards.filter(({ type }) => type === LimitedCardType.Unit).length;
    const curve = [1, 2, 3, 4, 5, 6].map((cost) => cards.filter((card) => Math.min(Math.max(card.cost, 1), 6) === cost).length);
    const tallest = Math.max(1, ...curve);

    const add = (id: string) => onChange({ ...deck, cards: [...deck.cards, id] });
    const remove = (id: string) => {
        const index = deck.cards.lastIndexOf(id);
        onChange({ ...deck, cards: deck.cards.filter((_, other) => other !== index) });
    };
    const copyDeck = async () => {
        try {
            await navigator.clipboard.writeText(toDecklistJson(event, deck));
            setCopied('Copied');
        } catch {
            setCopied('Could not copy');
        }
        setTimeout(() => setCopied(null), 2000);
    };

    return (
        <>
            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                    <Box>
                        <Typography component="h2" sx={headingSx}>Leader and base</Typography>
                        <Typography sx={hintSx}>A card costs 2 more for each aspect your leader and base do not have.</Typography>
                    </Box>
                    <Box sx={rowSx}>
                        <Button variant="contained" sx={mainButtonSx} disabled={isBusy} onClick={onSuggest}>Suggest a deck</Button>
                        <Button variant="outlined" onClick={() => onChange(EmptyDeck)}>Start over</Button>
                        <Button variant="outlined" disabled={!leader || !base} onClick={copyDeck}>{copied ?? 'Copy deck'}</Button>
                    </Box>
                </Box>
                <Box sx={cardGridSx('9.5rem')} data-testid="limited-leaders">
                    {leaders.map(({ card, count }) => (
                        <LimitedCardTile key={card.id} card={card} count={count} action="Lead with" selected={card.id === deck.leader} onClick={() => onChange({ ...deck, leader: card.id })} />
                    ))}
                </Box>
                <Box sx={cardGridSx('6.5rem')} data-testid="limited-bases">
                    {bases.map(({ card }) => (
                        <LimitedCardTile key={card.id} card={card} action="Use base" selected={card.id === deck.base} onClick={() => onChange({ ...deck, base: card.id })} />
                    ))}
                </Box>
            </Box>

            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <Box sx={{ ...rowSx, justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <Box>
                        <Typography component="h2" sx={headingSx} data-testid="limited-deck-count">Your deck: {cards.length} of {LimitedDeckSize}</Typography>
                        <Typography sx={hintSx}>{units} units, {cards.length - units} events and upgrades. Click a card to take it out.</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: '0.35rem' }} role="img" aria-label={`Cards by cost: ${curve.map((count, index) => `${index + 1}${index === 5 ? ' or more' : ''}: ${count}`).join(', ')}`}>
                        {curve.map((count, index) => (
                            <Box key={index} sx={{ width: '1.7rem', textAlign: 'center', fontSize: '0.75rem' }}>
                                <Box>{count}</Box>
                                <Box sx={{ height: `${(count / tallest) * 2.5}rem`, backgroundColor: 'rgba(120, 170, 255, 0.8)', borderRadius: '3px 3px 0 0' }} />
                                <Box sx={{ borderTop: '1px solid rgba(255, 255, 255, 0.4)' }}>{index === 5 ? '6+' : index + 1}</Box>
                            </Box>
                        ))}
                    </Box>
                </Box>
                <Box sx={cardGridSx('7rem')} data-testid="limited-deck">
                    {groupCards(cards, byCost).map(({ card, count }) => (
                        <LimitedCardTile key={card.id} card={card} count={count} penalty={penaltyOf(card)} action="Take out" onClick={() => remove(card.id)} />
                    ))}
                </Box>
            </Box>

            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                    <Box>
                        <Typography component="h2" sx={headingSx}>Your pool: {left.length} left</Typography>
                        <Typography sx={hintSx}>Click a card to add it.</Typography>
                    </Box>
                    <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, value: PoolFilter | null) => value && setFilter(value)} aria-label="Cards to show">
                        <ToggleButton value={PoolFilter.All} sx={toggleSx}>All</ToggleButton>
                        <ToggleButton value={PoolFilter.InAspect} disabled={!leader} sx={toggleSx}>In my aspects</ToggleButton>
                    </ToggleButtonGroup>
                </Box>
                <Box sx={cardGridSx('7rem')} data-testid="limited-pool">
                    {shownPool.map(({ card, count }) => (
                        <LimitedCardTile key={card.id} card={card} count={count} penalty={penaltyOf(card)} action="Add" onClick={() => add(card.id)} />
                    ))}
                </Box>
            </Box>
        </>
    );
};

export default LimitedDeckBuilder;
