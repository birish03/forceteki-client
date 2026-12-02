import React, { useState } from 'react';
import { Box, Button, TextField } from '@mui/material';
import { checkNickname, NicknameLength, storeNickname } from '@/app/_utils/selfHosted';

interface INicknameFormProps {
    initialNickname?: string;
    submitLabel: string;
    onSaved: (nickname: string) => void;
}

/** A nickname field and its button: checks the nickname, keeps it in this browser and hands it back */
const NicknameForm: React.FC<INicknameFormProps> = ({ initialNickname = '', submitLabel, onSaved }) => {
    const [value, setValue] = useState(initialNickname);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        const checked = checkNickname(value);
        if ('error' in checked) {
            setError(checked.error);
            return;
        }
        storeNickname(checked.nickname);
        onSaved(checked.nickname);
    };

    // ----------------Styles----------------//
    const styles = {
        form: {
            display: 'flex',
            gap: '0.75rem',
            alignItems: 'flex-start',
            width: '100%',
        },
        field: {
            flex: 1,
            '& .MuiInputBase-root': { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
        },
        button: {
            height: '56px',
            whiteSpace: 'nowrap',
        },
    };

    return (
        <Box component="form" onSubmit={handleSubmit} sx={styles.form} noValidate>
            <TextField
                sx={styles.field}
                label="Nickname"
                value={value}
                autoFocus
                inputProps={{ maxLength: NicknameLength.max + 10, 'aria-label': 'Nickname' }}
                onChange={(event) => {
                    setValue(event.target.value);
                    setError(null);
                }}
                error={!!error}
                helperText={error ?? ' '}
            />
            <Button type="submit" variant="contained" sx={styles.button}>{submitLabel}</Button>
        </Box>
    );
};

export default NicknameForm;
