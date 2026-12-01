import "./globals.css";

export const metadata = { title: "商談台帳 — Sales Agent", description: "Personal Sales Negotiation Agent" };

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <body className="bg-[var(--canvas)] text-[var(--ink)] antialiased">{children}</body>
    </html>
  );
}
