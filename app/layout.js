export const metadata = {
  title: 'WalkieTalk',
  description: 'Walkie talkie via browser',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
