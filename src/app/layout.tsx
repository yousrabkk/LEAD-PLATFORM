import type { Metadata, Viewport } from "next";
import "@fontsource/lato/400.css";
import "@fontsource/lato/700.css";
import "@fontsource/lato/900.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "./globals.css";
import "./landing.css";
import "./admin.css";

export const metadata: Metadata = {
  title: "AIESEC in Algeria | Lead your journey",
  description: "Discover the world and develop leadership with AIESEC in Algeria. Tell us what interests you and the team nearest you will get in touch.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1b4675" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
