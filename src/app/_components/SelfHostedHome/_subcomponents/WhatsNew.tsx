import React from 'react';
import { Box } from '@mui/material';
import Link from 'next/link';
import { headingSx, hintSx, panelSx } from '@/app/_components/Limited/limitedStyles';
import { whatsNew } from '@/app/_constants/whatsNew';

const dayOf = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

/** What was added to the server lately */
const WhatsNew: React.FC = () => {
    // ----------------Styles----------------//
    const styles = {
        panel: {
            ...panelSx,
            '& ol': { listStyle: 'none', margin: '0.75rem 0 0', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 16rem), 1fr))', gap: '1rem 1.5rem' },
            '& li': { display: 'grid', alignContent: 'start', gap: '0.2rem', paddingTop: '1rem', borderTop: '1px solid rgba(255, 255, 255, 0.12)' },
            '& time': { fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.65)' },
            '& h3': { margin: 0, fontSize: '1.05rem', fontWeight: 700 },
            '& a': { justifySelf: 'start', color: '#7fd3ff', fontWeight: 600 },
        },
    };

    return (
        <Box component="section" sx={styles.panel} aria-labelledby="whats-new" data-testid="self-hosted-news">
            <Box component="h2" id="whats-new" sx={headingSx}>What&apos;s new</Box>
            <ol>
                {whatsNew.map(({ date, title, text, link }) => (
                    <li key={title}>
                        <time dateTime={date}>{dayOf(date)}</time>
                        <h3>{title}</h3>
                        <Box component="p" sx={hintSx}>{text}</Box>
                        {link && <Link href={link.href}>{link.label}</Link>}
                    </li>
                ))}
            </ol>
        </Box>
    );
};

export default WhatsNew;
