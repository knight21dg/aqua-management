import type { ReactNode } from 'react';
import { ViewProvider } from '../components/view';
import { BOOT_SCRIPT, BRAND, themeCss } from '../lib/theme';
import './globals.css';

export const metadata = { title: BRAND.name };
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The saved theme and language are put on <html> before React starts.
    <html lang="te" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <ViewProvider>{children}</ViewProvider>
      </body>
    </html>
  );
}
