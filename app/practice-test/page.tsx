import type { Metadata } from "next"
import type { ReactNode } from "react"
import PracticeTestPanel from "@/src/screens/PracticeTestPanel"

const SITE_URL = "https://www.njdrive50.com"
const PAGE_URL = `${SITE_URL}/practice-test`

const PAGE_TITLE = "Free NJ Permit Practice Test (2026) | NJDrive50"

const PAGE_DESCRIPTION =
  "Prepare for the NJ MVC permit test with 50 free practice questions, shuffled answers, and instant explanations. Choose a 25- or 50-question round. No sign-up."

const MANUAL_URL =
  "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf"

const SAMPLE_TEST_URL =
  "https://www.nj.gov/mvc/license/sample_knowledge_test.htm"

const KNOWLEDGE_TEST_URL =
  "https://www.nj.gov/mvc/license/knowledgetest.htm"

const LICENSE_URL =
  "https://www.nj.gov/mvc/license/firstlic.htm"

export const metadata: Metadata = {
  title: {
    absolute: PAGE_TITLE,
  },
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: PAGE_URL,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: PAGE_URL,
    siteName: "NJDrive50",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [
      {
        url: `${SITE_URL}/njdrive50Logo6.png`,
        alt: "NJDrive50",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [`${SITE_URL}/njdrive50Logo6.png`],
  },
}

const FAQS = [
  {
    question:
      "How many questions are on the New Jersey permit test?",
    answer:
      "The MVC general knowledge test has 50 questions. You need 40 correct answers, or 80%, to pass. That means you can miss up to 10 questions.",
  },
  {
    question: "Is this NJ permit practice test free?",
    answer:
      "Yes. This website practice test is free, including explanations and your final score. No account, email address, or payment is required.",
  },
  {
    question: "What practice rounds can I take?",
    answer:
      "Choose Part 1 for the first 25 questions, Part 2 for the second 25, or the full 50-question round. Questions and answer choices are shuffled when a round starts. All rounds use the same 50-question bank.",
  },
  {
    question: "Are these the actual MVC exam questions?",
    answer:
      "No. These are independent study questions, not official MVC exam questions. NJDrive50 is not affiliated with the New Jersey Motor Vehicle Commission. Use the official NJ Driver Manual alongside practice.",
  },
  {
    question:
      "Is the NJ DMV test the same as the MVC knowledge test?",
    answer:
      "People often search for an NJ DMV practice test, but New Jersey's driver licensing agency is the Motor Vehicle Commission, or MVC. This page covers general car knowledge-test topics.",
  },
  {
    question:
      "Does passing this practice test guarantee I will pass?",
    answer:
      "No. Your score measures this practice round only. Review the explanations, revisit unfamiliar topics, and study the full manual instead of memorizing answer positions.",
  },
  {
    question:
      "Can I take the official permit test on this website?",
    answer:
      "This website is for practice. Follow the MVC permit and knowledge-test appointment process to take the official exam. Passing a practice round does not issue a learner permit.",
  },
  {
    question: "Is the NJDrive50 driving-log app also free?",
    answer:
      "The website practice test is free. Premium features in the NJDrive50 Android driving-log app require a subscription. Visit our app plans page for current availability, prices, and terms.",
  },
] as const

const TOPICS = [
  "Road signs and traffic signals",
  "Speed limits and school areas",
  "Right-of-way and intersections",
  "GDL permits and restrictions",
  "Following distance and wet roads",
  "Distracted and impaired driving",
  "School buses and emergency vehicles",
  "Lane changes and highway driving",
  "Parking and backing safely",
] as const

const STUDY_STEPS = [
  {
    title: "Start with the manual",
    text:
      "Read the official NJ Driver Manual. Learn the rules, examples, signs, and exceptions before relying on a practice score.",
  },
  {
    title: "Choose your round",
    text:
      "Start with a 25-question round or take all 50 questions. Work at your own pace and read every question carefully.",
  },
  {
    title: "Learn from each answer",
    text:
      "Read the explanation after submitting an answer. Use mistakes to identify the rules you need to study again.",
  },
  {
    title: "Review before test day",
    text:
      "Return to unfamiliar chapters and try another round. Repeated questions are useful for review but do not cover the entire exam.",
  },
] as const

const SAMPLE_QUESTIONS = [
  {
    question:
      "What should you do at a flashing red traffic signal?",
    answer:
      "Come to a complete stop and proceed when safe.",
    explanation:
      "Treat a flashing red signal like a stop sign. Check the intersection and yield as required before continuing.",
  },
  {
    question:
      "What does a red, eight-sided road sign mean?",
    answer: "Stop.",
    explanation:
      "An octagonal red sign is a stop sign. Make a complete stop rather than rolling through the intersection.",
  },
  {
    question:
      "Which headlights should you use when driving in fog?",
    answer: "Low beams.",
    explanation:
      "High beams can reflect back through fog and increase glare. Reduce your speed and use low beams.",
  },
  {
    question:
      "When parking downhill beside a curb, which way should the front wheels face?",
    answer: "Toward the curb.",
    explanation:
      "Turning the wheels into the curb helps keep the vehicle from rolling into the roadway if it moves. Set the parking brake as well.",
  },
] as const

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}#organization`,
      name: "NJDrive50",
      legalName: "Organic Brands LLC",
      url: SITE_URL,
    },
    {
      "@type": "WebPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      dateModified: "2026-12-06",
      inLanguage: "en-US",
      isAccessibleForFree: true,
      publisher: {
        "@id": `${SITE_URL}#organization`,
      },
      breadcrumb: {
        "@id": `${PAGE_URL}#breadcrumb`,
      },
      mainEntity: {
        "@id": `${PAGE_URL}#quiz`,
      },
    },
    {
      "@type": "Quiz",
      "@id": `${PAGE_URL}#quiz`,
      name: "Free NJ Permit Practice Test",
      url: PAGE_URL,
      description: PAGE_DESCRIPTION,
      inLanguage: "en-US",
      isAccessibleForFree: true,
      learningResourceType: "Practice test",
      about: {
        "@type": "Thing",
        name: "New Jersey MVC knowledge test preparation",
      },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "NJDrive50",
          item: `${SITE_URL}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "NJ Permit Practice Test",
          item: PAGE_URL,
        },
      ],
    },
  ],
}

const primaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-[#08194A] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#172e69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] focus-visible:ring-offset-2"

const goldButton =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-[#f9c80e] px-5 py-3 text-center text-sm font-bold text-[#08194A] transition hover:bg-[#ffdb4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] focus-visible:ring-offset-2"

const textLink =
  "font-bold underline underline-offset-4 hover:decoration-[#f9c80e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]"

function SectionCard({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:p-8"
    >
      <h2
        id={`${id}-title`}
        className="text-2xl font-black leading-tight tracking-tight text-[#08194A]"
      >
        {title}
      </h2>

      <div className="mt-4">{children}</div>
    </section>
  )
}

export default function PublicPracticeTestPage() {
  return (
    <div className="min-h-screen bg-[#f4f6fb] text-[#08194A]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(
            /</g,
            "\\u003c",
          ),
        }}
      />

      <a
        href="#practice-test"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:p-4 focus:font-bold"
      >
        Skip to practice test
      </a>

      <header className="bg-[#08194A] text-white">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-5 sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="text-xs text-slate-300"
          >
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <a
                  href="/"
                  className="font-bold underline underline-offset-4"
                >
                  NJDrive50
                </a>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">
                Permit practice test
              </li>
            </ol>
          </nav>

          <div className="mt-6 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f9c80e]">
                New Jersey permit preparation
              </p>

              <h1 className="mt-3 max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                Free NJ Permit Practice Test{" "}
                <span className="text-[#f9c80e]">
                  (2026)
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-200 sm:text-base">
                <span className="font-bold text-white">
                  Build confidence before test day.
                </span>{" "}
                Practice with 50 free NJ-focused questions,
                instant explanations, and 25- or 50-question
                rounds. Understand the rules and discover what
                you need to review before your MVC knowledge
                test.
              </p>

              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-bold text-slate-200 sm:text-sm">
                <li>No sign-up</li>
                <li>25- or 50-question rounds</li>
                <li>Free results and explanations</li>
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <a
                href="#practice-test"
                className={goldButton}
              >
                Start the free practice test
              </a>

              <a
                href="/pricing"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/30 px-5 py-3 text-sm font-bold transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Explore the NJDrive50 app
              </a>

              <p className="text-center text-xs leading-5 text-slate-300">
                Practice for your permit. Plan for the driving
                ahead.
              </p>
            </div>
          </div>

          <nav
            aria-label="On this page"
            className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-xs font-semibold text-slate-200"
          >
            <a
              href="#test-facts"
              className="underline underline-offset-4"
            >
              Test facts
            </a>
            <a
              href="#sample-questions"
              className="underline underline-offset-4"
            >
              Sample questions
            </a>
            <a
              href="#study-plan"
              className="underline underline-offset-4"
            >
              Study plan
            </a>
            <a
              href="#common-questions"
              className="underline underline-offset-4"
            >
              Common questions
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
        <div className="relative -mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
          <section
            id="practice-test"
            tabIndex={-1}
            aria-label="New Jersey permit practice quiz"
            className="min-w-0 scroll-mt-6 outline-none [&>div]:max-w-none [&>div]:px-0 [&>div]:pb-0 [&>div]:pt-0"
          >
            <PracticeTestPanel />
          </section>

          <aside
            aria-label="NJDrive50 app and driving resources"
            className="space-y-5"
          >
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="h-1.5 bg-[#f9c80e]" />

              <div className="p-6">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Meet your next step
                </p>

                <h2 className="mt-2 text-2xl font-black leading-tight">
                  Turn practice drives into progress.
                </h2>

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  The NJDrive50 Android app helps New Jersey
                  families organize supervised driving after
                  the permit.
                </p>

                <ul className="mt-5 space-y-2 text-sm font-semibold">
                  <li className="rounded-xl bg-slate-50 p-3">
                    Track progress toward your 50 supervised driving hours
                  </li>
                  <li className="rounded-xl bg-slate-50 p-3">
                    See day and night driving totals
                  </li>
                  <li className="rounded-xl bg-slate-50 p-3">
                    Keep your permit milestones organized
                  </li>
                </ul>

                <a
                  href="/pricing"
                  className={`${goldButton} mt-5 w-full`}
                >
                  Explore NJDrive50 app plans
                </a>

                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Premium app features require a subscription.
                  See plans for current availability and
                  terms. This website practice test stays
                  free.
                </p>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold">
                Official study resources
              </h2>

              <ul className="mt-4 space-y-3 text-sm">
                <li>
                  <a
                    href={MANUAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={textLink}
                  >
                    NJ Driver Manual
                  </a>
                </li>
                <li>
                  <a
                    href={SAMPLE_TEST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={textLink}
                  >
                    MVC sample knowledge test
                  </a>
                </li>
                <li>
                  <a
                    href={KNOWLEDGE_TEST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={textLink}
                  >
                    Official knowledge-test information
                  </a>
                </li>
              </ul>
            </section>
          </aside>
        </div>

        <div className="mt-6 space-y-6">
          <SectionCard
            id="test-facts"
            title="The NJ permit test at a glance"
          >
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["MVC knowledge test", "50 questions"],
                ["Correct answers to pass", "40 out of 50"],
                ["Passing percentage", "80%"],
                ["Questions you can miss", "10"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-2xl bg-slate-50 p-4"
                >
                  <dt className="text-xs leading-5 text-slate-600">
                    {label}
                  </dt>
                  <dd className="mt-1 text-lg font-black sm:text-xl">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="mt-4 text-sm leading-7 text-slate-600">
              The MVC publishes these figures with its{" "}
              <a
                href={SAMPLE_TEST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={textLink}
              >
                official sample knowledge test
              </a>
              . Our full practice round has 50 questions.
              In a shorter 25-question round, 20 correct
              answers reaches the same 80% practice target.
            </p>

            <h3 className="mt-6 text-base font-bold">
              Topics to review
            </h3>

            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {TOPICS.map((topic) => (
                <li
                  key={topic}
                  className="rounded-xl border border-slate-200 px-4 py-3 text-slate-700"
                >
                  {topic}
                </li>
              ))}
            </ul>

            <p className="mt-4 text-xs leading-6 text-slate-500">
              This practice bank covers selected topics.
              Study the complete manual for the full rules
              and exceptions.
            </p>
          </SectionCard>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <SectionCard
              id="sample-questions"
              title="NJ permit practice questions and answers"
            >
              <p className="text-sm leading-7 text-slate-600">
                Use these study examples before or after your
                round. Open a question to see the answer and
                explanation.
              </p>

              <div className="mt-4 space-y-3">
                {SAMPLE_QUESTIONS.map((item) => (
                  <details
                    key={item.question}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <summary className="cursor-pointer text-sm font-bold leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]">
                      {item.question}
                    </summary>

                    <p className="mt-3 text-sm font-bold">
                      Answer: {item.answer}
                    </p>

                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {item.explanation}
                    </p>
                  </details>
                ))}
              </div>

              <a
                href={MANUAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${textLink} mt-5 inline-block text-sm`}
              >
                Study the complete NJ Driver Manual →
              </a>
            </SectionCard>

            <SectionCard
              id="study-plan"
              title="A practical way to prepare for test day"
            >
              <ol className="space-y-5">
                {STUDY_STEPS.map((step, index) => (
                  <li
                    key={step.title}
                    className="flex gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#08194A] text-xs font-bold text-[#f9c80e]"
                    >
                      {index + 1}
                    </span>

                    <div>
                      <h3 className="text-sm font-bold">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-sm leading-7 text-slate-600">
                        {step.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-6 rounded-2xl bg-slate-50 p-4">
                <h3 className="text-sm font-bold">
                  Make the explanation part of your practice.
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Understanding a rule helps you apply it when
                  a question is worded differently and when
                  you begin driving.
                </p>
              </div>
            </SectionCard>
          </div>

          <section
            aria-labelledby="after-permit-title"
            className="overflow-hidden rounded-3xl bg-[#08194A] p-6 text-white sm:p-8 lg:p-10"
          >
            <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#f9c80e]">
                  Beyond the knowledge test
                </p>

                <h2
                  id="after-permit-title"
                  className="mt-3 text-2xl font-black leading-tight sm:text-3xl"
                >
                  Your permit is the beginning.
                  <br />
                  Build good driving habits next.
                </h2>

                <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-200">
                  For under-21 drivers with applicable permits
                  issued on or after February 1, 2025,
                  New Jersey requires 50 supervised practice
                  hours, including 10 during darkness.
                  NJDrive50 helps families organize their
                  logs and see their progress.
                </p>

                <p className="mt-3 max-w-2xl text-xs leading-6 text-slate-300">
                  The six-month supervised practice period is
                  a minimum waiting period. MVC requires its
                  BA-CSD certification form at licensure;
                  an app log does not replace that form.
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/5 p-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-4xl font-black text-[#f9c80e]">
                      50
                    </p>
                    <p className="mt-1 text-xs text-slate-200">
                      supervised hours
                    </p>
                  </div>

                  <div>
                    <p className="text-4xl font-black text-[#f9c80e]">
                      10
                    </p>
                    <p className="mt-1 text-xs text-slate-200">
                      included in darkness
                    </p>
                  </div>
                </div>

                <a
                  href="/pricing"
                  className={`${goldButton} mt-5 w-full`}
                >
                  Discover NJDrive50
                </a>

                <a
                  href={LICENSE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 block text-center text-xs font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Read the official MVC licensing steps
                </a>
              </div>
            </div>
          </section>

          <SectionCard
            id="common-questions"
            title="NJ permit practice test: common questions"
          >
            <div className="grid items-start gap-3 lg:grid-cols-2">
              {FAQS.map((item) => (
                <details
                  key={item.question}
                  className="rounded-2xl border border-slate-200 p-4 sm:p-5"
                >
                  <summary className="cursor-pointer text-sm font-bold leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]">
                    {item.question}
                  </summary>

                  <p className="mt-3 text-sm leading-7 text-slate-600">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                href="#practice-test"
                className={primaryButton}
              >
                Start a practice round
              </a>

              <a
                href={KNOWLEDGE_TEST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 px-5 py-3 text-center text-sm font-bold transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]"
              >
                Check official MVC test information
              </a>
            </div>
          </SectionCard>
        </div>

        <footer className="mt-8 border-t border-slate-200 pt-6 text-xs leading-6 text-slate-600">
          <p>
            Created by NJDrive50 · Organic Brands LLC.
            Page updated{" "}
            <time dateTime="2026-12-06">
              December 6, 2026
            </time>
            .
          </p>

          <p className="mt-1">
            Independent study support, not affiliated with
            NJ MVC. Practice scores do not guarantee a
            passing exam result. Confirm current eligibility,
            documents, and appointments directly with MVC.
          </p>

          <nav
            aria-label="Site information"
            className="mt-3 flex flex-wrap gap-x-5 gap-y-2 font-bold"
          >
            <a
              href="/"
              className="underline underline-offset-4"
            >
              NJDrive50 home
            </a>
            <a
              href="/pricing"
              className="underline underline-offset-4"
            >
              App plans
            </a>
            <a
              href="/privacy"
              className="underline underline-offset-4"
            >
              Privacy
            </a>
            <a
              href="/terms"
              className="underline underline-offset-4"
            >
              Terms
            </a>
          </nav>
        </footer>
      </main>
    </div>
  )
}