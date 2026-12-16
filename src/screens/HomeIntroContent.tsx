import type { Dispatch, SetStateAction } from "react"
import type { Screen } from "../App"

type HomeIntroContentProps = {
  setScreen: Dispatch<SetStateAction<Screen>>
}

const benefits = [
  {
    number: "01",
    title: "Record every drive",
    detail: "Capture your route, distance, and supervised driving time.",
  },
  {
    number: "02",
    title: "Track day and night hours automatically",
    detail:
      "NJDrive50 automatically separates day and night driving time—even when your drive crosses sunset or sunrise.",
  },
  {
    number: "03",
    title: "Follow permit milestones",
    detail: "Keep important dates and road-test preparation steps in view.",
  },
  {
    number: "04",
    title: "Practice and export your logs",
    detail:
      "Study with the NJ practice test and export driving records as PDF or CSV.",
  },
]

export default function HomeIntroContent({
  setScreen,
}: HomeIntroContentProps) {
  return (
    <main className="mx-auto w-full max-w-5xl px-3 pb-8 pt-4 text-white sm:px-6">
      <section
        aria-labelledby="welcome-title"
        className="relative overflow-hidden rounded-[28px] border border-[#38BDF8]/15 bg-[#06122E] shadow-xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#38BDF8]/10 blur-3xl"
        />

        <div className="relative grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-10 lg:p-10">
          <div>
            <div className="relative isolate overflow-hidden">
              <img
                src="/njgreen.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -right-3 -top-5 z-0 h-44 w-32 select-none object-contain opacity-50 brightness-200 sm:h-48 sm:w-36"
              />

              <div className="relative z-10 flex h-20 items-center">
                <img
                  src="/njdrive50Logo6.png"
                  alt="NJDrive50"
                  className="h-14 w-auto max-w-[65%] object-contain object-left sm:h-16"
                />
              </div>

              <p className="relative z-10 mt-5 pr-24 text-xs font-bold uppercase tracking-[0.12em] text-[#7DD3FC]">
                Welcome to NJDrive50
              </p>
            </div>

            <h1
              id="welcome-title"
              className="mt-3 max-w-lg text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
            >
              Track your
              <span className="block text-[#38BDF8]">
                {" "}50 driving hours.
              </span>
            </h1>

            <p className="mt-4 max-w-lg text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
              Built for New Jersey teens and parents. Log supervised drives,
              track day and night hours, and keep your permit milestones in view.
            </p>

            <ul className="mt-6 space-y-4">
              {benefits.map((benefit) => (
                <li key={benefit.number} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/20 bg-[#38BDF8]/10 text-xs font-bold text-[#7DD3FC]"
                  >
                    {benefit.number}
                  </span>

                  <div>
                    <p className="text-sm font-bold text-white">
                      {benefit.title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-300">
                      {benefit.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-7">
              <button
                type="button"
                onClick={() => setScreen("onboarding")}
                className="min-h-[52px] w-full rounded-2xl bg-[#38BDF8] px-5 py-3 text-sm font-extrabold text-[#06122E] transition hover:bg-[#7DD3FC] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F9C80E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06122E]"
              >
                Set Up My Driver Profile
              </button>

              <p className="mt-3 text-xs leading-5 text-slate-300">
                Start with your driver and permit details. Premium features
                require a subscription; review available plans in the app before
                purchasing.
              </p>
            </div>
          </div>

          <figure className="m-0 min-w-0 rounded-3xl border border-white/10 bg-[#0B1D42] p-4 sm:p-5">
            <figcaption className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">
                Your progress, at a glance
              </span>

              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                Example preview
              </span>
            </figcaption>

            <div className="mt-4 rounded-2xl border border-white/10 bg-[#06122E] p-5">
              <p className="text-xs font-semibold text-slate-300">
                Supervised driving hours
              </p>

              <p className="mt-2 text-4xl font-extrabold tabular-nums text-white">
                32.5{" "}
                <span className="text-base font-medium text-slate-300">
                  / 50
                </span>
              </p>

              <div
                role="progressbar"
                aria-label="Example supervised driving hours"
                aria-valuemin={0}
                aria-valuemax={50}
                aria-valuenow={32.5}
                aria-valuetext="Sample data: 32.5 of 50 hours"
                className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10"
              >
                <div className="h-full w-[65%] rounded-full bg-[#38BDF8]" />
              </div>

              <p className="mt-3 text-xs text-slate-300">
                17.5 hours remaining in this example
              </p>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-slate-300">
                  Day hours
                </p>

                <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#F9C80E]">
                  26.5
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-slate-300">
                  Night hours
                </p>

                <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#38BDF8]">
                  6.0
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-5 text-slate-300">
              Illustrative preview with sample data. Your own progress starts
              with your driving log.
            </p>
          </figure>
        </div>

        <footer className="relative flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-white/10 px-5 py-3 sm:px-8 lg:px-10">
          <p className="text-xs text-slate-300">
            Made for New Jersey families.
          </p>

          <nav
            aria-label="Welcome screen legal links"
            className="flex flex-wrap gap-x-5"
          >
            <button
              type="button"
              onClick={() => setScreen("privacy")}
              className="min-h-[44px] rounded-md px-1 text-xs font-semibold text-slate-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06122E]"
            >
              Privacy Policy
            </button>

            <button
              type="button"
              onClick={() => setScreen("terms")}
              className="min-h-[44px] rounded-md px-1 text-xs font-semibold text-slate-200 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06122E]"
            >
              Terms of Use
            </button>
          </nav>
        </footer>
      </section>
    </main>
  )
}