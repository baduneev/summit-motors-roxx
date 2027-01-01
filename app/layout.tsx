import "@fontsource-variable/manrope";
import "@fontsource-variable/space-grotesk";
import "@fontsource/bebas-neue";
import "@fontsource/archivo-black";
import "lenis/dist/lenis.css";
import "./globals.css";
import { dealer } from "@/lib/catalog";
export const metadata = {
  title: dealer.name + " Nepal | Mahindra SUVs",
  description:
    "Explore Mahindra SUVs in 3D, compare models and request a test drive in Nepal. Independent dealership preview.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
import "./forms.css";
