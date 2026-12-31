/** Whether the player asked their device for less motion */
export const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Carries a card's image from where it was to where it is now, over everything else on the page: the two may be in
 * different panels. The card itself is out of sight until the image lands on it.
 */
export const flyCard = (from: DOMRect, to: Element, imageURL: string): void => {
    const end = to.getBoundingClientRect();
    if (prefersReducedMotion() || !to.animate || end.width === 0) {
        return;
    }
    const image = document.createElement('img');
    image.src = imageURL;
    image.alt = '';
    Object.assign(image.style, {
        position: 'fixed',
        left: `${end.left}px`,
        top: `${end.top}px`,
        width: `${end.width}px`,
        height: `${end.height}px`,
        borderRadius: '6px',
        objectFit: 'cover',
        pointerEvents: 'none',
        zIndex: '1400',
        transformOrigin: 'top left',
        boxShadow: '0 14px 30px rgba(0, 0, 0, 0.55)',
    });
    document.body.append(image);

    const distance = Math.hypot(from.left - end.left, from.top - end.top);
    const duration = Math.min(460, 170 + distance * 0.35);
    to.animate([{ opacity: 0 }, { opacity: 0 }], { duration });
    image.animate([
        { transform: `translate(${from.left - end.left}px, ${from.top - end.top}px) scale(${from.width / end.width}, ${from.height / end.height})` },
        { transform: 'none' },
    ], { duration, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }).onfinish = () => image.remove();
    // should the browser never finish the animation, such as in a tab in the background
    window.setTimeout(() => image.remove(), duration + 400);
};
