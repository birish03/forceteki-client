import React from 'react';
import { capitalize } from '@/app/_utils/deckBuilder/deckDraft';

export const AspectIcon: React.FC<{ aspect: string; size?: number }> = ({ aspect, size = 20 }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/aspect-icons/aspect-${aspect}.webp`} alt={capitalize(aspect)} title={capitalize(aspect)} width={size} height={size} draggable={false} />
);

const AspectIcons: React.FC<{ aspects: string[]; size?: number }> = ({ aspects, size }) => (
    <>{aspects.map((aspect, index) => <AspectIcon key={index} aspect={aspect} size={size} />)}</>
);

export default AspectIcons;
