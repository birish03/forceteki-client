import React, { useState } from 'react';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { ILimitedSet, LimitedKind } from '@/app/_utils/limited';
import { headingSx, hintSx, mainButtonSx, panelSx } from './limitedStyles';

interface ILimitedStartProps {
    sets: ILimitedSet[];
    isBusy: boolean;
    onStart: (kind: LimitedKind, set: string) => void;
}

const kinds = [
    { kind: LimitedKind.Sealed, name: 'Sealed', text: 'Open six packs and build a deck of 30 from what is in them.' },
    { kind: LimitedKind.Draft, name: 'Draft', text: 'Sit down with seven bots. Take a card from a pack, pass the rest on, and build a deck of 30 from your picks.' },
];

const LimitedStart: React.FC<ILimitedStartProps> = ({ sets, isBusy, onStart }) => {
    const [set, setSet] = useState(sets[0]?.id ?? '');

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: 'min(100%, 46rem)', margin: '0 auto' }}>
            <Box sx={panelSx}>
                <TextField
                    select
                    fullWidth
                    label="Set"
                    value={set}
                    onChange={(event) => setSet(event.target.value)}
                    slotProps={{ inputLabel: { sx: { color: 'rgba(255, 255, 255, 0.8)' } } }}
                    sx={{ '& .MuiSelect-select, & .MuiSvgIcon-root': { color: 'white' }, '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.35)' } }}
                >
                    {sets.map(({ id, name }) => <MenuItem key={id} value={id}>{name} ({id.toUpperCase()})</MenuItem>)}
                </TextField>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: '1rem' }}>
                {kinds.map(({ kind, name, text }) => (
                    <Box key={kind} sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <Typography component="h2" sx={headingSx}>{name}</Typography>
                        <Typography sx={{ ...hintSx, flexGrow: 1 }}>{text}</Typography>
                        <Button variant="contained" sx={mainButtonSx} disabled={isBusy || !set} onClick={() => onStart(kind, set)}>Start {name}</Button>
                    </Box>
                ))}
            </Box>
            <Typography sx={{ ...hintSx, textAlign: 'center' }}>
                The packs are made up for this one event. The odds of each rarity are approximate.
            </Typography>
        </Box>
    );
};

export default LimitedStart;
