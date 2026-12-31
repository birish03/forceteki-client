import { keyframes } from '@mui/system';
import { ILimitedCard, LimitedRarity } from '@/app/_utils/limited';

/** How long a pack takes to tear open */
export const TearMs = 700;

/** How long after a card the next one is dealt */
const DealStepMs = 55;

/** How long the rarest card keeps a player waiting after the others */
const LastCardWaitMs = 350;

/** The cards lie as they were dealt for a player who has asked their device for less movement */
const stillSx = { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } } as const;

const float = keyframes`
    from { transform: translateY(0) rotate(-1deg); }
    to { transform: translateY(-8px) rotate(1deg); }
`;
const shake = keyframes`
    0%, 100% { transform: none; }
    15%, 45% { transform: translateX(-5px) rotate(-1.5deg); }
    30%, 60% { transform: translateX(5px) rotate(1.5deg); }
`;
const tearOff = keyframes`
    0%, 35% { transform: none; opacity: 1; }
    100% { transform: translate(55%, -90%) rotate(28deg); opacity: 0; }
`;
const emptyOut = keyframes`
    0%, 45% { transform: none; opacity: 1; }
    100% { transform: translateY(35%) scale(0.92); opacity: 0; }
`;
const flash = keyframes`
    0%, 30% { transform: translate(-50%, -50%) scale(0.2); opacity: 0; }
    60% { opacity: 0.95; }
    100% { transform: translate(-50%, -50%) scale(1.6); opacity: 0; }
`;
const deal = keyframes`
    from { transform: translateY(-5rem) scale(0.55) rotate(-8deg); opacity: 0; }
    to { transform: none; opacity: 1; }
`;
const turnOver = keyframes`
    from { transform: rotateY(180deg); }
    to { transform: rotateY(0); }
`;
const glow = keyframes`
    0% { box-shadow: 0 0 0 0 var(--glow); }
    35% { box-shadow: 0 0 38px 14px var(--glow); }
    100% { box-shadow: 0 0 14px 2px var(--glow); }
`;
const shine = keyframes`
    from { background-position: 130% 0; }
    45%, to { background-position: -60% 0; }
`;

export const packAnimations = {
    /** A pack waiting to be opened */
    waiting: { animation: `${float} 1.6s ease-in-out infinite alternate`, ...stillSx },
    shaking: { animation: `${shake} ${TearMs * 0.45}ms ease-in-out`, ...stillSx },
    tearingOff: { animation: `${tearOff} ${TearMs}ms ease-in both`, ...stillSx },
    emptying: { animation: `${emptyOut} ${TearMs}ms ease-in both`, ...stillSx },
    flash: { animation: `${flash} ${TearMs}ms ease-out both`, '@media (prefers-reduced-motion: reduce)': { display: 'none' } },
};

/** When the card dealt after `order` others lands */
const dealDelayMs = (order: number, isLast: boolean) => order * DealStepMs + (isLast ? LastCardWaitMs : 0);

/** A card flying out of its pack */
export const dealtSx = (order: number, isLast = false) => ({
    animation: `${deal} 0.35s ${dealDelayMs(order, isLast)}ms ease-out both`,
    ...stillSx,
});

/** The same card turning face up */
export const turnedOverSx = (order: number, isLast = false) => ({
    animation: `${turnOver} 0.45s ${dealDelayMs(order, isLast) + 260}ms ease-in-out both`,
    ...stillSx,
});

const glowColors: Partial<Record<LimitedRarity, string>> = {
    [LimitedRarity.Rare]: 'rgba(255, 213, 74, 0.85)',
    [LimitedRarity.Legendary]: 'rgba(255, 122, 40, 0.95)',
};

/** A Showcase leader or a Prestige card */
const pullGlowColor = 'rgba(200, 130, 255, 1)';

/** What lights up behind a special printing, or a Rare or Legendary card, once it is face up */
export const pullGlowSx = ({ pull, rarity }: ILimitedCard, order: number, isLast = false) => {
    const color = pull ? pullGlowColor : glowColors[rarity];
    return color ? {
        '--glow': color,
        borderRadius: '6%',
        animation: `${glow} 1s ${dealDelayMs(order, isLast) + 550}ms ease-out both`,
        '@media (prefers-reduced-motion: reduce)': { animation: 'none', boxShadow: `0 0 14px 2px ${color}` },
    } : {};
};

/** Cards passed by a neighbour slide in from their side */
export const passedSx = (fromRight: boolean) => ({
    animation: `${keyframes`
        from { transform: translateX(${fromRight ? '4rem' : '-4rem'}); opacity: 0; }
        to { transform: none; opacity: 1; }
    `} 0.28s ease-out both`,
    ...stillSx,
});

/** Light running over a foil card */
export const foilShineSx = {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    mixBlendMode: 'screen',
    background: 'linear-gradient(115deg, transparent 32%, rgba(255, 170, 225, 0.5) 42%, rgba(255, 255, 255, 0.75) 50%, rgba(150, 215, 255, 0.5) 58%, transparent 68%)',
    backgroundSize: '260% 100%',
    animation: `${shine} 3.2s ease-in-out infinite`,
    '@media (prefers-reduced-motion: reduce)': { animation: 'none', backgroundPosition: '40% 0' },
} as const;
