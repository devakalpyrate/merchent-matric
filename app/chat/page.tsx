import Link from "next/link";
import { MerchantChat } from "../components/MerchantChat";

export const metadata = {
  title: "AI Chat | Merchant Metrics",
  description: "Persistent merchant analytics chat powered by OpenRouter",
};

export default function ChatPage() {
  return (
    <div className="shell">
      <div className="orb orb-one" aria-hidden="true" />
      <div className="orb orb-two" aria-hidden="true" />

      <main className="page chat-page">
        <header className="header animate-in">
          <div>
            <p className="eyebrow">Shopify Store Analytics</p>
            <h1>Merchant Metrics</h1>
          </div>
          <nav className="top-nav" aria-label="Primary navigation">
            <Link href="/" className="tab">
              Dashboard
            </Link>
            <Link href="/chat" className="tab" aria-current="page">
              AI Chat
            </Link>
          </nav>
        </header>

        <MerchantChat />
      </main>
    </div>
  );
}
