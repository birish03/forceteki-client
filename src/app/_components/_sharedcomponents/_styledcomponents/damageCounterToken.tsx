/**
 * The damage number shown on a card, and the running total while damage or healing is
 * being distributed across targets. A thin wrapper over TokenContainer that picks the matching
 * token type and sizes it.
 *
 * @property value - Number shown on the token.
 * @property variant - Which counter this is; distribution counters are smaller.
 */
import Typography from '@mui/material/Typography';
import { TokenContainer, type TokenType } from './TokenContainer';
import { counterUnits } from '@/app/_components/_sharedcomponents/Cards/cardScale';

type DamageCounterVariant = 'damage' | 'distributeDamage' | 'distributeHealing';

type DamageCounterProps = {
    value: number | string;
    variant?: DamageCounterVariant;
};

// sizes in rem, or in the board's counter unit when it sets one (cardScale.ts)
const COUNTER_VARIANTS: Record<DamageCounterVariant, { tokenType: TokenType; fontSize: number }> = {
    damage: { tokenType: 'damageCounter', fontSize: 1.9 },
    distributeDamage: { tokenType: 'distributeDamageCounter', fontSize: 1.4 },
    distributeHealing: { tokenType: 'distributeHealingCounter', fontSize: 1.4 },
};

export function DamageCounterToken({ value, variant = 'damage' }: DamageCounterProps) {
    const { tokenType, fontSize } = COUNTER_VARIANTS[variant];

    // Two digits need less side padding than one to keep the token from growing too wide.
    const paddingX = counterUnits(value.toString().length > 1 ? 0.5 : 0.7);

    return (
        <TokenContainer
            type={tokenType}
            sx={{
                px: paddingX,
                py: counterUnits(0.3),
                fontSize: counterUnits(fontSize),
                filter: 'drop-shadow(1px 2px 1px rgba(0,0,0,0.40))',
                textShadow: '2px 2px rgba(0,0,0,0.20)',
            }}
        >
            <Typography
                variant="body1"
                sx={{
                    m: 0,
                    fontWeight: 700,
                    fontSize: 'inherit',
                    color: 'inherit',
                    lineHeight: 1,
                    pointerEvents: 'none',
                }}
            >
                {value}
            </Typography>
        </TokenContainer>
    );
}
