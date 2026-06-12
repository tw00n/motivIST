import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'motivIST Dashboard',
  description: 'Crawler data visualization dashboard for motivIST.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
