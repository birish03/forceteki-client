import React, { useState } from 'react';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { DefaultOptions, ILimitedOptions, ILimitedSet, LimitedKind } from '@/app/_utils/limited';
import TableOptions from './TableOptions';
import { headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface ILimitedStartProps {
    sets: ILimitedSet[];
    isBusy: boolean;
    onStart: (kind: LimitedKind, set: string, withFriends: boolean, options: ILimitedOptions) => void;
}

const kinds = [
    { kind: LimitedKind.Sealed, name: 'Sealed', text: 'Everyone opens six packs of their own, and builds a deck of 30 from what is in them.' },
    { kind: LimitedKind.Draft, name: 'Draft', text: 'Take a card from a pack, pass the rest round the table, and build a deck of 30 from your picks.' },
];

const LimitedStart: React.FC<ILimitedStartProps> = ({ sets, isBusy, onStart }) => {
    const [set, setSet] = useState(sets[0]?.id ?? '');
    const [options, setOptions] = useState(DefaultOptions);

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: 'min(100%, 46rem)', margin: '0 auto' }}>
            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
                <TableOptions options={options} onChange={setOptions} />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: '1rem' }}>
                {kinds.map(({ kind, name, text }) => (
                    <Box key={kind} sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <Typography component="h2" sx={headingSx}>{name}</Typography>
                        <Typography sx={{ ...hintSx, flexGrow: 1 }}>{text}</Typography>
                        <Box sx={{ ...rowSx, '& > button': { flex: '1 1 9rem' } }}>
                            <Button variant="contained" sx={mainButtonSx} disabled={isBusy || !set} aria-label={`${name} with friends`} onClick={() => onStart(kind, set, true, options)}>With friends</Button>
                            <Button variant="outlined" disabled={isBusy || !set} aria-label={`${name} with bots`} onClick={() => onStart(kind, set, false, options)}>Just bots</Button>
                        </Box>
                    </Box>
                ))}
            </Box>
            <Typography sx={{ ...hintSx, textAlign: 'center' }}>
                With friends, you get a link to send them. You can still change the table there, and play without any bots.
            </Typography>
            <Typography sx={{ ...hintSx, textAlign: 'center' }}>
                The packs are made up for this one event. The odds of each rarity are approximate, but Showcase leaders and Prestige cards
                turn up far more often than in real packs.
            </Typography>
        </Box>
    );
};

export default LimitedStart;
