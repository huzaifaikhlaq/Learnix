import type { Metadata } from 'next';
import { Inter, Manrope } from 'next/font/google';
import type { ReactNode } from 'react';
import { getServerSession } from '@/lib/server/gateway';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Learnix — Focused Online Learning',
  description:
    'Structured recorded lessons, scheduled live classes, quizzes, and verified completion certificates.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  const initialUser = session.status === 'authenticated' ? session.user : null;

  return (
    <html lang="en" className={`${manrope.variable} ${inter.variable}`}>
      <body className="bg-background text-on-background font-body antialiased min-h-screen">
        <QueryProvider>
          <AuthProvider initialUser={initialUser}>{children}</AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
