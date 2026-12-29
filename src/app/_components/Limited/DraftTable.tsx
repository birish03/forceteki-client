import React, { useEffect, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { byAspect, DraftStage, groupCards, IDraftState, ILimitedEvent } from '@/app/_utils/limited';
import LimitedCardTile from './LimitedCardTile';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface IDraftTableProps {
    event: ILimitedEvent;
    isPicking: boolean;
    onPick: (cardId: string) => void;
}

const describeRound = (draft: IDraftState) => (draft.stage === DraftStage.Leaders
    ? `Leaders: pick ${draft.picksThisRound + 1} of 3`
    : `Pack ${draft.round} of 3: pick ${draft.picksThisRound + 1}`);

/** The pack in front of the player, what they have picked, and the leaders the others have */
const DraftTable: React.FC<IDraftTableProps> = ({ event, isPicking, onPick }) => {
    const [selected, setSelected] = useState<number | null>(null);
    const draft = event.draft;

    // a new pack: nothing is selected in it
    useEffect(() => setSelected(null), [draft?.pickNumber]);

    if (!draft) {
        return null;
    }
    const areLeaders = draft.stage === DraftStage.Leaders;
    const selectedCard = selected != null ? draft.pack[selected] : undefined;

    return (
        <>
            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <Box sx={{ ...rowSx, justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 5, padding: '0.4rem 0', backgroundColor: 'rgba(10, 14, 20, 0.92)' }}>
                    <Box>
                        <Typography component="h2" sx={headingSx}>{describeRound(draft)}</Typography>
                        <Typography sx={hintSx}>
                            {areLeaders
                                ? 'You will have three leaders, and play one of them.'
                                : `The rest go to ${event.opponents[draft.passesLeft ? 0 : event.opponents.length - 1]?.name ?? 'the next player'}.`}
                        </Typography>
                    </Box>
                    <Button variant="contained" sx={mainButtonSx} disabled={!selectedCard || isPicking} onClick={() => selectedCard && onPick(selectedCard.id)}>
                        {selectedCard ? `Take ${selectedCard.title}` : 'Choose a card'}
                    </Button>
                </Box>
                <Box sx={cardGridSx(areLeaders ? '15rem' : '9.5rem')} data-testid="draft-pack">
                    {draft.pack.map((card, index) => (
                        <LimitedCardTile
                            key={`${draft.pickNumber}-${index}`}
                            card={card}
                            action="Choose"
                            selected={selected === index}
                            disabled={isPicking}
                            onClick={() => setSelected(index)}
                            onDoubleClick={() => !isPicking && onPick(card.id)}
                        />
                    ))}
                </Box>
                <Typography sx={hintSx}>Double-click a card to take it straight away.</Typography>
            </Box>

            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <Typography component="h2" sx={headingSx}>Your picks ({event.pool.cards.length})</Typography>
                {event.pool.leaders.length > 0 && (
                    <Box sx={rowSx}>
                        {event.pool.leaders.map((leader, index) => <LimitedCardTile key={index} card={leader} width="9rem" />)}
                    </Box>
                )}
                <Box sx={cardGridSx('6rem')}>
                    {groupCards(event.pool.cards, byAspect).map(({ card, count }) => <LimitedCardTile key={card.id} card={card} count={count} />)}
                </Box>
            </Box>

            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <Typography component="h2" sx={headingSx}>At the table</Typography>
                <Typography sx={hintSx}>Leaders are drafted in the open. You pass to the first of these, and the last passes to you; pack 2 goes the other way.</Typography>
                <Box sx={cardGridSx('13rem')}>
                    {event.opponents.map(({ seat, name, leaders }) => (
                        <Box key={seat}>
                            <Typography sx={{ fontSize: '0.9rem', fontWeight: 600 }}>{name}</Typography>
                            <Box sx={{ display: 'flex', gap: '0.25rem' }}>
                                {leaders.map((leader, index) => <LimitedCardTile key={index} card={leader} width="33%" />)}
                            </Box>
                        </Box>
                    ))}
                </Box>
            </Box>
        </>
    );
};

export default DraftTable;
