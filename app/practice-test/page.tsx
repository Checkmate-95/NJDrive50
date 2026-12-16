import type { Metadata } from "next"
import Image from "next/image"
import type { ReactNode } from "react"
import PracticeTestPanel from "@/src/screens/PracticeTestPanel"

const SITE_URL = "https://www.njdrive50.com"
const PAGE_URL = `${SITE_URL}/practice-test`
const LOGO_PATH = "/njdrive50Logo6.png"

const PAGE_TITLE = "Free NJ Permit Practice Test: 100 Questions | NJDrive50"
const UPDATED_DATE = "2026-12-13"
const UPDATED_LABEL = "December 13, 2026"
const PLAY_URL = "https://play.google.com/store/apps/details?id=com.njdrive50.app"

const PAGE_DESCRIPTION =
  "Practice from 100 free NJ permit questions with explanations and mistake review. Choose four 25-question parts or a mixed 50-question round. No sign-up."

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
        url: `${SITE_URL}${LOGO_PATH}`,
        alt: "NJDrive50",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [`${SITE_URL}${LOGO_PATH}`],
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
      "Our bank contains 100 questions. Parts 1, 2, 3, and 4 each use a separate group of 25 questions. The mixed round draws 50 questions from the entire bank. Questions and answer choices are shuffled each round. Mixed rounds can include questions you have seen before.",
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
      "Work through the four 25-question parts to cover the bank, or choose a mixed 50-question round. Read carefully and work at your own pace.",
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

// Study examples are independent explanations, not additional quiz-bank entries.
// PDF fragments use physical PDF page numbers in the linked manual edition.
const STUDY_GROUPS = [
  {
    "id": "road-signs",
    "title": "Road signs and traffic signals",
    "intro": "Learn what signs and signals require before choosing an answer. Review the meaning of the signal, then decide when it is safe to proceed.",
    "items": [
      {
        "question": "How should you respond to a flashing red intersection signal?",
        "answer": "Make a complete stop, then proceed only when safe.",
        "explanation": "Yield to pedestrians and traffic after stopping. A flashing red intersection signal is not permission to roll through.",
        "page": 214,
        "section": "Chapter 11: Flashing red light"
      },
      {
        "question": "What does the eight-sided red sign tell you to do?",
        "answer": "Stop.",
        "explanation": "The octagonal shape is reserved for stop signs. Recognizing the shape helps you identify the instruction even before reading the lettering.",
        "page": 216,
        "section": "Chapter 11: Traffic signs"
      },
      {
        "question": "Does a flashing yellow signal require the same response as a flashing red signal?",
        "answer": "No. Slow down and proceed carefully at flashing yellow.",
        "explanation": "Flashing red requires a stop. Flashing yellow warns you to use caution as you proceed.",
        "page": 214,
        "section": "Chapter 11: Flashing amber/yellow light"
      },
      {
        "question": "What should you do when every light at an intersection is out and no one is directing traffic?",
        "answer": "Stop and treat the intersection as a four-way stop.",
        "explanation": "An unlit signal does not give either road automatic priority. Check for conflicting traffic before continuing.",
        "page": 215,
        "section": "Chapter 11: Unlit signal"
      }
    ]
  },
  {
    "id": "safe-driving",
    "title": "Safe driving, spacing, and stopping",
    "intro": "Think about the space and time needed to react. Weather, visibility, and people near the road can require more caution than the posted speed alone suggests.",
    "items": [
      {
        "question": "Which headlight setting should you use in fog?",
        "answer": "Low beams.",
        "explanation": "Reduce speed as visibility drops. High beams can increase glare rather than improve your view through fog.",
        "page": 101,
        "section": "Chapter 5: Road conditions — Fog"
      },
      {
        "question": "How can you check your following gap in good conditions?",
        "answer": "Use the three-seconds-plus rule.",
        "explanation": "Choose a fixed roadside object. After the vehicle ahead passes it, allow at least three seconds before reaching it. Increase the interval in poor conditions.",
        "page": 97,
        "section": "Chapter 5: Three seconds-plus rule"
      },
      {
        "question": "Away from a school, a bus stops with red lights flashing on an undivided two-lane road. How far back must drivers stop?",
        "answer": "At least 25 feet away, in either direction.",
        "explanation": "Painted lane lines do not create a divided-highway exception. Different instructions apply on the opposite side of a raised median and when a bus stops directly in front of a school.",
        "page": 79,
        "section": "Chapter 4: Stop for school buses"
      },
      {
        "question": "When parking downhill next to a curb, how should you position the front wheels?",
        "answer": "Turn the wheels toward the curb and set the parking brake.",
        "explanation": "The curb can help prevent the vehicle from rolling into the road. The wheel direction changes when parking uphill beside a curb.",
        "page": 59,
        "section": "Chapter 3: Parking"
      }
    ]
  },
  {
    "id": "permit-rules",
    "title": "NJ permits and supervised driving",
    "intro": "Distinguish the special learner permit, examination permit, and probationary license. Age and permit type matter when applying New Jersey restrictions.",
    "items": [
      {
        "question": "Who qualifies to supervise an NJ permit holder from the front seat?",
        "answer": "An adult at least 21 with a valid NJ license and at least three years of driving experience.",
        "explanation": "A licensed friend does not automatically qualify. Check the supervisor’s age, license, and experience before the drive.",
        "page": 20,
        "section": "Chapter 1: Permit restrictions"
      },
      {
        "question": "Can a parent authorize hands-free phone use for an under-21 GDL permit holder?",
        "answer": "No. The restriction includes hands-free phone use.",
        "explanation": "A supervisor’s permission does not remove the device restriction. Follow the permit rules throughout practice.",
        "page": 20,
        "section": "Chapter 1: Permit restrictions"
      },
      {
        "question": "What hours are prohibited for a special learner permit holder?",
        "answer": "Driving between 11:01 p.m. and 5:00 a.m.",
        "explanation": "Having an adult in the front seat does not remove this nighttime restriction. Plan practice drives within the permitted hours.",
        "page": 20,
        "section": "Chapter 1: Special learner permit restrictions"
      },
      {
        "question": "Must the permit holder’s passengers wear seat belts?",
        "answer": "Yes. The permit holder and all passengers must buckle up.",
        "explanation": "Passenger limits and seat-belt requirements are separate rules. A permitted passenger still needs a seat belt.",
        "page": 20,
        "section": "Chapter 1: Permit restrictions"
      }
    ]
  }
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
      logo: `${SITE_URL}${LOGO_PATH}`,
    },
    {
      "@type": "WebPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      dateModified: UPDATED_DATE,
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
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-y-3 sm:gap-y-0">
            <div className="col-start-1 row-start-1 min-w-0 self-center text-left sm:self-start">
              <p className="whitespace-nowrap text-xl font-black tracking-tight text-white min-[360px]:text-2xl sm:text-3xl">
                NJDrive50
              </p>
              <p className="mt-1 whitespace-nowrap text-[10px] font-medium text-slate-300 min-[360px]:text-xs sm:text-sm">
                By Organic Brands LLC
              </p>
            </div>

            <a
              href={SITE_URL}
              aria-label="NJDrive50 home"
              className="col-start-2 row-start-1 justify-self-center rounded-2xl sm:row-span-2 sm:self-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-[#08194A]"
            >
              <Image
                src={LOGO_PATH}
                alt="NJDrive50 logo"
                width={112}
                height={112}
                priority
                unoptimized
                className="h-14 w-14 object-contain min-[360px]:h-20 min-[360px]:w-20 sm:h-28 sm:w-28"
              />
            </a>

            <nav
              aria-label="Breadcrumb"
              className="col-span-3 row-start-2 text-xs text-slate-300 sm:col-span-1 sm:col-start-1 sm:mt-3"
            >
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <a href="/" className="font-bold underline underline-offset-4">
                    NJDrive50
                  </a>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page">Permit practice test</li>
              </ol>
            </nav>
          </div>

          <div className="mt-6 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f9c80e]">
                New Jersey permit preparation
              </p>

              <h1 className="mt-3 max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                Free NJ Permit Practice Test{" "}
                <span className="mt-2 block text-xl text-[#f9c80e] sm:text-2xl">
                  100 practice questions with explanations
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-200 sm:text-base">
                <span className="font-bold text-white">
                  Build confidence before test day.
                </span>{" "}
                Practice from a bank of 100 free NJ-focused questions,
                instant explanations, four 25-question parts, and a mixed
                50-question round. Understand the rules and discover what
                you need to review before your MVC knowledge
                test.
              </p>

              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-bold text-slate-200 sm:text-sm">
                <li>No sign-up</li>
                <li>100 questions · 25- or 50-question rounds</li>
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
              Questions and answers
            </a>
            <a href="#road-signs" className="underline underline-offset-4">Road signs</a>
            <a href="#permit-rules" className="underline underline-offset-4">NJ permit rules</a>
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
                  href={PLAY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${goldButton} mt-5 w-full`}
                >
                  Get NJDrive50 on Google Play
                </a>
                <a href="/pricing" className={`${textLink} mt-3 block text-center text-sm`}>
                  Compare app plans and subscription terms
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
              . Our mixed practice round draws 50 questions from the 100-question bank.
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

          <SectionCard id="sample-questions" title="NJ permit practice questions and answers">
            <p className="text-sm leading-7 text-slate-600">
              Review these 12 study examples without starting a round. Each answer includes
              an explanation and a link to the relevant section of the official NJ Driver
              Manual. Use them alongside the full manual, then check your understanding in a practice round.
            </p>
            <p className="mt-3 text-xs leading-6 text-slate-500">
              These study examples were checked against the linked manual on{" "}
              <time dateTime={UPDATED_DATE}>{UPDATED_LABEL}</time>.
              PDF page links refer to that edition; page numbers may shift when MVC revises it.
            </p>
            <nav aria-label="Study topics" className="mt-4 flex flex-wrap gap-3 text-sm">
              {STUDY_GROUPS.map((group) => (
                <a key={group.id} href={`#${group.id}`} className={textLink}>{group.title}</a>
              ))}
            </nav>
            <div className="mt-6 space-y-8">
              {STUDY_GROUPS.map((group) => (
                <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-6">
                  <h3 id={`${group.id}-title`} className="text-xl font-black">{group.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">{group.intro}</p>
                  <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
                    {group.items.map((item) => (
                      <article key={item.question} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                        <h4 className="text-sm font-bold leading-6">{item.question}</h4>
                        <p className="mt-3 text-sm font-bold leading-6">Answer: {item.answer}</p>
                        <p className="mt-2 text-sm leading-7 text-slate-600">{item.explanation}</p>
                        <a href={`${MANUAL_URL}#page=${item.page}`} target="_blank" rel="noopener noreferrer"
                          className={`${textLink} mt-3 inline-block text-xs leading-6`}>
                          Source: NJ Driver Manual — {item.section}
                        </a>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <a href="#practice-test" className={`${primaryButton} mt-6`}>Put your knowledge into practice</a>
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
                  href={PLAY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${goldButton} mt-5 w-full`}
                >
                  Get the Android app
                </a>
                <a href="/pricing" className="mt-3 block text-center text-xs font-semibold underline underline-offset-4">
                  View subscription plans and terms
                </a>
                <p className="mt-3 text-xs leading-5 text-slate-300">
                  Premium features require a subscription. Website practice stays free.
                </p>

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
            <time dateTime={UPDATED_DATE}>
              {UPDATED_LABEL}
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
