import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import { ILimitedEvent, ILimitedOptions, LimitedKind, LimitedPresence } from '@/app/_utils/limited';
import InviteLink from './InviteLink';
import TableOptions, { describeOptions } from './TableOptions';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface IWaitingRoomProps {
    event: ILimitedEvent;
    isBusy: boolean;
    onBegin: () => void;
    onOptions: (options: ILimitedOptions) => void;
}

/** A table before its packs are open: who is here, and the link for whoever is not */
const WaitingRoom: React.FC<IWaitingRoomProps> = ({ event, isBusy, onBegin, onOptions }) => {
    const { options } = event;
    const people = [
        { name: event.name, note: event.isHost ? 'you, the host' : 'you' },
        ...event.opponents.map(({ name, isHost, presence }) => ({ name, note: presence === LimitedPresence.Away ? 'away' : isHost ? 'the host' : 'ready' })),
    ];
    const bots = options.bots ? options.players - people.length : 0;
    const startLabel = bots > 0 ? `Start with ${bots} bot${bots === 1 ? '' : 's'}` : `Start with ${people.length} players`;
    const isAlone = people.length + bots < 2;
    const host = event.opponents.find(({ isHost }) => isHost);

    return (
        <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '1rem', width: 'min(100%, 46rem)', margin: '0 auto', boxSizing: 'border-box' }}>
            <Box>
                <Typography component="h2" sx={headingSx}>Waiting for friends</Typography>
                <Typography sx={hintSx}>
                    Send them the invite link. {event.isHost ? `The ${event.kind === LimitedKind.Draft ? 'draft' : 'event'} starts when you say so.` : describeOptions(options)}
                </Typography>
            </Box>
            {event.isHost && <TableOptions options={options} people={people.length} offersEmptySeats disabled={isBusy} onChange={onOptions} />}
            <Box sx={cardGridSx('9rem')} data-testid="limited-seats">
                {Array.from({ length: options.players }, (_, seat) => {
                    const person = people[seat];
                    return (
                        <Box
                            key={seat}
                            sx={{
                                padding: '0.6rem 0.75rem',
                                borderRadius: '8px',
                                minHeight: '3.4rem',
                                border: person ? '1px solid #2a86c8' : '1px dashed rgba(255, 255, 255, 0.3)',
                                backgroundColor: person ? 'rgba(31, 111, 168, 0.35)' : 'transparent',
                            }}
                        >
                            <Typography sx={{ margin: 0, fontWeight: 600, overflowWrap: 'anywhere', color: person ? 'white' : 'rgba(255, 255, 255, 0.6)' }}>{person?.name ?? 'Free'}</Typography>
                            <Typography sx={{ margin: 0, fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.7)' }}>{person?.note ?? (options.bots ? 'or a bot' : 'for a friend')}</Typography>
                        </Box>
                    );
                })}
            </Box>
            <Box sx={rowSx}>
                <InviteLink event={event} isMain={people.length === 1} />
                {event.isHost ? (
                    <Button variant="contained" sx={mainButtonSx} disabled={isBusy || isAlone} onClick={onBegin}>
                        {isAlone ? 'Start once a friend is here' : startLabel}
                    </Button>
                ) : (
                    <Typography sx={hintSx}>{host ? `${host.name} starts when everyone is here.` : 'Waiting for the host to start.'}</Typography>
                )}
            </Box>
        </Box>
    );
};

export default WaitingRoom;
