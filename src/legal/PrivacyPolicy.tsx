import { useNav } from "../state/navStore"

export default function PrivacyPolicy() {
  const { goBack, setScreen } = useNav()
  return (
    <main className="min-h-screen bg-[#F7F9FC] px-4 py-6 pb-24 text-[#08194A]">
      <article className="relative mx-auto w-full max-w-3xl rounded-2xl border border-[#08194A]/10 bg-white px-4 py-5 shadow-sm sm:px-6">
        <button type="button" onClick={() => goBack()} aria-label="Close legal page" className="absolute right-4 top-4 rounded-lg px-3 py-2 text-xl font-bold">&#215;</button>
        <h1 className="mb-2 pr-12 text-2xl font-extrabold">NJDrive50 - Privacy Policy</h1>
        <p className="mb-5 text-sm text-[#08194A]/65">Last updated: October 30, 2026 | Organic Brands LLC</p>
        <section className="mt-6" aria-labelledby="legal-1">
          <h2 id="legal-1" className="mb-2 text-xl font-semibold">1. Who we are</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Organic Brands LLC operates NJDrive50, an Android app and related website that help teen drivers and supervising adults organize supervised driving records. This policy explains how we handle information in the app, website, subscriptions, support, and promotions. NJDrive50 is not affiliated with the New Jersey Motor Vehicle Commission (MVC).</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">For privacy questions or requests, email support@njdrive50.com. Please do not send your password, full payment-card details, or unnecessary identity documents.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-2">
          <h2 id="legal-2" className="mb-2 text-xl font-semibold">2. Account, profile, and driving information</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">We process the email address and account identifiers used for sign-in, verification, and account management through Firebase Authentication. Password-based sign-in is handled by Firebase Authentication.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Information you enter may include teen and supervising-adult names, the teen driver&#x27;s date of birth and permit issue date, an optional teen phone number, vehicle details, an optional profile photo, notes, and other profile or driving information. Saved drive information may include timestamps, active duration, pauses, distance, day/night classifications, starting and ending coordinates, route points, weather, and verification or review flags.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Profile and drive information is stored on your device, including app storage and on-device drive records. Firebase services support sign-in and server operations; server-side information is stored where a feature requires it. A saved drive on one device should not be assumed to have a recoverable cloud copy.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-3">
          <h2 id="legal-3" className="mb-2 text-xl font-semibold">3. Location and background drive recording</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">When you start a drive, NJDrive50 uses location and time information to record the route, calculate speed and distance, and estimate day and night driving time using local sunrise and sunset conditions. Precise location improves these features; reduced permissions may limit them.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">An active recording can continue while NJDrive50 is minimized, the screen is locked, or its activity is removed from recent apps. Android displays a recording notification while the foreground recording service is running. Swiping away the app does not necessarily stop recording. Use Stop Drive to end the recording, or pause it using the app controls. Device restarts, permission changes, battery settings, and operating-system interruptions can interrupt recording or require recovery.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">You can manage location permissions in Android settings. Disabling access may prevent recording and location-based features. Location-derived coordinates may also be used for requested route and weather features described below.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-4">
          <h2 id="legal-4" className="mb-2 text-xl font-semibold">4. Routing, maps, and weather</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Google Maps Platform services process location information needed for map and route features. Requests for route-based distance can send starting, ending, and intermediate coordinates through NJDrive50 services to Google. Route results and GPS-based distance are estimates.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">For temperature requests, NJDrive50 rounds latitude and longitude to two decimal places before sending them through our weather endpoint to OpenWeather. These approximate coordinates are still location information. This rounding applies to that weather request and does not mean that drive recording or Google routing uses only approximate location.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-5">
          <h2 id="legal-5" className="mb-2 text-xl font-semibold">5. Subscriptions and RevenueCat</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Google Play processes Android subscription payments. RevenueCat helps manage subscription status and premium access. Subscription processing involves your app user identifier, purchase and transaction identifiers, product and entitlement information, subscription status, and related technical information. NJDrive50 associates the signed-in Firebase user ID with RevenueCat so premium access can be recognized for that account.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">We do not receive or store your full payment-card number through this billing flow. Google Play and RevenueCat handle information under their applicable terms and privacy policies. Deleting the app or your NJDrive50 account does not cancel a Google Play subscription; cancel it separately in Google Play.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-6">
          <h2 id="legal-6" className="mb-2 text-xl font-semibold">6. AI Helper</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">If you submit a question to AI Helper, the question is sent to our configured AI service endpoint and processed using OpenAI to generate an answer. Your question may contain personal information if you type it into the question. Avoid including names, addresses, passwords, payment details, or other sensitive information.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">You can clear the displayed AI question and answer using the Clear control. Clearing that screen does not erase information already transmitted to a server or service provider. Technical request information and service-provider records are subject to their applicable processing and retention practices. Contact us about a privacy request relating to a submitted question.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-7">
          <h2 id="legal-7" className="mb-2 text-xl font-semibold">7. ZyroPro promotion claims</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">When the promotion is open, its claim process collects your name, email address, Google Play Order ID, U.S. shipping address, eligibility attestations, and agreement to the promotion terms. Claim records also include a server receipt timestamp, the terms version, review and fulfillment status, and related administrative information. Duplicate-prevention records use hashed values derived from order, email, and address information; hashing does not make those records anonymous.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">We use claim information to check eligibility and successful yearly payment, review receipt order, prevent duplicate or fraudulent claims, communicate with you, and fulfill approved shipments. Claim details are stored in separate promotion records and sent by email for administrative review and confirmation. Shipping and fulfillment providers receive the information needed to deliver an approved item.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">The promotion terms provide for deleting or de-identifying claim and verification records within 90 days after the promotion ends or fulfillment is completed, whichever is later, unless longer retention is reasonably necessary for disputes, fraud prevention, legal, accounting, or recordkeeping obligations. This schedule includes associated duplicate-prevention and administrative copies as applicable.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Promotion claims are kept separately from app account records. Deleting your app account does not automatically identify and delete a separately submitted claim. Email support@njdrive50.com with the claim reference or claim email address to request review or deletion of promotion information. We may need to verify the request and explain any information that must be retained. Deleting information needed to verify or ship an unfulfilled claim may prevent fulfillment.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-8">
          <h2 id="legal-8" className="mb-2 text-xl font-semibold">8. Service providers, sharing, and technical information</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Service providers used for the features described here include Google Firebase for authentication, backend operations, and cloud storage where used; Google Maps Platform for maps and routing; Google Play and RevenueCat for subscriptions; OpenWeather for weather; OpenAI for submitted AI questions; and website hosting, email, and shipping providers for those services.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Network requests and service operation can involve IP addresses, request times, device or browser information, app or SDK information, and error or security logs. We use technical information to deliver services, troubleshoot failures, limit abuse, and protect the app and website.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">We do not sell your personal information or use it for third-party advertising. Information may be disclosed when required by law, to address fraud or protect rights and safety, or in a business transfer subject to applicable protections. If you export or share a log, the selected destination or recipient receives the information you choose to share.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-9">
          <h2 id="legal-9" className="mb-2 text-xl font-semibold">9. Retention, deletion, and copies</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">On-device profile and drive records generally remain until you delete them or clear the relevant app storage. Server records are retained for the feature and purposes described in this policy, subject to deletion requests and limited retention needed for legal, security, fraud-prevention, billing, dispute, or recordkeeping reasons. Promotion records have the schedule described above. We do not represent that every provider uses the same retention period.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">In NJDrive50, open Settings and choose Delete My Data to remove selected categories, or Delete Account to remove the login and initiate associated account-data cleanup. These controls do not require a premium subscription. Stop an unfinished drive before attempting drive or account deletion. Follow the confirmation steps and check any error messages; an interrupted or failed operation may need to be retried.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">You may also request account or data deletion by emailing support@njdrive50.com from your account email address. State whether you want to delete the account or particular data, and identify any separate promotion claim. You do not need to reinstall the app to submit an email request. We may verify ownership before acting and will explain any additional steps or permitted retention.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">Copies exported or shared outside NJDrive50, locally retained copies on another device, and device or service backups may not be erased by the app deletion controls. Delete copies you control separately. Contact us for help with associated records held by our service providers. Store billing records and subscription cancellation are handled separately through Google Play.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-10">
          <h2 id="legal-10" className="mb-2 text-xl font-semibold">10. Your choices and security</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">You can review or edit information using the available app controls, export logs, change device permissions, stop or pause recording, manage subscriptions in Google Play, and contact us to request access, correction, or deletion. Your rights depend on applicable law.</p>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">We use reasonable technical and organizational measures to protect information. No device, transmission, or storage system is guaranteed secure or available. Protect your login, use device security, and retain any exports you need in a secure location.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-11">
          <h2 id="legal-11" className="mb-2 text-xl font-semibold">11. Teen users and children</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">NJDrive50 is intended for teen drivers and supervising adults, not children under 13. A parent or guardian should supervise a minor&#x27;s use and assist with account and privacy choices where appropriate. If you believe a child under 13 has provided personal information, contact support@njdrive50.com so we can investigate and address it.</p>
        </section>
        <section className="mt-6" aria-labelledby="legal-12">
          <h2 id="legal-12" className="mb-2 text-xl font-semibold">12. Changes and contact</h2>
          <p className="mb-3 text-sm leading-6 text-[#08194A]/80">We may update this policy as features or practices change. We will post the revised date and provide additional notice where appropriate or required. For questions or privacy requests, contact Organic Brands LLC at support@njdrive50.com.</p>
        </section>
        <nav aria-label="Legal and support links" className="mt-6 flex flex-col gap-3 border-t border-[#08194A]/15 pt-4 text-sm font-semibold">
          <button type="button" onClick={() => setScreen("deleteData")} className="text-left underline underline-offset-2">Delete My Data</button>
          <button type="button" onClick={() => setScreen("deleteAccount")} className="text-left underline underline-offset-2">Delete Account</button>
          <button type="button" onClick={() => setScreen("terms")} className="text-left underline underline-offset-2">Terms of Use</button>
          <a href="https://www.njdrive50.com/zyropro-promotion-terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">ZyroPro Promotion Terms</a>
          <a href="mailto:support@njdrive50.com?subject=NJDrive50%20account%20deletion%20request" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Email an account deletion request</a>
          <a href="https://play.google.com/store/account/subscriptions" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Manage Google Play subscriptions</a>
          <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Firebase privacy</a>
          <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Google privacy</a>
          <a href="https://www.revenuecat.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">RevenueCat privacy</a>
          <a href="https://openweather.co.uk/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">OpenWeather privacy</a>
          <a href="https://openai.com/policies/privacy-policy/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">OpenAI privacy</a>
        </nav>
      </article>
    </main>
  )
}
