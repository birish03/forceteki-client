import { useEffect, useRef } from 'react';

/**
 * Does `workAsync` again and again while the component is there, each time `delayMs` after it last finished. Null stops
 * it. The work deals with its own errors: one that goes wrong is followed by the next all the same.
 */
export function usePolling(workAsync: () => Promise<void>, delayMs: number | null): void {
    const latest = useRef(workAsync);
    latest.current = workAsync;

    useEffect(() => {
        if (delayMs == null) {
            return;
        }
        let isStopped = false;
        let timer: ReturnType<typeof setTimeout>;
        const wait = () => {
            timer = setTimeout(async () => {
                await latest.current().catch(() => {});
                if (!isStopped) {
                    wait();
                }
            }, delayMs);
        };
        wait();
        return () => {
            isStopped = true;
            clearTimeout(timer);
        };
    }, [delayMs]);
}
