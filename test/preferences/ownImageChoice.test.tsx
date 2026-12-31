import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CosmeticsTab from '@/app/_components/_sharedcomponents/Preferences/PreferencesSubElementVariants/CosmeticsTab';
import { RegisteredCosmeticType } from '@/app/_components/_sharedcomponents/Preferences/Preferences.types';
import { CosmeticsProvider } from '@/app/_contexts/CosmeticsContext';
import { CardArtChoice } from '@/app/_contexts/UserTypes';
import { ServerApiService } from '@/app/_services/ServerApiService';
import { loadLocalCosmetics, saveLocalCosmetics } from '@/app/_utils/localCosmetics';
import { loadPreferencesFromLocalStorage, savePreferencesToLocalStorage } from '@/app/_utils/ServerAndLocalStorageUtils';
import { theme } from '@/app/_theme/theme';

const ownImage = 'data:image/webp;base64,UklGRg==';
const catalogue = [
    { id: 'cardback-default', title: 'Default', type: RegisteredCosmeticType.Cardback, path: '/cosmetics/cardbacks/default.webp' },
    { id: 'cardback-black-sleeves', title: 'Black Sleeves', type: RegisteredCosmeticType.Cardback, path: '/cosmetics/cardbacks/black-sleeves.webp' },
    { id: 'background-default', title: 'Default', type: RegisteredCosmeticType.Background, path: '/cosmetics/backgrounds/default.webp' },
];

const renderCosmeticsTab = () => render(
    <ThemeProvider theme={theme}>
        <CosmeticsProvider>
            <CosmeticsTab />
        </CosmeticsProvider>
    </ThemeProvider>
);
const ownCardbackTile = () => screen.getByTestId('own-image-cardback');
const chooseSleeve = (title: string) => fireEvent.click(screen.getByText(title).closest('button')!);

// On a self-hosted server a player can upload their own card back and background. Each stays in their browser and only
// they see it; choosing it tells the server nothing for that slot, so the rest of the table sees the default.
describe('Choosing an image of the player\'s own', () => {
    beforeEach(() => {
        vi.stubEnv('NEXT_PUBLIC_SELF_HOSTED', 'true');
        vi.spyOn(ServerApiService, 'getCosmeticsAsync').mockResolvedValue({ cosmetics: catalogue, isContributor: false });
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:own-image');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    });
    afterEach(() => {
        vi.unstubAllEnvs();
        localStorage.clear();
    });

    it('starts as a button to upload one, for the card back and the background', async () => {
        renderCosmeticsTab();

        await screen.findByText('Black Sleeves');
        expect(within(ownCardbackTile()).getByText('Upload your own')).toBeTruthy();
        expect(within(screen.getByTestId('own-image-background')).getByText('Upload your own')).toBeTruthy();
    });

    it('uses it, and keeps no card back for the server to show the others', async () => {
        saveLocalCosmetics({ cardback: { image: ownImage, inUse: false } });
        savePreferencesToLocalStorage({ ...loadPreferencesFromLocalStorage(), cosmetics: { cardback: 'cardback-black-sleeves' } });
        renderCosmeticsTab();

        fireEvent.click(await within(ownCardbackTile()).findByRole('button', { name: /Your Image/ }));

        await waitFor(() => expect(loadPreferencesFromLocalStorage().cosmetics?.cardback).toBeUndefined());
        expect(loadLocalCosmetics().cardback?.inUse).toBe(true);
        expect(within(ownCardbackTile()).getByRole('button', { name: /Your Image/ }).getAttribute('aria-pressed')).toBe('true');
    });

    it('stops using it when a sleeve from the catalogue is chosen', async () => {
        saveLocalCosmetics({ cardback: { image: ownImage, inUse: true } });
        renderCosmeticsTab();

        await screen.findByText('Black Sleeves');
        chooseSleeve('Black Sleeves');

        await waitFor(() => expect(loadPreferencesFromLocalStorage().cosmetics?.cardback).toBe('cardback-black-sleeves'));
        expect(loadLocalCosmetics().cardback?.inUse).toBe(false);
    });

    it('is next to the choice of card art, which is the default until one is chosen, and can be again', async () => {
        renderCosmeticsTab();
        await screen.findByText('Black Sleeves');
        const chosen = () => screen.getAllByRole<HTMLInputElement>('radio', { hidden: true }).find(({ checked }) => checked)?.value;
        expect(chosen()).toBe('default');

        for (const [value, saved] of [[CardArtChoice.BestAvailable, CardArtChoice.BestAvailable], ['default', undefined]]) {
            fireEvent.click(screen.getAllByRole<HTMLInputElement>('radio', { hidden: true }).find((radio) => radio.value === value)!);
            await waitFor(() => expect(chosen()).toBe(value));
            await waitFor(() => expect(loadPreferencesFromLocalStorage().cosmetics?.cardArt).toBe(saved));
        }
    });

    it('can be removed', async () => {
        saveLocalCosmetics({ cardback: { image: ownImage, inUse: true } });
        renderCosmeticsTab();

        fireEvent.click(await within(ownCardbackTile()).findByRole('button', { name: 'Remove' }));

        expect(loadLocalCosmetics().cardback).toBeUndefined();
        expect(await within(ownCardbackTile()).findByText('Upload your own')).toBeTruthy();
    });

    it('refuses a file that is not an image, saying why', async () => {
        renderCosmeticsTab();

        const file = new File(['not an image'], 'notes.txt', { type: 'text/plain' });
        fireEvent.change(screen.getByTestId('own-image-input-cardback'), { target: { files: [file] } });

        expect((await within(ownCardbackTile()).findByRole('alert')).textContent).toMatch(/Choose an image file/);
        expect(loadLocalCosmetics().cardback).toBeUndefined();
    });

    it('is not offered on a server with accounts, where card backs come from the catalogue alone', async () => {
        vi.stubEnv('NEXT_PUBLIC_SELF_HOSTED', 'false');
        renderCosmeticsTab();

        expect(screen.queryByTestId('own-image-cardback')).toBeNull();
        expect(screen.queryByTestId('own-image-background')).toBeNull();
    });
});
