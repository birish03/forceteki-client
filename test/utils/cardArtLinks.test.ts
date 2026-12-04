import { describe, expect, it } from 'vitest';
import { CardStyle, type ICardData, LeaderBaseCardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { CardImageLocale, s3CardImageURL } from '@/app/_utils/s3Utils';

// The link to a card's image when a self-hosted server chose one of its alternate arts: on the client's own site, named as
// the standard images are (forceteki's selfhost/card-art-tool/card-art-layout.js makes them so)
describe('s3CardImageURL with an alternate art', () => {
    const art = { root: '/card-art/v1', id: '6481531634' };
    const card = (fields: Partial<ICardData>): ICardData => ({
        uuid: 'card-1',
        selectable: false,
        setId: { set: 'SOR', number: 9 },
        type: 'basicUnit',
        ownerId: 'player1',
        controllerId: 'player1',
        art,
        ...fields,
    });

    it('links a unit in play to its truncated image, and elsewhere to its whole card', () => {
        expect(s3CardImageURL(card({ zone: 'groundArena' }), CardImageLocale.English, CardStyle.InPlay))
            .toBe('/card-art/v1/truncated/6481531634.webp');
        expect(s3CardImageURL(card({ zone: 'hand' }), CardImageLocale.English, CardStyle.Plain))
            .toBe('/card-art/v1/standard/6481531634.webp');
    });

    it('links each side of a leader to its own image', () => {
        // the leader side, while the leader is in the base zone
        expect(s3CardImageURL(card({ type: 'leader', zone: 'base' }), CardImageLocale.English, LeaderBaseCardStyle.Leader))
            .toBe('/card-art/v1/standard/6481531634-base.webp');
        // a double-sided leader turned to its other side
        expect(s3CardImageURL(card({ type: 'leader', zone: 'base', onStartingSide: false }), CardImageLocale.English, LeaderBaseCardStyle.Leader))
            .toBe('/card-art/v1/standard/6481531634-base2.webp');
        // the unit side, once deployed
        expect(s3CardImageURL(card({ type: 'leaderUnit', zone: 'groundArena' }), CardImageLocale.English, CardStyle.InPlay))
            .toBe('/card-art/v1/truncated/6481531634.webp');
    });

    it('links a token to its alternate art too', () => {
        expect(s3CardImageURL(card({ type: 'tokenUpgrade', id: '2007868442', art: { root: '/card-art/v1', id: '9570161491' } }), CardImageLocale.English))
            .toBe('/card-art/v1/standard/9570161491.webp');
    });

    it('shows the alternate art whatever the image language, since it is only in English', () => {
        expect(s3CardImageURL(card({ zone: 'hand' }), CardImageLocale.French)).toBe('/card-art/v1/standard/6481531634.webp');
    });

    it('shows a clone as the standard image of the card it copies, not in its own art', () => {
        const clone = card({ zone: 'groundArena', clonedCardId: { set: 'SOR', number: 10 } });

        expect(s3CardImageURL({ ...clone, setId: clone.clonedCardId! }, CardImageLocale.English, CardStyle.InPlay))
            .toMatch(/^https:\/\/karabast-data\.s3\.amazonaws\.com\/cards\/SOR\/en\/truncated\/large\/010\.webp/);
    });

    it('links a card with no alternate art to its standard image', () => {
        expect(s3CardImageURL(card({ zone: 'hand', art: undefined }), CardImageLocale.English))
            .toMatch(/^https:\/\/karabast-data\.s3\.amazonaws\.com\/cards\/SOR\/en\/standard\/large\/009\.webp/);
    });
});
