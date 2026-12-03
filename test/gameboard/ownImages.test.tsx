import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PlayerCardTray from '@/app/_components/Gameboard/PlayerCardTray/PlayerCardTray';
import { CosmeticsProvider } from '@/app/_contexts/CosmeticsContext';
import { saveLocalCosmetics } from '@/app/_utils/localCosmetics';
import { loadRenderCapture, renderGameState } from '../helpers/gameState';

const ownCardback = 'data:image/webp;base64,UklGRg==';

// The capture: four players; player1 (111) chose the Darth Vader LAW sleeves from the server's catalogue.
const state = () => loadRenderCapture('twinSunsBoard', 'player1');
const renderTray = () => renderGameState(
    <CosmeticsProvider><PlayerCardTray trayPlayer="111" /></CosmeticsProvider>,
    state(),
    'player1',
);

// A card back the player uploaded on a self-hosted server is kept in their browser and drawn in their own view alone
describe('A card back of the player\'s own', () => {
    beforeEach(() => {
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:own-cardback');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    });
    afterEach(() => localStorage.clear());

    it('is drawn on the player\'s deck in their tray, in place of the one the server sends for them', async () => {
        saveLocalCosmetics({ cardback: { image: ownCardback, inUse: true } });
        renderTray();

        await waitFor(() => expect(screen.getByTestId('deck-111').dataset.cardback).toBe('blob:own-cardback'));
    });

    it('is not drawn while the player uses one from the catalogue', async () => {
        const capture = state();
        saveLocalCosmetics({ cardback: { image: ownCardback, inUse: false } });
        renderTray();

        await waitFor(() => expect(screen.getByTestId('deck-111').dataset.cardback).toBe(capture.players['111'].user.cosmetics.cardback.path));
    });
});
