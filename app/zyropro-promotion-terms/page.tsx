import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"

const SPONSOR_LEGAL_NAME = "Organic Brands LLC"
const SUPPORT_EMAIL = "support@njdrive50.com"

// This is the document update date, not the promotion start date.
// Publish the promotion start/end dates, time zone, and claim deadline before launch.
// Claim ranking must use verified first annual payment times, not claim receipt times.
const LAST_UPDATED = "December 7, 2026"

const MAX_GIFTS = 50
const YEARLY_PRICE = "$29.99"
const VERIFICATION_RESPONSE_DAYS = 7
const RETENTION_DAYS = 90

const PAGE_URL = "https://www.njdrive50.com/zyropro-promotion-terms"
const PAGE_TITLE = "ZyroPro Launch Promotion Terms | NJDrive50"
const PAGE_DESCRIPTION =
  "Terms for the NJDrive50 ZyroPro magnetic phone holder launch promotion for eligible yearly subscribers. Coming soon; claims are not open yet."

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    url: PAGE_URL,
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
  },
}

const linkClasses =
  "font-semibold text-[#0A1E5E] underline underline-offset-2 hover:text-[#08194A]"

const supportLink = (
  <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClasses}>
    {SUPPORT_EMAIL}
  </a>
)

type TermSection = {
  title: string
  paragraphs: ReactNode[]
}

const sections: TermSection[] = [
  {
    title: "Sponsor and contact",
    paragraphs: [
      <>
        The NJDrive50 ZyroPro Phone Holder Launch Promotion (the
        “Promotion”) is sponsored, offered, and fulfilled by{" "}
        {SPONSOR_LEGAL_NAME}, doing business as NJDrive50 (“NJDrive50,” “we,”
        “us,” or “our”).
      </>,
      <>
        For questions about the Promotion or a claim, contact {supportLink}.
        Please include the email address and Google Play Order ID used with
        your claim.
      </>,
    ],
  },
  {
    title: "Google Play is not a sponsor",
    paragraphs: [
      <>
        Google Play is not a sponsor of this Promotion and does not administer,
        fulfill, or ship the promotional item. Google Play processes NJDrive50
        subscription purchases under its own terms and policies. Questions
        about the Promotion must be directed to NJDrive50, not Google.
      </>,
    ],
  },
  {
    title: "Promotion status and Promotion Period",
    paragraphs: [
      <>
        The Promotion is coming soon and is not open yet. NJDrive50 is not
        accepting claims, and no claim submitted before the Promotion opens
        will be eligible.
      </>,
      <>
        NJDrive50 will publish the start date and end date of the Promotion
        together with the applicable time zone and a separate claim deadline on
        this page before the Promotion opens. The published start and end dates
        define the “Promotion Period.” Only a first qualifying annual payment
        successfully processed during that period can qualify. The offer is
        limited to the first {MAX_GIFTS} eligible paid yearly subscribers,
        ranked as described below. A trial signup alone does not reserve a gift.
      </>,
      <>
        After the Promotion Period ends, no new annual payments qualify.
        Eligible subscribers must submit their complete claims by the published
        claim deadline. NJDrive50 will stop accepting claims after that deadline.
        If all {MAX_GIFTS} gift places are allocated earlier, NJDrive50 will
        display a notice that the offer is fully allocated; eligible subscribers
        may still submit their claims until the published claim deadline.
      </>,
    ],
  },
  {
    title: "Eligibility",
    paragraphs: [
      <>
        To be eligible, a claimant must: (a) be a legal resident of the United
        States and at least 18 years old at the time of claim; (b) hold an
        eligible NJDrive50 yearly subscription purchased through Google Play,
        with its first successful annual payment occurring during the Promotion
        Period; and (c) provide a valid, deliverable U.S. shipping address.
        Annual renewal payments do not qualify as first annual payments.
      </>,
      <>
        Employees, contractors, officers, directors, and agents of{" "}
        {SPONSOR_LEGAL_NAME}, and their immediate family and household members,
        are not eligible.
      </>,
      <>
        No payment is required to download NJDrive50. Premium access is
        offered through a Google Play subscription, and eligible new
        subscribers may receive a free trial. Eligibility for this Promotion
        requires an eligible paid NJDrive50 yearly subscription and compliance
        with these Terms. The Promotion is void where prohibited by law.
      </>,
    ],
  },
  {
    title: "How to qualify and claim",
    paragraphs: [
      <>
        Once the Promotion is open, to qualify an eligible person must: (a)
        hold an active eligible NJDrive50 yearly subscription purchased through
        Google Play; (b) complete any applicable free trial; (c) have the{" "}
        first {YEARLY_PRICE} yearly subscription payment successfully processed
        during the Promotion Period; and (d) submit a complete and valid claim
        through the official{" "}
        <Link href="/claim-zyropro" className={linkClasses}>
          NJDrive50 ZyroPro claim page
        </Link>{" "}
        by the published claim deadline, including the required attestation of
        U.S. legal residency, age, and subscription ownership. Qualification is
        subject to the {MAX_GIFTS}-gift limit and verification described below.
      </>,
      <>
        Monthly NJDrive50 subscriptions are not eligible for this Promotion,
        including monthly subscriptions in a free trial.
      </>,
      <>
        A claim is not eligible merely because a person starts a trial, starts
        checkout, subscribes, or submits a claim. Incomplete or inaccurate
        claims are not eligible.
      </>,
    ],
  },
  {
    title: `First ${MAX_GIFTS} eligible paid yearly subscribers`,
    paragraphs: [
      <>
        Subject to verification, the first {MAX_GIFTS} eligible yearly
        subscribers whose first qualifying annual payment succeeds during the
        Promotion Period qualify for one ZyroPro magnetic phone holder each.
        Order is determined by the successful payment time verified against
        Google Play purchase records. It is not determined by claim submission
        time, device time, trial start time, or checkout start time. For identical
        verified payment times, the Google Play Order ID is used in ascending
        alphanumeric order as a tie-breaker.
      </>,
      <>
        Receiving a gift requires a complete claim by the published claim
        deadline and approval after verification. A trial signup, incomplete
        checkout, or claim without a qualifying paid subscription does not
        reserve a gift. Duplicate, fraudulent, or otherwise ineligible purchases
        do not occupy gift places. If an earlier qualifying subscriber fails to
        submit a complete claim by the deadline, is disqualified, or has the
        qualifying payment refunded or reversed before shipment, NJDrive50 may
        offer that place to the next eligible paid yearly subscriber in verified
        payment order who submitted a complete claim by the deadline. No more
        than {MAX_GIFTS} gifts will be fulfilled.
      </>,
    ],
  },
  {
    title: "Claim limits",
    paragraphs: [
      <>
        Limit one ZyroPro magnetic phone holder per person, qualifying paid Google
        Play yearly subscription transaction, email address, shipping address,
        and household. NJDrive50 may reject claims that attempt to evade this
        limit or otherwise abuse the Promotion.
      </>,
    ],
  },
  {
    title: "Promotional item",
    paragraphs: [
      <>
        Each approved qualifying claimant receives one ZyroPro magnetic phone
        holder, not a two-pack, at no additional charge, including standard U.S.
        shipping. The color is randomly selected from black or silver.
        Claimants cannot choose a color, and rose gold is not included in this
        Promotion. This is a limited launch gift, not part of the NJDrive50
        subscription service or any recurring subscription benefit.
      </>,
      <>
        The promotional item has no cash value, is not redeemable for cash or
        account credit, and may not be sold, transferred, or exchanged. If the
        ZyroPro magnetic phone holder becomes unavailable, NJDrive50 may substitute
        an item of equal or greater retail value, except where prohibited by
        law.
      </>,
    ],
  },
  {
    title: "Shipping and fulfillment",
    paragraphs: [
      <>
        NJDrive50 ships qualifying items only to the verified U.S. shipping
        address provided with the claim and will contact qualifying claimants
        at the email address provided with the claim. Delivery timing is an
        estimate only and may vary based on verification, inventory, carrier
        conditions, and other factors outside NJDrive50’s reasonable control.
      </>,
      <>
        Claimants are responsible for providing an accurate, deliverable
        address. Except as required by applicable law, NJDrive50 is not
        responsible for shipments that are lost, late, misdirected,
        undeliverable, stolen, or damaged after delivery to the carrier, or
        for failed delivery caused by an incorrect or incomplete address.
      </>,
    ],
  },
  {
    title: "Refunds, chargebacks, and cancellations",
    paragraphs: [
      <>
        NJDrive50 subscriptions are billed and managed through Google Play.
        Cancellation, refund, and billing matters for the subscription are
        subject to the subscription terms presented at purchase, applicable
        law, and Google Play’s applicable policies and purchase-management
        processes.
      </>,
      <>
        Turning off auto-renewal does not by itself affect eligibility, because
        the paid yearly period remains active. However, if the qualifying
        yearly payment is refunded, reversed, charged back, or fails before
        the promotional item ships, the claim is void and NJDrive50 may cancel
        fulfillment.
      </>,
      <>
        If a refund, reversal, or chargeback of the qualifying payment occurs
        after the item ships, the claimant is not required to return the item,
        and receipt of the item does not create any cash refund, account-credit,
        or exchange right.
      </>,
      <>
        NJDrive50 may reasonably delay approval or shipment while it confirms
        payment status. Nothing in these Terms limits any non-waivable consumer
        rights under applicable law.
      </>,
    ],
  },
  {
    title: "Verification and disqualification",
    paragraphs: [
      <>
        NJDrive50 manually reviews claims and may verify the Google Play Order
        ID, subscription status, any applicable trial period, successful
        payment, refund or reversal status, identity, residency, shipping
        address, duplicate submissions, and compliance with these Terms.
        NJDrive50 may request reasonable verification information by email;
        failure to respond within {VERIFICATION_RESPONSE_DAYS} days of the
        request may result in disqualification.
      </>,
      <>
        NJDrive50 may disqualify anyone who tampers with the claim process,
        uses automated or deceptive methods, submits false or misleading
        information, attempts multiple claims in violation of these Terms, or
        otherwise interferes with the fair operation of the Promotion.
        NJDrive50’s decisions regarding claim validity, eligibility,
        verification, payment order, and fulfillment are final to the extent
        permitted by law.
      </>,
    ],
  },
  {
    title: "Privacy and data retention",
    paragraphs: [
      <>
        NJDrive50 uses information submitted with a claim, including name,
        email address, Google Play Order ID, and shipping address, to
        administer and verify the Promotion, communicate about a claim, prevent
        fraud, and fulfill approved shipments. This information is handled
        under the{" "}
        <Link href="/privacy" className={linkClasses}>
          NJDrive50 Privacy Policy
        </Link>
        .
      </>,
      <>
        Claim records and related verification information will be deleted or
        de-identified within {RETENTION_DAYS} days after the Promotion ends or
        fulfillment is completed, whichever occurs later, unless a longer
        period is reasonably necessary to resolve a dispute, prevent fraud,
        comply with law, enforce these Terms, or meet accounting and
        recordkeeping obligations.
      </>,
    ],
  },
  {
    title: "Changes, suspension, or termination",
    paragraphs: [
      <>
        NJDrive50 may modify, suspend, or terminate the Promotion if fraud,
        technical failure, legal requirements, or circumstances beyond its
        reasonable control impair the administration, security, fairness, or
        proper operation of the Promotion. NJDrive50 will not apply a material
        change retroactively to a claim that has already qualified, except
        where necessary to comply with law, address fraud, or correct an error.
        Changes, including the Promotion Period dates once set, will be posted
        on this page with an updated date.
      </>,
    ],
  },
  {
    title: "Limitation of liability",
    paragraphs: [
      <>
        To the fullest extent permitted by law, {SPONSOR_LEGAL_NAME} and its
        officers, directors, employees, contractors, affiliates, suppliers,
        and agents are not liable for indirect, incidental, special,
        consequential, or punitive damages arising from or related to the
        Promotion, the claim process, shipping, or use of the promotional item.
        Nothing in these Terms excludes or limits liability that cannot be
        excluded or limited under applicable law.
      </>,
    ],
  },
  {
    title: "Non-affiliation and brand ownership",
    paragraphs: [
      <>
        NJDrive50 is an independent organizational tool. NJDrive50 is not
        affiliated with, endorsed by, or sponsored by the New Jersey Motor
        Vehicle Commission or any government agency.
      </>,
      <>ZyroPro is a brand of {SPONSOR_LEGAL_NAME}.</>,
      <>Google Play is a trademark of Google LLC.</>,
    ],
  },
  {
    title: "Governing law",
    paragraphs: [
      <>
        These Terms are governed by the laws of the State of New Jersey,
        without regard to its conflict-of-law principles. By submitting a
        claim, you agree to these Terms.
      </>,
    ],
  },
]

export default function ZyroProPromotionTermsPage() {
  return (
    <main className="min-h-screen bg-[#F7F9FC] px-4 py-10 text-[#08194A] sm:py-14">
      <div className="mx-auto w-full max-w-3xl">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-lg text-sm font-bold text-[#0A1E5E] underline underline-offset-4 transition hover:text-[#08194A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F9FC]"
        >
          ← Back to NJDrive50
        </Link>

        <article className="mt-5 rounded-3xl border border-[#08194A]/10 bg-white px-5 py-7 shadow-[0_12px_32px_rgba(8,25,74,0.08)] sm:px-10 sm:py-10">
          <header className="border-b border-[#08194A]/10 pb-6">
            <div className="inline-flex rounded-full bg-[#F9C80E] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#08194A]">
              Coming soon
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
              NJDrive50 ZyroPro Phone Holder Launch Promotion
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#08194A]/60">
              Last updated: {LAST_UPDATED}
            </p>

            <div className="mt-5 rounded-2xl border border-[#08194A]/10 bg-[#F7F9FC] px-4 py-4 text-sm leading-6 text-[#08194A]/80">
              <span className="font-bold text-[#08194A]">Quick summary:</span>{" "}
              This promotion is not open yet, and NJDrive50 is not accepting
              claims. Start and end dates will be published on this page before
              launch, together with a claim deadline. When it opens, the first{" "}
              {MAX_GIFTS} eligible yearly subscribers whose first {YEARLY_PRICE}
              {" "}annual payment succeeds during the Promotion Period qualify
              for one free ZyroPro magnetic phone holder, subject to an approved
              claim submitted by the deadline. Black or silver is randomly
              selected; no color choice. Standard U.S. shipping is included.
              U.S. legal residents age 18+ only. A trial signup alone does not
              reserve a gift. Monthly subscriptions do not qualify. Google Play
              is not a sponsor of this Promotion.
            </div>
          </header>

          <div className="mt-8 space-y-8 text-base leading-7 text-[#08194A]/80">
            {sections.map((section, index) => (
              <section key={section.title} aria-labelledby={`term-${index + 1}`}>
                <h2
                  id={`term-${index + 1}`}
                  className="text-xl font-extrabold text-[#08194A]"
                >
                  {index + 1}. {section.title}
                </h2>

                {section.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex} className="mt-3">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </article>

        <section className="mt-6 rounded-2xl bg-[#08194A] px-5 py-5 text-white shadow-[0_12px_32px_rgba(8,25,74,0.16)] sm:px-6">
          <h2 className="text-lg font-extrabold">Claims are not open yet</h2>

          <p className="mt-2 text-sm leading-7 text-white/70">
            The start and end dates will be posted on this page before
            NJDrive50 accepts any claims. Questions? Contact{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-[#F9C80E] underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>

        <p className="mt-8 text-center text-xs leading-6 text-[#08194A]/50">
          Last updated: {LAST_UPDATED}
        </p>
      </div>
    </main>
  )
}