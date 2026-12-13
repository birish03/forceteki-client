import React, { useCallback, useLayoutEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useClaritySnapshot } from './ClarityContext';
import { ArrowKind, IClarityArrow } from './ClarityStore';

interface IArrowPath {
    arrow: IClarityArrow;
    path: string;
    head: string;
}

interface IClarityArrowsProps {

    /** The table the arrows are drawn over: the cards are found inside it, and the arrows placed relative to it */
    tableRef: React.RefObject<HTMLElement | null>;
}

/** The centre of a card's frame, relative to the table, or null if it is not drawn */
const centreOf = (table: HTMLElement, uuid: string): { x: number; y: number; w: number; h: number } | null => {
    const frame = table.querySelector<HTMLElement>(`[data-clarity-uuid="${CSS.escape(uuid)}"]`);
    if (!frame) {
        return null;
    }
    const tableBox = table.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    return { x: box.left - tableBox.left + box.width / 2, y: box.top - tableBox.top + box.height / 2, w: box.width, h: box.height };
};

/** A curved arrow from one card to the edge of another, and its head */
export const arrowPath = (from: { x: number; y: number }, to: { x: number; y: number; w: number; h: number }): { path: string; head: string } => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    // stop at the edge of the card it points to, not its middle
    const stop = Math.min(length * 0.45, Math.min(to.w, to.h) * 0.45);
    const endX = to.x - (dx / length) * stop;
    const endY = to.y - (dy / length) * stop;
    // bend to one side, more for a longer arrow
    const bend = Math.min(60, length * 0.18);
    const midX = (from.x + endX) / 2 - (dy / length) * bend;
    const midY = (from.y + endY) / 2 + (dx / length) * bend;

    const angle = Math.atan2(endY - midY, endX - midX);
    const size = 14;
    const left = { x: endX - size * Math.cos(angle - 0.45), y: endY - size * Math.sin(angle - 0.45) };
    const right = { x: endX - size * Math.cos(angle + 0.45), y: endY - size * Math.sin(angle + 0.45) };
    return {
        path: `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
        head: `M ${endX.toFixed(1)} ${endY.toFixed(1)} L ${left.x.toFixed(1)} ${left.y.toFixed(1)} L ${right.x.toFixed(1)} ${right.y.toFixed(1)} Z`,
    };
};

/**
 * The arrows of the latest action at the Twin Suns table, a player's own accessibility choice: one from each attacker
 * to what it attacks, and a dashed one from an ability's card to what it damaged. They dim after a moment and go when
 * the next action changes something. Drawn over the table, letting every click through.
 */
const ClarityArrows: React.FC<IClarityArrowsProps> = ({ tableRef }) => {
    const snapshot = useClaritySnapshot();
    const { arrows } = snapshot;
    const [paths, setPaths] = useState<IArrowPath[]>([]);

    const measure = useCallback(() => {
        const table = tableRef.current;
        if (!table || arrows.length === 0) {
            setPaths((previous) => (previous.length === 0 ? previous : []));
            return;
        }
        const next: IArrowPath[] = [];
        for (const arrow of arrows) {
            const from = centreOf(table, arrow.from);
            const to = centreOf(table, arrow.to);
            if (from && to) {
                next.push({ arrow, ...arrowPath(from, to) });
            }
        }
        setPaths(next);
    }, [arrows, tableRef]);

    // the cards move as the window resizes, and with each new state (which changes the snapshot)
    useLayoutEffect(() => {
        measure();
        const table = tableRef.current;
        if (!table || typeof ResizeObserver === 'undefined') {
            return undefined;
        }
        const observer = new ResizeObserver(() => measure());
        observer.observe(table);
        return () => observer.disconnect();
    }, [measure, tableRef, snapshot]);

    if (paths.length === 0) {
        return null;
    }

    // ----------------Styles----------------//
    const styles = {
        overlay: {
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 6,
            overflow: 'visible',
        },
    };

    return (
        <Box component="svg" sx={styles.overlay} data-testid="clarity-arrows" aria-hidden={true}>
            {paths.map(({ arrow, path, head }) => {
                const dash = arrow.kind === ArrowKind.Ability ? '10 8' : undefined;
                return (
                    <g key={arrow.id} style={{ opacity: arrow.dim ? 0.3 : 0.95, transition: 'opacity .5s' }} data-arrow-kind={arrow.kind}>
                        <path d={path} fill="none" stroke="rgba(0, 0, 0, 0.6)" strokeWidth={9} strokeLinecap="round" strokeDasharray={dash} />
                        <path d={path} fill="none" stroke={arrow.color} strokeWidth={4.5} strokeLinecap="round" strokeDasharray={dash} />
                        <path d={head} fill={arrow.color} stroke="rgba(0, 0, 0, 0.6)" strokeWidth={1.5} />
                    </g>
                );
            })}
        </Box>
    );
};

export default ClarityArrows;
