'use client';
import React, { useEffect, useState } from 'react';
import { Box, Button, IconButton, Slider, Typography } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import { useCardImageLocale } from '@/app/_contexts/CardImageLocale.context';
import { s3CardImageURL } from '@/app/_utils/s3Utils';
import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { botDifficultyLabels } from '@/app/_components/Lobby/_subcomponents/LobbyBotSeats/LobbyBotSeats';
import { IBotWatchChange, IBotWatchRange, IBotWatchSeat, IBotWatchState } from './BotWatchPanel.types';

/** The lobby message that changes how the bots of a watched game play */
export const botWatchMessage = (change: IBotWatchChange): [string, IBotWatchChange] => ['setBotWatch', change];

/** The lobby message that has one bot make the move that is due, while the bots are paused */
export const stepBotsMessage = (): [string] => ['stepBots'];

/** What the bots are doing, for the panel's status line */
export const botWatchStatus = (botWatch: IBotWatchState, winners: string[] = []): string => {
    if (winners.length > 0) {
        return 'The game is over';
    }
    const thinking = botWatch.seats.find((seat) => seat.seatId === botWatch.thinkingSeat);
    if (thinking) {
        return `${seatLabel(thinking)} is thinking…`;
    }
    return botWatch.paused ? 'Paused' : 'Playing';
};

/** A seat as the panel names it: by seat, as the board and the game log do, with the bot's difficulty */
export const seatLabel = (seat: IBotWatchSeat): string => {
    const number = seat.seatId.replace(/^player-/, '');
    return `Player ${number} (${botDifficultyLabels[seat.strategy] ?? seat.strategy})`;
};

interface ISettingSliderProps {
    label: string;
    value: number;
    range: IBotWatchRange;
    step: number;
    unit: string;

    /** The server's numbers are in milliseconds or tries; the slider shows them divided by this */
    scale: number;
    onCommit: (value: number) => void;
}

/** A slider for one of the bots' settings: it sends the new value once it is let go */
const SettingSlider: React.FC<ISettingSliderProps> = ({ label, value, range, step, unit, scale, onCommit }) => {
    const [shown, setShown] = useState(value / scale);
    useEffect(() => setShown(value / scale), [value, scale]);

    return (
        <Box>
            <Typography variant="body2">{label}: {shown}{unit}</Typography>
            <Slider
                size="small"
                aria-label={label}
                min={range.min / scale}
                max={range.max / scale}
                step={step}
                value={shown}
                onChange={(_event, newValue) => setShown(newValue as number)}
                onChangeCommitted={(_event, newValue) => onCommit(Math.round((newValue as number) * scale))}
            />
        </Box>
    );
};

/** The slider ranges: the server's own limits, cut down to what is worth trying from the board */
const sliderRange = (limits: IBotWatchRange, max: number): IBotWatchRange => ({ min: limits.min, max: Math.min(limits.max, max) });

/**
 * For the person watching a development game of bots (the Test tab's "Watch Bots"): controls to pause the bots, step
 * through their moves, and change how long they wait between moves, how long Hard thinks and how far it looks ahead;
 * and every seat's hand and resources, which the server shows this one spectator.
 */
const BotWatchPanel: React.FC = () => {
    const { gameState, sendLobbyMessage } = useGame();
    const locale = useCardImageLocale();
    const [open, setOpen] = useState(true);
    const botWatch: IBotWatchState | undefined = gameState?.botWatch;
    if (!botWatch) {
        return null;
    }

    const send = (change: IBotWatchChange) => sendLobbyMessage(botWatchMessage(change));
    const cardsOf = (seatId: string, pile: string): ICardData[] => gameState?.players?.[seatId]?.cardPiles?.[pile] ?? [];

    // ----------------Styles----------------//
    const styles = {
        panel: {
            position: 'fixed',
            top: '8px',
            left: '8px',
            width: open ? '300px' : 'auto',
            maxHeight: 'calc(100dvh - 16px)',
            overflowY: 'auto',
            zIndex: 30,
            p: 1.5,
            backgroundColor: 'rgba(10, 14, 24, 0.92)',
            border: '1px solid #3a4a66',
            borderRadius: '8px',
            color: '#fff',
        },
        header: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
        },
        buttons: {
            display: 'flex',
            gap: '8px',
            my: 1,
        },
        seat: {
            mt: 1.5,
            pt: 1,
            borderTop: '1px solid #3a4a66',
        },
        cards: {
            display: 'flex',
            flexWrap: 'wrap',
            gap: '4px',
            my: 0.5,
        },
        card: {
            width: '42px',
            borderRadius: '3px',
        },
        exhausted: {
            width: '42px',
            borderRadius: '3px',
            opacity: 0.45,
        },
    };

    return (
        <Box sx={styles.panel} data-testid="bot-watch-panel">
            <Box sx={styles.header}>
                <Typography variant="h3">{open ? 'Watching bots' : 'Bots'}</Typography>
                <IconButton size="small" aria-label={open ? 'Hide the bot controls' : 'Show the bot controls'} onClick={() => setOpen(!open)} sx={{ color: '#fff' }}>
                    {open ? '–' : '+'}
                </IconButton>
            </Box>
            {open && (
                <>
                    <Typography variant="body2" aria-live="polite">{botWatchStatus(botWatch, gameState?.winners)}</Typography>
                    <Box sx={styles.buttons}>
                        <Button variant="contained" size="small" onClick={() => send({ paused: !botWatch.paused })}>
                            {botWatch.paused ? 'Resume' : 'Pause'}
                        </Button>
                        <Button variant="outlined" size="small" disabled={!botWatch.paused} onClick={() => sendLobbyMessage(stepBotsMessage())}>
                            Step
                        </Button>
                    </Box>
                    <SettingSlider
                        label="Wait before each move"
                        value={botWatch.moveDelayMs}
                        range={sliderRange(botWatch.limits.moveDelayMs, 5000)}
                        step={0.1}
                        unit=" s"
                        scale={1000}
                        onCommit={(moveDelayMs) => send({ moveDelayMs })}
                    />
                    {botWatch.thinkingBudget && (
                        <>
                            <SettingSlider
                                label="Hard's thinking time"
                                value={botWatch.thinkingBudget.maxThinkMs}
                                range={sliderRange(botWatch.limits.maxThinkMs, 30000)}
                                step={0.1}
                                unit=" s"
                                scale={1000}
                                onCommit={(maxThinkMs) => send({ maxThinkMs })}
                            />
                            <SettingSlider
                                label="Hard's most tries"
                                value={botWatch.thinkingBudget.maxTries}
                                range={sliderRange(botWatch.limits.maxTries, 400)}
                                step={1}
                                unit=""
                                scale={1}
                                onCommit={(maxTries) => send({ maxTries })}
                            />
                            <Typography variant="caption">Hard stops at whichever comes first.</Typography>
                            <SettingSlider
                                label="Hard's look-ahead"
                                value={botWatch.thinkingBudget.lookAhead}
                                range={sliderRange(botWatch.limits.lookAhead, 5)}
                                step={1}
                                unit=""
                                scale={1}
                                onCommit={(lookAhead) => send({ lookAhead })}
                            />
                            <Typography variant="caption">
                                How many of its best moves Hard plays on through everyone else&apos;s next move before it
                                chooses (0: none). They come out of its tries.
                            </Typography>
                        </>
                    )}
                    {botWatch.seats.map((seat) => {
                        const hand = cardsOf(seat.seatId, 'hand');
                        const resources = cardsOf(seat.seatId, 'resources');
                        const ready = resources.filter((card) => !card.exhausted).length;
                        return (
                            <Box key={seat.seatId} sx={styles.seat}>
                                <Typography variant="body1">{seatLabel(seat)} · {seat.name}</Typography>
                                <Typography variant="caption">Hand ({hand.length})</Typography>
                                <Box sx={styles.cards}>
                                    {hand.map((card, index) => (
                                        <Box component="img" key={card.uuid ?? index} sx={styles.card} src={s3CardImageURL(card, locale)} alt={card.name ?? 'a card'} title={card.name} />
                                    ))}
                                </Box>
                                <Typography variant="caption">Resources ({ready} of {resources.length} ready)</Typography>
                                <Box sx={styles.cards}>
                                    {resources.map((card, index) => (
                                        <Box
                                            component="img"
                                            key={card.uuid ?? index}
                                            sx={card.exhausted ? styles.exhausted : styles.card}
                                            src={s3CardImageURL(card, locale)}
                                            alt={card.name ?? 'a card'}
                                            title={`${card.name ?? 'a card'}${card.exhausted ? ' (exhausted)' : ''}`}
                                        />
                                    ))}
                                </Box>
                            </Box>
                        );
                    })}
                </>
            )}
        </Box>
    );
};

export default BotWatchPanel;
