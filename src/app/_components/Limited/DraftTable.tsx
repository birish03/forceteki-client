import React, { useEffect, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { byAspect, DraftStage, groupCards, IDraftState, ILimitedEvent, ILimitedOpponent, joinNames, LimitedPresence } from '@/app/_utils/limited';
import BoosterPack from './BoosterPack';
import LimitedCardTile from './LimitedCardTile';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';
import { dealtSx, passedSx } from './packAnimations';

interface IDraftTableProps {
    event: ILimitedEvent;
    isPicking: boolean;
    onPick: (cardId: string) => void;

    /** Has a bot pick for the person in a seat, or gives it back to them: seat 0 is the player's own */
    onLetBotPick: (seat: number, on: boolean) => void;
}

const describeRound = (draft: IDraftState) => (draft.stage === DraftStage.Leaders
    ? `Leaders: pick ${draft.picksThisRound + 1} of 3`
    : `Pack ${draft.round} of 3: pick ${draft.picksThisRound + 1}`);

/** What a person at the table is doing; a bot has always picked */
const describePerson = ({ isPicking, letsBotPick, presence }: ILimitedOpponent) => {
    if (letsBotPick) {
        return 'away: a bot picks for them';
    }
    return `${isPicking ? 'choosing' : 'has picked'}${presence === LimitedPresence.Here ? '' : ', but away'}`;
};

/** The pack in front of the player, what they have picked, and the leaders the others have */
const DraftTable: React.FC<IDraftTableProps> = ({ event, isPicking, onPick, onLetBotPick }) => {
    const [selected, setSelected] = useState<number | null>(null);
    const [openedRound, setOpenedRound] = useState<number | null>(null);
    const draft = event.draft;

    // a new pack: nothing is selected in it
    useEffect(() => setSelected(null), [draft?.pickNumber]);

    if (!draft) {
        return null;
    }
    const areLeaders = draft.stage === DraftStage.Leaders;
    const selectedCard = selected != null ? draft.pack[selected] : undefined;
    const isWaiting = draft.pack.length === 0;
    const awaited = event.opponents.filter((opponent) => opponent.isPicking);
    const isNewPack = draft.picksThisRound === 0;
    const isTornOpen = !isNewPack || isWaiting || openedRound === draft.round;
    const describePassing = () => (areLeaders
        ? 'You will have three leaders, and play one of them.'
        : `The rest go to ${event.opponents[draft.passesLeft ? 0 : event.opponents.length - 1]?.name ?? 'the next player'}.`);

    return (
        <>
            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <Box sx={{ ...rowSx, justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 5, padding: '0.4rem 0', backgroundColor: 'rgba(10, 14, 20, 0.92)' }}>
                    <Box>
                        <Typography component="h2" sx={headingSx}>{describeRound(draft)}</Typography>
                        <Typography sx={hintSx} role="status">
                            {event.letsBotPick
                                ? 'You were away, so a bot picks for you.'
                                : isWaiting ? `Waiting for ${joinNames(awaited.map(({ name }) => name)) || 'the others'} to pick.` : describePassing()}
                        </Typography>
                    </Box>
                    {event.letsBotPick ? (
                        <Button variant="contained" sx={mainButtonSx} disabled={isPicking} onClick={() => onLetBotPick(0, false)}>Pick for myself again</Button>
                    ) : (
                        <Button variant="contained" sx={mainButtonSx} disabled={!selectedCard || isPicking} onClick={() => selectedCard && onPick(selectedCard.id)}>
                            {selectedCard ? `Take ${selectedCard.title}` : isWaiting ? 'Picked' : 'Choose a card'}
                        </Button>
                    )}
                </Box>
                {!isTornOpen && (
                    <BoosterPack
                        key={draft.round}
                        set={event.set}
                        setName={event.setName}
                        label={areLeaders ? 'the leaders' : `pack ${draft.round} of 3`}
                        opensItself
                        onOpened={() => setOpenedRound(draft.round)}
                    />
                )}
                {isTornOpen && !isWaiting && (
                    <>
                        <Box
                            key={draft.pickNumber}
                            sx={{ ...cardGridSx(areLeaders ? '15rem' : '9.5rem'), ...(isNewPack ? {} : passedSx(draft.passesLeft)) }}
                            data-testid="draft-pack"
                        >
                            {draft.pack.map((card, index) => (
                                <Box key={index} sx={isNewPack ? dealtSx(index) : undefined}>
                                    <LimitedCardTile
                                        card={card}
                                        action="Choose"
                                        selected={selected === index}
                                        disabled={isPicking}
                                        onClick={() => setSelected(index)}
                                        onDoubleClick={() => !isPicking && onPick(card.id)}
                                    />
                                </Box>
                            ))}
                        </Box>
                        <Typography sx={hintSx}>Double-click a card to take it straight away.</Typography>
                    </>
                )}
                {isWaiting && awaited.filter(({ presence }) => presence !== LimitedPresence.Here).map(({ seat, name }) => (
                    <Box key={seat} sx={rowSx}>
                        <Typography sx={hintSx}>{name} seems to be away.</Typography>
                        <Button variant="outlined" disabled={isPicking} onClick={() => onLetBotPick(seat, true)}>Let a bot pick for {name}</Button>
                    </Box>
                ))}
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
                    {event.opponents.map((opponent) => (
                        <Box key={opponent.seat}>
                            <Typography sx={{ margin: 0, fontSize: '0.9rem', fontWeight: 600 }}>
                                {opponent.name}
                                {!opponent.isBot && (
                                    <Box component="span" sx={{ fontWeight: 400, color: opponent.isPicking ? '#ffd54a' : 'rgba(255, 255, 255, 0.7)' }}> {describePerson(opponent)}</Box>
                                )}
                            </Typography>
                            <Box sx={{ display: 'flex', gap: '0.25rem' }}>
                                {opponent.leaders.map((leader, index) => <LimitedCardTile key={index} card={leader} width="33%" />)}
                            </Box>
                        </Box>
                    ))}
                </Box>
            </Box>
        </>
    );
};

export default DraftTable;
