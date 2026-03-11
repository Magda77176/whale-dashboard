export const metadata = {
  title: 'Whale Tracker - Polymarket',
  description: 'Track whale activity on Polymarket',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif', backgroundColor: '#0a0a0a', color: '#fff' }}>
        {children}
      </body>
    </html>
  )
}
