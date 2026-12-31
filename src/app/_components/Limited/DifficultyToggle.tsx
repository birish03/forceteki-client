import React from 'react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { BotDifficulty } from '@/app/_constants/constants';
import { toggleSx } from './limitedStyles';

interface IDifficultyToggleProps {
    value: BotDifficulty;
    onChange: (difficulty: BotDifficulty) => void;
}

/** How well the bot the player is about to play plays */
const DifficultyToggle: React.FC<IDifficultyToggleProps> = ({ value, onChange }) => (
    <ToggleButtonGroup exclusive size="small" value={value} onChange={(_, chosen: BotDifficulty | null) => chosen && onChange(chosen)} aria-label="Bot difficulty">
        <ToggleButton value={BotDifficulty.Easy} sx={toggleSx}>Easy</ToggleButton>
        <ToggleButton value={BotDifficulty.Normal} sx={toggleSx}>Normal</ToggleButton>
        <ToggleButton value={BotDifficulty.Hard} sx={toggleSx}>Hard</ToggleButton>
    </ToggleButtonGroup>
);

export default DifficultyToggle;
