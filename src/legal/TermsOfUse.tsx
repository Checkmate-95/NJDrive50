import { useNav } from "../state/navStore"

export default function TermsOfUse() {
  const { goBack, setScreen } = useNav()
  return (
    <main className="min-h-screen bg-[#F7F9FC] px-4 py-6 pb-24 text-[#08194A]">
      <article className="relative mx-auto w-full max-w-3xl rounded-2xl border border-[#08194A]/10 bg-white px-4 py-5 shadow-sm sm:px-6">
        <button type="button" onClick={() => goBack()} aria-label="Close legal page" className="absolute right-4 top-4 rounded-lg px-3 py-2 text-xl font-bold">&#215;</button>
        <h1 className="mb-2 pr-12 text-2xl font-extrabold">NJDrive50 - Terms of Use</h1>
        <p className="mb-5 text-sm text-[#08194A]/65">Last updated: October 30, 2026 | Organic Brands LLC</p>
        <section className="mt-6" aria-labelledby="legal-1">
          <h2 id="legal-1" className="mb-2 text-xl font-semibold">1. Acceptance and operator</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Organic Brands LLC operates NJDrive50. By using the app or related services, you agree to these Terms of Use. If you do not agree, stop using the service. Our Privacy Policy explains how we handle information; using the service does not waive any privacy rights provided by applicable law.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-2">
          <h2 id="legal-2" className="mb-2 text-xl font-semibold">2. Purpose and supervision</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">NJDrive50 helps teen drivers and supervising adults organize supervised driving records, day/night hours, and road-test preparation. It is not affiliated with the New Jersey Motor Vehicle Commission (MVC) or any government agency. The app does not determine licensing eligibility, certify that a drive met legal supervision requirements, or guarantee acceptance of an export or form.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Permit holders must drive with an eligible supervising driver and follow current MVC requirements and traffic laws. The driver and supervising adult remain responsible for lawful driving, supervision, and checking official requirements.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-3">
          <h2 id="legal-3" className="mb-2 text-xl font-semibold">3. Safe use and accurate records</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Set up or review the app while safely parked. Do not operate or look at the app while driving, and do not let it distract the supervising driver. If a passenger handles the app, that must not interfere with supervision or safety.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Provide accurate account, profile, and drive information, protect your login, and review records before relying on them or submitting official paperwork. Do not falsify driving hours, misuse the service, or interfere with its operation.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-4">
          <h2 id="legal-4" className="mb-2 text-xl font-semibold">4. Recording and estimates</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Distance, duration, routes, and day/night classifications depend on device location, timing, permissions, and calculations. GPS reception, battery settings, pauses, device restarts, and operating-system interruptions may affect results or require recovery. Check saved records and keep any supporting records you need.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Recording can continue while the app is minimized or the screen is locked. Swiping away the app does not necessarily stop an active recording. Use Stop Drive to end it. Verification labels describe app checks and do not constitute government certification or proof of lawful supervision.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-5">
          <h2 id="legal-5" className="mb-2 text-xl font-semibold">5. Subscription access and Google Play billing</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">NJDrive50 is free to download. Premium features require an active entitlement, such as an eligible monthly or yearly subscription, trial, or promotional grant. Sign-in, legal pages, help, settings, and account/data deletion controls remain accessible without a premium subscription.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Subscription purchases, when available for your app release and account, are processed through Google Play. The app and Google Play checkout display the available plan, price, billing period, eligible trial or offer, and renewal terms before purchase. Do not assume a trial is available merely because one was advertised; eligibility depends on the offer shown to your account.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Subscriptions renew automatically unless canceled before renewal. If a free trial applies, payment begins when the trial ends unless you cancel first. Manage or cancel through Google Play: Profile, Payments &amp; subscriptions, Subscriptions, NJDrive50. Access generally continues through the paid period or as shown by Google Play.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Uninstalling NJDrive50, deleting app data, or deleting your NJDrive50 account does not cancel a subscription. Refunds and billing requests are subject to Google Play policies and applicable law. We do not process subscription payments on this website. Restore purchases can be used to check an existing entitlement.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-6">
          <h2 id="legal-6" className="mb-2 text-xl font-semibold">6. ZyroPro yearly-plan promotion</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">The ZyroPro dashboard-mount launch promotion is a separate, limited offer governed by the published ZyroPro Promotion Terms. Those terms currently describe the promotion as coming soon, with claims closed until its start and end dates are published. Buying a subscription or starting a trial alone does not reserve a mount or guarantee eligibility.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">When the promotion opens, the first 50 valid eligible claims received during its published period, subject to manual verification, may qualify for one mount. The current promotion terms require a U.S. legal resident age 18 or older, an eligible paid Google Play yearly subscription, completion of any applicable trial, and successful processing of the $29.99 yearly payment before claiming. Monthly subscriptions are not eligible.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">The promotion terms control claim limits, receipt order, verification, shipping, refunds, and other conditions. They currently limit fulfillment to one mount per person, qualifying yearly transaction, email address, shipping address, and household, with standard U.S. shipping at no additional charge. The mount is not a recurring subscription benefit. Organic Brands LLC administers and fulfills the promotion; Google Play does not sponsor or fulfill it.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Review the promotion terms and status before making a purchase decision. Turning off renewal does not by itself invalidate an otherwise eligible paid yearly period; refund and reversal conditions are addressed in the promotion terms.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-7">
          <h2 id="legal-7" className="mb-2 text-xl font-semibold">7. Informational and AI content</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Practice tests, checklists, rules summaries, and AI Helper answers are study and organizational aids. They can be incomplete, outdated, or incorrect. They are not legal advice, driving instruction, or an official MVC determination. Check requirements directly with the MVC.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Submitted AI questions are processed by an external AI service as described in the Privacy Policy. Do not include sensitive personal information in questions. Do not use AI Helper while driving.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-8">
          <h2 id="legal-8" className="mb-2 text-xl font-semibold">8. Account and data deletion</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Use Settings, Delete My Data to remove selected categories, or Settings, Delete Account to request permanent account deletion. Stop an unfinished drive first and complete the confirmation steps. Check for any error and retry if deletion is not confirmed.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">You may request deletion without reinstalling the app by emailing support@njdrive50.com from the account email address. Specify whether you want account deletion or selected-data deletion. We may verify ownership before acting. Do not send your password.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Separate promotion claims and records held by service providers may need to be identified for review through support. Exported or shared copies outside the app and copies on other devices are not automatically erased by the app controls. The Privacy Policy describes retention and deletion practices. Deleting an account does not cancel Google Play billing.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-9">
          <h2 id="legal-9" className="mb-2 text-xl font-semibold">9. Intellectual property</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">The NJDrive50 name, branding, software, and content are owned by or licensed to Organic Brands LLC, subject to third-party rights and applicable licenses. You may use the service for its intended purpose. Do not copy, redistribute, or misuse protected material without permission, except as permitted by law or applicable licenses.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-10">
          <h2 id="legal-10" className="mb-2 text-xl font-semibold">10. Availability and disclaimers</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">To the extent permitted by law, NJDrive50 is provided as is and as available, without warranties of accuracy, uninterrupted availability, fitness for a particular purpose, or acceptance by any government authority. Features and services may change or become unavailable. Nothing in these terms excludes any warranty or right that cannot lawfully be excluded.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-11">
          <h2 id="legal-11" className="mb-2 text-xl font-semibold">11. Limitation of liability</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">To the fullest extent permitted by law, Organic Brands LLC and its officers, employees, contractors, and service providers are not liable for indirect, incidental, special, consequential, or punitive damages, or losses arising from inaccurate or missing records, interrupted tracking, misuse, or reliance on app content. Nothing in these terms excludes or limits liability that cannot lawfully be excluded or limited.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-12">
          <h2 id="legal-12" className="mb-2 text-xl font-semibold">12. Suspension and ending use</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">We may suspend or end access for violations of these terms, misuse, fraud, security reasons, or legal requirements. You may stop using NJDrive50 at any time. Cancel subscriptions separately in Google Play and use the deletion controls or support process if you want account or data deletion.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-13">
          <h2 id="legal-13" className="mb-2 text-xl font-semibold">13. Governing law, changes, and contact</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">These terms are governed by New Jersey law, without regard to its conflict-of-law rules, subject to rights that cannot be waived under applicable law. We may update the terms and will post a revised date and provide additional notice where required. For questions, contact Organic Brands LLC at support@njdrive50.com.</p>
        </section>
        <nav aria-label="Legal and support links" className="mt-6 flex flex-col gap-3 border-t border-[#08194A]/15 pt-4 text-sm font-semibold">
          <button type="button" onClick={() => setScreen("deleteData")} className="text-left underline underline-offset-2">Delete My Data</button>
          <button type="button" onClick={() => setScreen("deleteAccount")} className="text-left underline underline-offset-2">Delete Account</button>
          <button type="button" onClick={() => setScreen("privacy")} className="text-left underline underline-offset-2">Privacy Policy</button>
          <a href="https://www.njdrive50.com/zyropro-promotion-terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">ZyroPro Promotion Terms</a>
          <a href="mailto:support@njdrive50.com?subject=NJDrive50%20account%20deletion%20request" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Email an account deletion request</a>
          <a href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Manage Google Play subscriptions</a>
        </nav>
      </article>
    </main>
  )
}
