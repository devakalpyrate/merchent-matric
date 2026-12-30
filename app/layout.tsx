import "./globals.css";

export const metadata = {
  title: "Merchant Metrics",
  description: "Shopify order history analytics dashboard",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
