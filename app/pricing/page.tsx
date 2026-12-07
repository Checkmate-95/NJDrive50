import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.njdrive50.app"
const MANAGE_URL = "https://play.google.com/store/account/subscriptions"
const TERMS_URL = "/zyropro-promotion-terms"
const CLAIM_URL = "/claim-zyropro"

// Keep ZYROPRO_PROMO_OPEN=false until the claim form/API and promotion terms
// have been checked. Use the same setting for the claim API. Redeploy after
// changing this build-time value, including when the promotion ends.
const PROMO_OPEN = process.env.ZYROPRO_PROMO_OPEN === "true"

export const metadata: Metadata = {
  title: "Pricing | NJDrive50",
  description:
    "NJDrive50 plans: $4.99 monthly or $29.99 yearly through Google Play. Eligible new subscribers may receive a 7-day trial. See yearly launch promotion terms.",
  alternates: { canonical: "https://www.njdrive50.com/pricing" },
}

const plans = [
  {
    name: "Monthly",
    price: "$4.99",
    period: "per month",
    badge: "Flexible",
    featured: false,
    details:
      "Eligible new subscribers may receive a 7-day free trial. If offered, $4.99 is billed when the trial ends unless you cancel first. Without a trial, payment is due when you subscribe. Renews monthly until canceled through Google Play.",
    features: [
      "Track supervised driving hours",
      "Keep day and night hours organized",
      "Review permit milestones",
      "Manage your driving log",
    ],
  },
  {
    name: "Yearly",
    price: "$29.99",
    period: "per year",
    badge: "Best value",
    featured: true,
    details:
      "Eligible new subscribers may receive a 7-day free trial. If offered, $29.99 is billed when the trial ends unless you cancel first. Without a trial, payment is due when you subscribe. Renews yearly until canceled through Google Play.",
    features: [
      "Everything in the monthly plan",
      "One year of premium access",
      "Parent and teen progress tools",
      PROMO_OPEN
        ? "Eligible for the limited ZyroPro promotion"
        : "Upcoming ZyroPro gift offer; eligibility terms apply",
    ],
  },
]

const faqs = [
  {
    question: "Can I pay on this website?",
    answer:
      "No. Subscriptions are purchased and managed through Google Play inside the Android app. Google Play shows the final price and any eligible offer before you subscribe.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "Eligible new subscribers may receive a 7-day free trial on either plan. Availability depends on the offer shown to your Google Play account. Cancel before an applicable trial ends to avoid the first subscription charge.",
  },
  {
    question: "Does uninstalling cancel my subscription?",
    answer:
      "No. Manage or cancel your subscription in Google Play. Uninstalling the app does not cancel billing.",
  },
  {
    question: "How does the ZyroPro promotion work?",
    answer: `${
      PROMO_OPEN
        ? "The promotion is open."
        : "The promotion is not open yet, and the start and end dates will be posted on the promotion terms page before claims open."
    } The first 50 eligible yearly NJDrive50 subscribers whose first $29.99 annual payment succeeds during the promotion can claim one free ZyroPro magnetic phone holder, subject to claim approval. Submit your claim after any applicable free trial ends and your first annual payment succeeds. NJDrive50 manually reviews claims to confirm eligibility. A trial signup alone does not reserve a gift. Black or silver is randomly selected; recipients cannot choose a color. Monthly subscriptions do not qualify. U.S. residents 18+ only. One per eligible order and household. NJDrive50 offers and fulfills the promotion, not Google Play. Read the full promotion terms for dates and eligibility rules.`,
  },
]

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#F7F9FC] px-4 py-6 text-[#08194A] sm:py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-[28px] bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.07)] sm:p-7">
          <Link
            href="/"
            className="text-sm font-bold underline underline-offset-4"
          >
            ← Back to NJDrive50
          </Link>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#08194A]/50">
            Pricing
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Simple NJDrive50 subscription options
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#08194A]/70 sm:text-base">
            Choose monthly or yearly premium access in the Android app. Google
            Play handles subscriptions, renewals, and cancellations. This website
            does not process payments.
          </p>
          <p className="mt-3 max-w-3xl text-xs leading-6 text-[#08194A]/60">
            Eligible new subscribers may receive a 7-day free trial on either
            plan. Google Play shows your eligible offer and billing terms before
            you subscribe.
          </p>
        </header>

        <div className="flex flex-col gap-4 rounded-2xl border border-[#38BDF8]/30 bg-[#EAF8FF] px-5 py-4 text-sm leading-6 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong>NJDrive50 is available on Google Play.</strong> Download the
            Android app, then choose your subscription inside the app.
          </p>
          <a
            href={PLAY_URL}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl bg-[#08194A] px-5 py-3 text-center text-sm font-extrabold text-white transition hover:bg-[#142D66] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] focus-visible:ring-offset-2"
          >
            Get it on Google Play
          </a>
        </div>

        <section
          aria-label="Subscription plans"
          className="grid gap-5 lg:grid-cols-2"
        >
          {plans.map((plan) => (
            <article
              key={plan.name}
              className={`flex flex-col rounded-[28px] border p-6 shadow-[0_16px_40px_rgba(8,25,74,0.09)] ${
                plan.featured
                  ? "border-[#08194A] bg-[#08194A] text-white"
                  : "border-[#08194A]/10 bg-white"
              }`}
            >
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] ${
                  plan.featured
                    ? "bg-[#F9C80E] text-[#08194A]"
                    : "bg-[#EEF3FA] text-[#08194A]"
                }`}
              >
                {plan.badge}
              </span>
              <h2 className="mt-4 text-2xl font-extrabold">{plan.name}</h2>
              <p className="mt-3 text-4xl font-extrabold">
                {plan.price}{" "}
                <span className="text-sm font-medium opacity-70">
                  {plan.period}
                </span>
              </p>
              <p className="mt-4 text-sm leading-6 opacity-75">
                {plan.details}
              </p>
              {plan.name === "Monthly" && (
                <p className="mt-2 text-xs font-semibold opacity-70">
                  Monthly plans do not qualify for the ZyroPro promotion.
                </p>
              )}
              <ul className="mt-6 flex-1 space-y-3 border-t border-current/10 pt-5 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-3">
                    <span aria-hidden="true">✓</span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <a
                  href={PLAY_URL}
                  className={`mt-7 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl px-5 py-3 text-center text-sm font-extrabold transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 ${
                    plan.featured
                      ? "bg-[#F9C80E] text-[#08194A]"
                      : "bg-[#08194A] text-white"
                  }`}
                >
                  Get the app to subscribe
              </a>
            </article>
          ))}
        </section>

        <section className="overflow-hidden rounded-[28px] bg-[#08194A] text-white shadow-[0_16px_40px_rgba(8,25,74,0.2)]">
          <div className="p-6 sm:p-8">
            <p
              role="status"
              aria-live="polite"
              aria-label={`Yearly launch promotion status: ${PROMO_OPEN ? "Open" : "Coming soon"}`}
              className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#F9C80E]"
            >
              Yearly launch promotion · {PROMO_OPEN ? "Open" : "Coming soon"}
            </p>
            <h2 className="mt-3 text-2xl font-extrabold text-[#F9C80E] sm:text-3xl">
              {PROMO_OPEN
                ? "Free ZyroPro phone holder for the first 50 eligible yearly subscribers"
                : "Coming soon: a free ZyroPro phone holder"}
            </h2>
            {!PROMO_OPEN && (
              <p className="mt-3 text-sm font-semibold leading-6 text-white/80">
                Preview of our upcoming gift offer. Claims are not open yet.
              </p>
            )}
            <div className="mt-6 overflow-hidden rounded-2xl border border-white/15 bg-[#020617]">
              <Image
                src="/zyropro-launch-bonus.png"
                alt="NJDrive50 yearly subscriber gift: one ZyroPro magnetic phone holder, black or silver randomly selected. Paid annual subscription and approved claim required; terms apply."
                width={1672}
                height={941}
                sizes="(max-width: 640px) calc(100vw - 80px), (max-width: 1152px) calc(100vw - 96px), 1056px"
                className="h-auto w-full"
              />
            </div>
            <p className="mt-4 text-sm leading-7 text-white/75">
              A free ZyroPro magnetic phone holder for the first 50 eligible
              yearly NJDrive50 subscribers whose first $29.99 annual payment
              succeeds during the promotion. A claim and approval are required.
              Submit your claim after any applicable free trial ends and your
              first annual payment succeeds. Monthly subscriptions do not qualify.
              Each approved recipient receives one phone holder, with black or
              silver randomly selected. Color cannot be chosen.
            </p>
            <p className="mt-3 text-xs leading-6 text-white/60">
              U.S. residents 18+ only. One per eligible order and household.
              Claims are reviewed manually to confirm eligibility. A trial signup
              alone does not reserve a gift. NJDrive50 offers and fulfills the
              promotion, not Google Play.{" "}
              {PROMO_OPEN
                ? "See the terms for dates and complete eligibility rules."
                : "Start and end dates will be posted in the promotion terms before claims open."}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href={TERMS_URL}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#F9C80E] px-5 py-3 text-sm font-extrabold text-[#08194A]"
              >
                Read promotion terms
              </Link>
              {PROMO_OPEN && (
                <Link
                  href={CLAIM_URL}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/25 px-5 py-3 text-sm font-bold text-white"
                >
                  Submit your claim
                </Link>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="rounded-[28px] bg-white p-6">
            <h2 className="text-2xl font-extrabold">
              Common pricing questions
            </h2>
            <div className="mt-5 space-y-5">
              {faqs.map(({ question, answer }) => (
                <div key={question} className="rounded-xl bg-[#F7F9FC] p-4">
                  <h3 className="font-bold">{question}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#08194A]/70">
                    {answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <aside className="self-start rounded-[28px] bg-[#08194A] p-6 text-white lg:sticky lg:top-4">
            <h2 className="text-xl font-extrabold">Manage your plan</h2>
            <p className="mt-3 text-sm leading-6 text-white/70">
              Google Play handles subscription signup, billing, renewals, and
              cancellation. Uninstalling the app does not cancel a subscription.
            </p>
            <a
              href={MANAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-[44px] items-center text-sm font-bold text-[#F9C80E] underline underline-offset-4"
            >
              Manage subscription on Google Play
            </a>
          </aside>
        </section>

        <footer className="rounded-[28px] bg-[#08194A] p-6 text-white">
          <h2 className="text-xl font-extrabold">Legal and data controls</h2>
          <p className="mt-2 text-sm text-white/65">
            Review the terms and privacy policy, or request deletion of your
            account or selected data.
          </p>
          <nav
            aria-label="Legal and account links"
            className="mt-5 grid gap-3 sm:grid-cols-2"
          >
            {[
              { href: "/privacy", label: "Privacy Policy" },
              { href: "/terms", label: "Terms of Use" },
              { href: "/delete-account", label: "Delete Account" },
              { href: "/delete-data", label: "Delete My Data" },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold hover:bg-white/10"
              >
                {link.label} →
              </Link>
            ))}
          </nav>
          <p className="mt-5 text-xs text-white/55">
            NJDrive50 is an organizational tool and is not affiliated with NJMVC.
          </p>
        </footer>
      </div>
    </main>
  )
}