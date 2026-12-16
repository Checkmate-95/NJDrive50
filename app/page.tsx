import type { Metadata } from "next"
import LandingPageClient from "./LandingPageClient"

const PAGE_URL = "https://www.njdrive50.com"
const OG_IMAGE_URL = `${PAGE_URL}/og-image.png`
const GOOGLE_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.njdrive50.app"

const metaTitle =
  "NJ Teen Driving Log App & Hours Tracker | NJDrive50"

const metaDescription =
  "Track New Jersey supervised driving hours, day and night totals, and permit milestones with NJDrive50, the teen driving log app for Android."

export const metadata: Metadata = {
  title: { absolute: metaTitle },
  description: metaDescription,
  keywords: [
    "NJDrive50",
    "NJ teen driving log app",
    "teen driving log app",
    "supervised driving hours tracker",
    "New Jersey driving log",
    "NJ supervised driving hours",
    "NJ teen driving requirements",
    "NJ driving log app",
    "track driving hours NJ",
    "night driving hours NJ",
    "NJ road test requirements",
    "New Jersey learner permit rules",
    "BA-CSD form",
    "NJ probationary license",
  ],
  authors: [{ name: "NJDrive50" }],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    type: "website",
    siteName: "NJDrive50",
    url: PAGE_URL,
    title: metaTitle,
    description: metaDescription,
    locale: "en_US",
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "NJDrive50 New Jersey teen driving log app",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: metaTitle,
    description: metaDescription,
    images: [
      {
        url: OG_IMAGE_URL,
        alt: "NJDrive50 New Jersey teen driving log app",
      },
    ],
  },
}

const faqs = [
  {
    question: "How many supervised driving hours are required in NJ?",
    answer:
      "For drivers under 21 with eligible permits issued on or after February 1, 2025, New Jersey requires at least 50 hours of supervised driving, including 10 hours during darkness, before a probationary license can be issued. Confirm current requirements directly with NJMVC.",
  },
  {
    question: "How many night driving hours are required in NJ?",
    answer:
      "For drivers under 21 with eligible permits issued on or after February 1, 2025, New Jersey requires at least 10 hours during darkness as part of the supervised driving requirement. Confirm current requirements directly with NJMVC.",
  },
  {
    question: "Who can supervise a teen driver in New Jersey?",
    answer:
      "New Jersey permit rules identify eligibility requirements for a supervising driver, including age and licensing experience requirements. A licensed driving-school instructor may also qualify. Confirm the current rules with NJMVC before driving.",
  },
  {
    question: "Do I have to submit my driving log to NJMVC?",
    answer:
      "NJMVC requires a signed Certification of Supervised Driving, Form BA-CSD, when applicable. Your personal driving-log records can help you organize the information needed to complete the form. Confirm current documentation requirements directly with NJMVC.",
  },
  {
    question: "How long do I have to wait before the NJ road test?",
    answer:
      "Drivers under 21 generally must satisfy the applicable permit waiting period before taking the NJ road test. NJDrive50 is designed to help families organize a permit issue date and related milestones, but NJMVC determines final eligibility.",
  },
  {
    question: "How can I track driving hours in NJ?",
    answer:
      "Keep a record of each supervised drive, including the date, duration, and any details your family needs. NJDrive50 is designed to organize logged driving time, daytime and nighttime progress, and permit milestones in one place.",
  },
  {
    question: "Will NJDrive50 work on Android?",
    answer:
      "Yes. NJDrive50 is available for Android on Google Play in the United States. Use the Google Play download buttons on this page to view the listing and check compatibility with your device. Premium features require a subscription purchased inside the Android app.",
  },
  {
    question: "What are the NJDrive50 subscription options?",
    answer:
      "NJDrive50 offers $4.99 monthly and $29.99 yearly subscriptions through Google Play inside the Android app. Eligible new subscribers may receive a 7-day free trial on either plan. If a trial is offered, the selected plan is billed when the trial ends unless you cancel first. Subscriptions renew monthly or yearly until canceled through Google Play. Google Play displays your eligible offer, final price, billing period, and cancellation terms before you subscribe. This website does not process payments. Uninstalling the app does not cancel your subscription.",
  },
  {
    question: "How does the ZyroPro launch promotion work?",
    answer:
      "The promotion and claim form are not open yet. Start and end dates will be posted on the ZyroPro Promotion Terms page before claims open. Once it opens, the first 50 eligible yearly NJDrive50 subscribers whose first $29.99 annual payment succeeds during the promotion can claim one free ZyroPro magnetic phone holder, subject to claim approval. Submit a claim after any applicable free trial ends and the first annual payment succeeds. NJDrive50 manually reviews claims to confirm eligibility. A trial signup alone does not reserve a gift. Black or silver is randomly selected; recipients cannot choose a color. Monthly plans do not qualify. U.S. residents 18+ only. One per eligible order and household. NJDrive50 offers and fulfills the promotion, not Google Play. Read the promotion terms for full eligibility and claim details.",
  },
]

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${PAGE_URL}#organization`,
      name: "NJDrive50",
      url: PAGE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${PAGE_URL}/njdrive50Logo6.png`,
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${PAGE_URL}#softwareapp`,
      name: "NJDrive50",
      url: PAGE_URL,
      downloadUrl: GOOGLE_PLAY_URL,
      installUrl: GOOGLE_PLAY_URL,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Android",
      description: metaDescription,
      image: OG_IMAGE_URL,
      areaServed: {
        "@type": "State",
        name: "New Jersey",
      },
      audience: {
        "@type": "PeopleAudience",
        audienceType: "New Jersey parents and teen drivers",
      },
      publisher: {
        "@id": `${PAGE_URL}#organization`,
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${PAGE_URL}#faq`,
      mainEntity: faqs.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: {
          "@type": "Answer",
          text: answer,
        },
      })),
    },
    {
      "@type": "WebSite",
      "@id": `${PAGE_URL}#website`,
      name: "NJDrive50",
      url: PAGE_URL,
      description: metaDescription,
      inLanguage: "en-US",
      publisher: {
        "@id": `${PAGE_URL}#organization`,
      },
    },
    {
      "@type": "WebPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: metaTitle,
      description: metaDescription,
      inLanguage: "en-US",
      isPartOf: {
        "@id": `${PAGE_URL}#website`,
      },
      about: {
        "@id": `${PAGE_URL}#softwareapp`,
      },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: OG_IMAGE_URL,
      },
    },
  ],
}

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <LandingPageClient faqs={faqs} />
    </>
  )
}
