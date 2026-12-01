import "./globals.css";

export const metadata = { title: "商談台帳 — Sales Agent", description: "Personal Sales Negotiation Agent" };

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <body className="bg-gray-950 text-gray-100 antialiased">{children}</body>
    </html>
  );
}
