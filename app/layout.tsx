import type React from "react"
import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import "./globals.css"
import "../styles/animations.css"
import { AuthProvider } from "@/contexts/auth-context"
import { CivicAuthProvider } from "@civic/auth/react"
import { Toaster } from "@/components/ui/toaster"
import { WagmiProvider, http, createConfig } from "wagmi"
import { RainbowKitProvider, getDefaultConfig, getDefaultWallets, ConnectButton } from "@rainbow-me/rainbowkit"
import '@rainbow-me/rainbowkit/styles.css'

const somniaChain = {
  id: Number(process.env.NEXT_PUBLIC_SOMNIA_CHAIN_ID || 0),
  name: process.env.NEXT_PUBLIC_SOMNIA_CHAIN_NAME || "Somnia",
  nativeCurrency: { name: process.env.NEXT_PUBLIC_SOMNIA_NATIVE_SYMBOL || "SOM", symbol: process.env.NEXT_PUBLIC_SOMNIA_NATIVE_SYMBOL || "SOM", decimals: 18 },
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_SOMNIA_RPC_URL || ""] } },
} as const

const wagmiConfig = createConfig({
  chains: [somniaChain],
  transports: { [somniaChain.id]: http(somniaChain.rpcUrls.default.http[0] || '') },
})

export const metadata: Metadata = {
  title: "Partycooler - Secure Event Ticketing",
  description: "Partycooler: Secure event ticketing and check-ins powered by Civic Auth",
  generator: "v0.app",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <style>{`
html {
  font-family: ${GeistSans.style.fontFamily};
  --font-sans: ${GeistSans.variable};
  --font-mono: ${GeistMono.variable};
}
        `}</style>
      </head>
      <body className="bg-black text-white">
        <WagmiProvider config={wagmiConfig}>
          <RainbowKitProvider>
            <CivicAuthProvider clientId={process.env.NEXT_PUBLIC_CIVIC_CLIENT_ID || "3b7eacd0-77d5-44b6-beef-5754c3a4feff"}>
              <AuthProvider>
                <div className="fixed right-4 top-4 z-50"><ConnectButton /></div>
                {children}
                <Toaster />
              </AuthProvider>
            </CivicAuthProvider>
          </RainbowKitProvider>
        </WagmiProvider>
      </body>
    </html>
  )
}
