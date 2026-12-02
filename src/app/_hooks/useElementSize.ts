import { useLayoutEffect, useRef, useState } from 'react';

/** The rendered size of an element, kept current as it resizes. Attach `ref` to the element; the size is 0 until it is measured. */
export function useElementSize<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });

    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;

        const measure = () => {
            const width = element.clientWidth;
            const height = element.clientHeight;
            setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
        };

        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(element);
        return () => ro.disconnect();
    }, []);

    return { ref, ...size };
}
