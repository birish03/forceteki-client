import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react';

export interface IPoint {
    x: number;
    y: number;
}

/** What to do with a press on something that can be dragged */
export interface IPressOptions<TPayload> {
    payload: TPayload;

    /** A click, or a quick touch */
    onTap?: (event: PointerEvent) => void;

    /** A long touch let go without moving: what a right click is to a mouse */
    onHold?: (event: PointerEvent) => void;
}

export interface IActiveDrag<TPayload, TTarget> {
    payload: TPayload;
    target: TTarget | null;

    /** Where in the dragged thing it was picked up, as a share of its width and height */
    grab: IPoint;
}

interface IUseCardDragOptions<TPayload, TTarget> {
    resolveTarget: (payload: TPayload, pointer: IPoint, grab: IPoint) => TTarget | null;
    onDrop: (payload: TPayload, target: TTarget, pointer: IPoint, grab: IPoint) => void;

    /** Follows the pointer while something is dragged */
    ghostRef: RefObject<HTMLElement>;

    /** Scrolls when something is dragged to its edge */
    scrollerRef: RefObject<HTMLElement>;
}

/** How far a mouse moves before a press is a drag, and how far a finger may stray before a touch is a scroll */
const DragDistance = 5;
const TouchSlop = 9;

/** How long a finger rests on a card before the card is picked up */
const LiftDelayMs = 230;
const ScrollEdge = 56;
const MaxScrollStep = 16;

/**
 * Dragging with a mouse, a pen or a finger. The browser's own drag and drop does nothing on a touch screen, and there a
 * drag must also be told apart from a scroll: a card is picked up once a finger rests on it.
 */
export const useCardDrag = <TPayload, TTarget>({ resolveTarget, onDrop, ghostRef, scrollerRef }: IUseCardDragOptions<TPayload, TTarget>) => {
    const [drag, setDrag] = useState<IActiveDrag<TPayload, TTarget> | null>(null);
    const callbacks = useRef({ resolveTarget, onDrop });
    callbacks.current = { resolveTarget, onDrop };
    const endPress = useRef<(() => void) | null>(null);

    useEffect(() => () => endPress.current?.(), []);

    const press = useCallback((event: ReactPointerEvent, { payload, onTap, onHold }: IPressOptions<TPayload>) => {
        if (event.button !== 0 || !event.isPrimary) {
            return;
        }
        endPress.current?.();

        const isTouch = event.pointerType === 'touch';
        const rect = event.currentTarget.getBoundingClientRect();
        const start = { x: event.clientX, y: event.clientY };
        const grab = { x: (start.x - rect.left) / rect.width, y: (start.y - rect.top) / rect.height };
        let pointer = start;
        let lifted = false;
        let moved = false;
        let target: TTarget | null = null;
        let frame = 0;
        let tilt = 0;
        let lastX = start.x;

        const updateTarget = () => {
            const next = callbacks.current.resolveTarget(payload, pointer, grab);
            if (JSON.stringify(next) !== JSON.stringify(target)) {
                target = next;
                setDrag({ payload, target, grab });
            }
        };

        const animate = () => {
            // the card swings a little behind the pointer, as one held in the hand does
            tilt += (Math.max(-14, Math.min(14, (pointer.x - lastX) * 1.6)) - tilt) * 0.18;
            lastX = pointer.x;
            if (ghostRef.current) {
                ghostRef.current.style.transform = `translate(${pointer.x}px, ${pointer.y}px) rotate(${tilt.toFixed(2)}deg)`;
            }

            const scroller = scrollerRef.current;
            const area = scroller?.getBoundingClientRect();
            if (moved && scroller && area && pointer.x > area.left && pointer.x < area.right && pointer.y > area.top && pointer.y < area.bottom) {
                const stepFor = (before: number, after: number) => {
                    const nearest = Math.min(before, after);
                    return nearest >= ScrollEdge ? 0 : (before < after ? -1 : 1) * MaxScrollStep * (1 - nearest / ScrollEdge);
                };
                const stepX = stepFor(pointer.x - area.left, area.right - pointer.x);
                const stepY = stepFor(pointer.y - area.top, area.bottom - pointer.y);
                if (stepX || stepY) {
                    scroller.scrollBy(stepX, stepY);
                    updateTarget();
                }
            }
            frame = requestAnimationFrame(animate);
        };

        const lift = () => {
            lifted = true;
            setDrag({ payload, target: null, grab });
            frame = requestAnimationFrame(animate);
            if (isTouch) {
                navigator.vibrate?.(8);
            }
        };
        const liftTimer = isTouch ? window.setTimeout(lift, LiftDelayMs) : undefined;

        const finish = () => {
            window.clearTimeout(liftTimer);
            cancelAnimationFrame(frame);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', finish);
            window.removeEventListener('touchmove', holdScroll);
            window.removeEventListener('keydown', onKey, true);
            endPress.current = null;
            setDrag(null);
        };

        const onMove = (move: PointerEvent) => {
            if (move.pointerId !== event.pointerId) {
                return;
            }
            pointer = { x: move.clientX, y: move.clientY };
            const distance = Math.hypot(pointer.x - start.x, pointer.y - start.y);
            if (!lifted) {
                if (isTouch && distance > TouchSlop) {
                    finish();
                    return;
                }
                if (isTouch || distance < DragDistance) {
                    return;
                }
                lift();
            }
            moved ||= distance > (isTouch ? TouchSlop : 0);
            if (moved) {
                updateTarget();
            }
        };

        const onUp = (up: PointerEvent) => {
            if (up.pointerId !== event.pointerId) {
                return;
            }
            const dropTarget = target;
            finish();
            if (!lifted) {
                onTap?.(up);
            } else if (!moved) {
                onHold?.(up);
            } else if (dropTarget) {
                callbacks.current.onDrop(payload, dropTarget, pointer, grab);
            }
        };

        /** Once a card is picked up, moving the finger moves the card and not the page */
        const holdScroll = (touch: TouchEvent) => {
            if (lifted && touch.cancelable) {
                touch.preventDefault();
            }
        };

        const onKey = (key: KeyboardEvent) => {
            if (key.key === 'Escape' && lifted) {
                key.stopPropagation();
                finish();
            }
        };

        endPress.current = finish;
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', finish);
        window.addEventListener('touchmove', holdScroll, { passive: false });
        window.addEventListener('keydown', onKey, true);
    }, [ghostRef, scrollerRef]);

    return { drag, press };
};
