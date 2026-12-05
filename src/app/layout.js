import "./globals.css";
import Providers from "./providers";

export const metadata = {
  title: "AM Logistics Portal",
  description: "AM Logistics Operations Management Portal",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}