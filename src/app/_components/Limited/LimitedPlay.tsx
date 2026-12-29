import React, { useState } from 'react';
import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { BotDifficulty } from '@/app/_constants/constants';
import { deckProblem, ILimitedDeckChoice, ILimitedEvent, LimitedKind } from '@/app/_utils/limited';
import LimitedCardTile from './LimitedCardTile';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx, toggleSx } from './limitedStyles';

interface ILimitedPlayProps {
    event: ILimitedEvent;
    deck: ILimitedDeckChoice;
    isBusy: boolean;

    /** Without an opponent, the lobby waits for a friend */
    onPlay: (opponent?: { seat: number; difficulty: BotDifficulty }) => void;
}

/** Whom to play with the deck: any of the seven bots, each with a deck of its own, or a friend */
const LimitedPlay: React.FC<ILimitedPlayProps> = ({ event, deck, isBusy, onPlay }) => {
    const [difficulty, setDifficulty] = useState(BotDifficulty.Hard);
    const problem = deckProblem(deck);
    const isDisabled = isBusy || problem != null;

    return (
        <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                <Box>
                    <Typography component="h2" sx={headingSx}>Play</Typography>
                    <Typography sx={hintSx} data-testid="limited-problem">
                        {problem ?? (event.kind === LimitedKind.Draft
                            ? 'Each bot plays the deck it drafted at your table.'
                            : 'Each bot plays a deck from six packs of its own.')}
                    </Typography>
                </Box>
                <ToggleButtonGroup exclusive size="small" value={difficulty} onChange={(_, value: BotDifficulty | null) => value && setDifficulty(value)} aria-label="Bot difficulty">
                    <ToggleButton value={BotDifficulty.Easy} sx={toggleSx}>Easy</ToggleButton>
                    <ToggleButton value={BotDifficulty.Normal} sx={toggleSx}>Normal</ToggleButton>
                    <ToggleButton value={BotDifficulty.Hard} sx={toggleSx}>Hard</ToggleButton>
                </ToggleButtonGroup>
            </Box>
            <Box sx={cardGridSx('13rem')}>
                {event.opponents.map(({ seat, name, leaders, played }) => (
                    <Box key={seat} sx={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        {leaders.length > 0 && (
                            <Box sx={{ display: 'flex', gap: '0.25rem' }}>
                                {leaders.map((leader, index) => <LimitedCardTile key={index} card={leader} width="33%" />)}
                            </Box>
                        )}
                        <Button variant={played ? 'outlined' : 'contained'} sx={played ? undefined : mainButtonSx} disabled={isDisabled} onClick={() => onPlay({ seat, difficulty })}>
                            {played ? 'Play again: ' : 'Play '}{name}
                        </Button>
                    </Box>
                ))}
            </Box>
            <Box sx={rowSx}>
                <Button variant="outlined" disabled={isDisabled} onClick={() => onPlay()}>Play a friend</Button>
                <Typography sx={{ ...hintSx, flex: '1 1 18rem' }}>
                    Opens a lobby: send them its invite link. They open their own packs here, use Copy deck, and paste it in the lobby.
                </Typography>
            </Box>
        </Box>
    );
};

export default LimitedPlay;
