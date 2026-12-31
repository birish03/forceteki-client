import React, { useState } from 'react';
import { Button } from '@mui/material';
import { ILimitedEvent, inviteLink } from '@/app/_utils/limited';
import { mainButtonSx } from './limitedStyles';

interface IInviteLinkProps {
    event: ILimitedEvent;
    isMain?: boolean;
}

/** Copies the link a friend joins the table by. Where the browser does not let it, it shows the link to copy by hand */
const InviteLink: React.FC<IInviteLinkProps> = ({ event, isMain = false }) => {
    const [note, setNote] = useState<string | null>(null);

    const copy = async () => {
        const link = inviteLink(event);
        try {
            await navigator.clipboard.writeText(link);
            setNote('Copied');
            setTimeout(() => setNote(null), 2000);
        } catch {
            window.prompt('Send this link to your friends:', link);
        }
    };

    return (
        <Button variant={isMain ? 'contained' : 'outlined'} sx={isMain ? mainButtonSx : undefined} onClick={copy}>
            {note ?? 'Copy invite link'}
        </Button>
    );
};

export default InviteLink;
