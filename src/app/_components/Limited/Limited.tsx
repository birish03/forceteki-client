'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useUser } from '@/app/_contexts/User.context';
import { BotDifficulty } from '@/app/_constants/constants';
import {
    EmptyDeck,
    getLimitedStateAsync,
    ILimitedDeckChoice,
    ILimitedEvent,
    ILimitedSet,
    LimitedApiError,
    LimitedKind,
    loadStoredDeck,
    pickLimitedCardAsync,
    playLimitedAsync,
    startLimitedAsync,
    storeDeck,
    suggestLimitedDeckAsync,
} from '@/app/_utils/limited';
import DraftTable from './DraftTable';
import LimitedDeckBuilder from './LimitedDeckBuilder';
import LimitedPlay from './LimitedPlay';
import LimitedStart from './LimitedStart';
import SealedOpening from './SealedOpening';
import { hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

/** Sealed and Draft: start an event, open or draft its packs, build a deck, and play it. The server keeps the event. */
const Limited: React.FC = () => {
    const { user, anonymousUserId, isLoading } = useUser();
    const isKnown = !isLoading && (user != null || anonymousUserId != null);
    const router = useRouter();
    const [sets, setSets] = useState<ILimitedSet[] | null>(null);
    const [event, setEvent] = useState<ILimitedEvent | null>(null);
    const [deck, setDeck] = useState<ILimitedDeckChoice>(EmptyDeck);
    const [hasOpened, setHasOpened] = useState(false);
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isLeaving, setIsLeaving] = useState(false);

    /** Shows an event, with the deck this browser has for it */
    const showEvent = useCallback((shown: ILimitedEvent | null) => {
        const stored = shown ? loadStoredDeck(shown.id) : { deck: EmptyDeck, opened: false };
        setEvent(shown);
        setDeck(stored.deck);
        setHasOpened(stored.opened);
        setIsLeaving(false);
    }, []);

    /** Does one thing at a time with the server, and shows what goes wrong */
    const run = useCallback(async (work: () => Promise<void>) => {
        setIsBusy(true);
        setError(null);
        try {
            await work();
        } catch (caught) {
            if (caught instanceof LimitedApiError && caught.status === 404) {
                showEvent(null);
            }
            setError(caught instanceof LimitedApiError && caught.message === 'User is already in a lobby'
                ? 'You are still in another lobby. Leave it first, or wait 20 seconds if you just closed it.'
                : caught instanceof Error ? caught.message : 'Something went wrong.');
        } finally {
            setIsBusy(false);
        }
    }, [showEvent]);

    // the server finds the event by who asks, so wait until that is settled
    useEffect(() => {
        if (!isKnown) {
            return;
        }
        run(async () => {
            const state = await getLimitedStateAsync(user);
            setSets(state.sets);
            showEvent(state.event);
        });
    }, [isKnown, user, run, showEvent]);

    const changeDeck = (changed: ILimitedDeckChoice, opened = hasOpened) => {
        setDeck(changed);
        setHasOpened(opened);
        if (event) {
            storeDeck(event.id, changed, opened);
        }
    };

    const start = (kind: LimitedKind, set: string) => run(async () => showEvent(await startLimitedAsync(user, kind, set)));
    const pick = (cardId: string) => run(async () => {
        if (event?.draft) {
            setEvent(await pickLimitedCardAsync(user, event.id, event.draft.pickNumber, cardId));
        }
    });
    const suggest = () => run(async () => {
        if (event) {
            changeDeck(await suggestLimitedDeckAsync(user, event.id));
        }
    });
    const play = (opponent?: { seat: number; difficulty: BotDifficulty }) => run(async () => {
        if (event) {
            await playLimitedAsync(user, event.id, deck, opponent);
            router.push('/lobby');
        }
    });

    const isOpening = event?.kind === LimitedKind.Sealed && !hasOpened;

    return (
        <Box
            sx={{ height: '100dvh', overflowY: 'auto', boxSizing: 'border-box', padding: { xs: '1rem 0.6rem', md: '1.5rem 2rem' } }}
            data-testid="limited-page"
        >
            <Box sx={{ maxWidth: '90rem', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                    <Typography component="h1" sx={{ fontSize: '1.8rem', color: 'white', textShadow: '0 2px 8px rgba(0, 0, 0, 0.7)' }}>
                        {event ? `${event.setName} ${event.kind === LimitedKind.Sealed ? 'Sealed' : 'Draft'}` : 'Sealed and Draft'}
                    </Typography>
                    <Box sx={rowSx}>
                        {event && <Button variant="outlined" onClick={() => setIsLeaving(true)}>New event</Button>}
                        <Button variant="outlined" onClick={() => router.push('/')}>Home</Button>
                    </Box>
                </Box>

                {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}

                {isLeaving && (
                    <Box sx={{ ...panelSx, ...rowSx, justifyContent: 'space-between' }} role="alertdialog" aria-label="Start a new event">
                        <Typography sx={hintSx}>Starting a new event throws away these cards and your deck.</Typography>
                        <Box sx={rowSx}>
                            <Button variant="outlined" onClick={() => setIsLeaving(false)}>Keep playing this one</Button>
                            <Button variant="contained" sx={mainButtonSx} onClick={() => showEvent(null)}>Choose a new event</Button>
                        </Box>
                    </Box>
                )}

                {!event && sets && <LimitedStart sets={sets} isBusy={isBusy} onStart={start} />}
                {event && !event.canBuild && <DraftTable event={event} isPicking={isBusy} onPick={pick} />}
                {event?.canBuild && isOpening && <SealedOpening event={event} onDone={() => changeDeck(deck, true)} />}
                {event?.canBuild && !isOpening && (
                    <>
                        <LimitedDeckBuilder event={event} deck={deck} isBusy={isBusy} onChange={changeDeck} onSuggest={suggest} />
                        <LimitedPlay event={event} deck={deck} isBusy={isBusy} onPlay={play} />
                    </>
                )}
            </Box>
        </Box>
    );
};

export default Limited;
