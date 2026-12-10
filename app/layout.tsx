import "./globals.css"
import type { Metadata } from "next"
import type { ReactNode } from "react"
import Script from "next/script"

const GTM_ID = "GTM-TJXTXVJF"

export const metadata: Metadata = {
  title: "NJDrive50 | New Jersey 50-Hour Driving Log App",
  description:
    "Track NJ supervised driving hours and milestones with NJDrive50.",
}

export default function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-[#020617] text-white">
        <Script
          id="njdrive50-google-tag-init"
          strategy="afterInteractive"
        >
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){ window.dataLayer.push(arguments); }
            gtag('js', new Date());
          `}
        </Script>

        <Script
          id="njdrive50-google-tag-manager"
          src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
          strategy="afterInteractive"
        />

        {children}
      </body>
    </html>
  )
}