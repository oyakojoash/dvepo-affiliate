import "./globals.css";
import { AffiliateAuthProvider } from "./context/AffiliateAuthContext";
import { MessagingProvider } from "./context/MessagingContext";

export const metadata = {
  title: "Dvepo Affiliate Portal",
  description: "Discover products, manage affiliate promotions, and track referral commissions with Dvepo.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col"><AffiliateAuthProvider><MessagingProvider>{children}</MessagingProvider></AffiliateAuthProvider></body>
    </html>
  );
}
