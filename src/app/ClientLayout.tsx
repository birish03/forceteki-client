// ClientLayout.tsx
'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { GameProvider } from '@/app/_contexts/Game.context';
import NicknameGate from '@/app/_components/_sharedcomponents/Nickname/NicknameGate';
import { isSelfHosted } from '@/app/_utils/selfHosted';

const ClientProviders = dynamic(
    () => import('@/app/_components/ClientProviders/ClientProviders'),
    { ssr: false }
);

const Navbar = dynamic(() => import('./Navigation/NavBar'), { ssr: false });

export default function ClientLayout({ children }: { children: React.ReactNode }) {
    const path = usePathname();
    const pagesWithWebsocket = ['/GameBoard', '/lobby', '/quickGame'];
    const isPageWithWebsocket = pagesWithWebsocket.includes(path);
    // development only: draws a board from a stored game state, with no socket (BoardPreview/page.tsx)
    const isBoardPreview = path === '/BoardPreview';
    // fills the page and has its own way home
    const isDeckBuilder = path === '/DeckBuilder';

    return (
        <>
            {isPageWithWebsocket ? (
                <ClientProviders>
                    <NicknameGate>
                        <GameProvider>
                            {children}
                        </GameProvider>
                    </NicknameGate>
                </ClientProviders> 
            ) : isBoardPreview ? (
                <ClientProviders>
                    {children}
                </ClientProviders>
            ) : (
                <ClientProviders>
                    <NicknameGate>
                        {/* a self-hosted server's pages need none of Karabast's navigation (decks, sign-in, preferences) */}
                        {!isSelfHosted() && !isDeckBuilder && <Navbar />}
                        {children}
                    </NicknameGate>
                </ClientProviders>
            )}
        </>
    );
}