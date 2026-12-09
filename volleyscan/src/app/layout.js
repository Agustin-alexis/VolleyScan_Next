import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL('https://volley-scan-next.vercel.app'),
  title: 'VolleyScan AI | Análisis técnico de voleibol con IA',
  description:
    'Plataforma de análisis biomecánico, detección de postura y seguimiento de rendimiento para jugadores y entrenadores de voleibol.',
  verification: {
    google: '<meta name="google-site-verification" content="0U-3F1FfaFfRzixn8uVvuHfEI3M4QWzUNQJnJ89Rgtc" />',
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">

        {children}


      </body>
    </html>
  );
}
