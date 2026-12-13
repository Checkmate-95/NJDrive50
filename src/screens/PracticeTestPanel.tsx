"use client"

import { useEffect, useReducer, useRef } from "react"
import { practiceQuestions as QUESTIONS } from "../data/practiceQuestions"
import {
  buildTestQuestions,
  calcScorePercent,
} from "../utils/practiceTestUtils"

const PASSING_PERCENT = 80

const MANUAL_URL =
  "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf"

type Question = (typeof QUESTIONS)[number]

type TestMode = "part1" | "part2" | "part3" | "part4" | "full"

type Confirmation = "restart" | "switch" | null

const MODES: Record<
  TestMode,
  {
    label: string
    description: string
    count: number
    slice?: [number, number]
  }
> = {
  part1: {
    label: "Part 1",
    description: "Practice questions 1–25",
    count: 25,
    slice: [0, 25],
  },
  part2: {
    label: "Part 2",
    description: "Practice questions 26–50",
    count: 25,
    slice: [25, 50],
  },
  part3: {
    label: "Part 3",
    description: "Practice questions 51–75",
    count: 25,
    slice: [50, 75],
  },
  part4: {
    label: "Part 4",
    description: "Practice questions 76–100",
    count: 25,
    slice: [75, 100],
  },
  full: {
    label: "Mixed 50-question round",
    description: "50 questions drawn from the entire bank",
    count: 50,
  },
}

type Session = {
  title: string
  pool: Question[]
  questions: Question[]
  index: number
  selected: number | null
  responses: number[]
}

type State = {
  session: Session | null
  confirmation: Confirmation
}

type Action =
  | { type: "start"; session: Session }
  | { type: "select"; answer: number }
  | { type: "submit" }
  | { type: "next" }
  | { type: "confirm"; value: Confirmation }
  | { type: "reset" }

const initialState: State = {
  session: null,
  confirmation: null,
}

function reducer(state: State, action: Action): State {
  if (action.type === "start") {
    return {
      session: action.session,
      confirmation: null,
    }
  }

  if (action.type === "reset") {
    return initialState
  }

  if (action.type === "confirm") {
    return {
      ...state,
      confirmation: action.value,
    }
  }

  const session = state.session

  if (!session || state.confirmation) {
    return state
  }

  const current = session.questions[session.index]

  const answered =
    session.responses.length > session.index

  if (action.type === "select") {
    if (
      !current ||
      answered ||
      action.answer < 0 ||
      action.answer >= current.answers.length
    ) {
      return state
    }

    return {
      ...state,
      session: {
        ...session,
        selected: action.answer,
      },
    }
  }

  if (action.type === "submit") {
    if (
      !current ||
      answered ||
      session.selected === null
    ) {
      return state
    }

    return {
      ...state,
      session: {
        ...session,
        responses: [
          ...session.responses,
          session.selected,
        ],
      },
    }
  }

  if (action.type === "next") {
    if (!current || !answered) {
      return state
    }

    return {
      ...state,
      session: {
        ...session,
        index: session.index + 1,
        selected: null,
      },
    }
  }

  return state
}

const primaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-[#08194A] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#172e69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"

const goldButton =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-[#f9c80e] px-5 py-3 text-center text-sm font-bold text-[#08194A] transition hover:bg-[#ffdb4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"

const secondaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-sm font-bold text-[#08194A] transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"

function QuestionSource({ question }: { question: Question }) {
  return (
    <a
      href={question.source?.url ?? MANUAL_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-block text-xs font-bold leading-6 text-[#08194A] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]"
    >
      Study reference: {question.source?.title ?? "Official NJ Driver Manual"}
    </a>
  )
}

export default function PracticeTestPanel() {
  const [{ session, confirmation }, dispatch] =
    useReducer(reducer, initialState)

  const headingRef = useRef<HTMLHeadingElement>(null)
  const questionRef = useRef<HTMLLegendElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const confirmationRef = useRef<HTMLDivElement>(null)
  const hasInteracted = useRef(false)

  const total = session?.questions.length ?? 0

  const finished =
    session !== null &&
    total > 0 &&
    session.index >= total

  const current = session?.questions[session.index]

  const answeredCount =
    session?.responses.length ?? 0

  const showFeedback =
    !!session &&
    !finished &&
    answeredCount > session.index

  const score =
    session?.responses.reduce(
      (sum, answer, index) =>
        sum +
        Number(
          answer ===
            session.questions[index].correctIndex,
        ),
      0,
    ) ?? 0

  const scorePercent =
    calcScorePercent(score, total)

  const progressPercent =
    total > 0
      ? Math.round((answeredCount / total) * 100)
      : 0

  const passed =
    total > 0 &&
    score * 100 >= PASSING_PERCENT * total

  const requiredCorrect = Math.ceil(
    (total * PASSING_PERCENT) / 100,
  )

  const missed =
    session?.questions.flatMap(
      (question, index) =>
        index < answeredCount &&
        session.responses[index] !==
          question.correctIndex
          ? [
              {
                question,
                selected: session.responses[index],
              },
            ]
          : [],
    ) ?? []

  function startSession(
    title: string,
    pool: Question[],
    count = pool.length,
  ) {
    const questions = buildTestQuestions(
      [...pool],
      count,
    )

    if (!questions.length) return

    hasInteracted.current = true

    dispatch({
      type: "start",
      session: {
        title,
        pool: [...pool],
        questions,
        index: 0,
        selected: null,
        responses: [],
      },
    })
  }

  function startRound(mode: TestMode) {
    const config = MODES[mode]

    const pool = config.slice
      ? QUESTIONS.slice(...config.slice)
      : [...QUESTIONS]

    startSession(
      config.label,
      pool,
      config.count,
    )
  }

  function repeatRound() {
    if (session) {
      startSession(
        session.title,
        session.pool,
        total,
      )
    }
  }

  function requestChange(value: Confirmation) {
    hasInteracted.current = true

    dispatch({
      type: "confirm",
      value,
    })
  }

  useEffect(() => {
    if (!hasInteracted.current) return

    if (confirmation) {
      confirmationRef.current?.focus()
    } else if (showFeedback) {
      feedbackRef.current?.focus()
    } else if (current) {
      questionRef.current?.focus()
    } else {
      headingRef.current?.focus()
    }
  }, [
    session?.questions,
    session?.index,
    answeredCount,
    confirmation,
    showFeedback,
    current,
  ])

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-6 pt-4 text-[#08194A]">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="bg-[#08194A] px-5 py-6 text-white sm:px-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f9c80e]">
            NJDrive50 · Permit practice
          </p>

          <h2
            ref={headingRef}
            tabIndex={-1}
            className="mt-2 text-2xl font-black leading-tight tracking-tight outline-none sm:text-3xl"
          >
            {!session
              ? "Build confidence before test day."
              : finished
                ? "Your practice results"
                : `Question ${session.index + 1} of ${total}`}
          </h2>

          <p className="mt-3 text-sm leading-6 text-slate-200">
            {!session
              ? "Practice at your own pace, learn from instant explanations, and see what to review before your MVC knowledge test."
              : `${session.title} · ${total} questions · ${PASSING_PERCENT}% practice target`}
          </p>
        </header>

        <div className="p-5 sm:p-7">
          {confirmation && (
            <div
              ref={confirmationRef}
              tabIndex={-1}
              role="group"
              aria-labelledby="practice-confirm-title"
              className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 outline-none focus:ring-2 focus:ring-[#08194A]"
            >
              <h3
                id="practice-confirm-title"
                className="text-base font-bold"
              >
                {confirmation === "restart"
                  ? "Restart this round?"
                  : "Choose a different round?"}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-700">
                Your answers in the current round
                will be cleared.
              </p>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => requestChange(null)}
                  className={primaryButton}
                >
                  Keep practicing
                </button>

                <button
                  type="button"
                  onClick={() =>
                    confirmation === "restart"
                      ? repeatRound()
                      : dispatch({ type: "reset" })
                  }
                  className={secondaryButton}
                >
                  {confirmation === "restart"
                    ? "Restart round"
                    : "Change round"}
                </button>
              </div>
            </div>
          )}

          {!session ? (
            <>
              <dl className="grid grid-cols-3 gap-2">
                {[
                  [
                    "Question bank",
                    String(QUESTIONS.length),
                  ],
                  ["Practice target", "80%"],
                  ["Answer feedback", "Explained"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="min-w-0 rounded-2xl bg-slate-50 p-3"
                  >
                    <dt className="text-xs leading-5 text-slate-600">
                      {label}
                    </dt>

                    <dd className="mt-1 break-words text-base font-black sm:text-lg">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <h3 className="mt-6 text-base font-bold">
                Choose your practice round
              </h3>

              <div className="mt-3 space-y-3">
                {(
                  [
                    "full",
                    "part1",
                    "part2",
                    "part3",
                    "part4",
                  ] as TestMode[]
                ).map((mode) => {
                  const config = MODES[mode]

                  const available = config.slice
                    ? QUESTIONS.slice(
                        ...config.slice,
                      ).length
                    : QUESTIONS.length

                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => startRound(mode)}
                      disabled={available === 0}
                      className="flex min-h-24 w-full items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition hover:border-[#08194A] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="min-w-0">
                        <span className="block text-lg font-black">
                          {config.label}
                        </span>

                        <span className="mt-1 block text-xs leading-5 text-slate-600">
                          {config.description}
                        </span>

                        <span className="mt-1 block text-xs font-semibold text-slate-600">
                          {Math.min(
                            config.count,
                            available,
                          )}{" "}
                          questions
                        </span>
                      </span>

                      <span className="shrink-0 rounded-xl bg-[#f9c80e] px-4 py-2 text-sm font-bold">
                        Start
                      </span>
                    </button>
                  )
                })}
              </div>

              {QUESTIONS.length === 0 && (
                <p
                  role="status"
                  className="mt-4 text-sm text-slate-600"
                >
                  No practice questions are available.
                </p>
              )}

              <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                <h3 className="text-sm font-bold">
                  Learn the rule behind the answer.
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Each part uses a separate group of 25 questions.
                  The mixed round draws 50 questions from the entire bank.
                  Questions and answer choices are shuffled each round.
                  Repeats are possible between mixed rounds. Read the
                  explanations instead of memorizing answer positions.
                </p>
              </div>
            </>
          ) : finished ? (
            <>
              <div className="rounded-2xl bg-slate-50 p-5">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Round complete
                </p>

                <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3">
                  <p className="text-5xl font-black leading-none">
                    {scorePercent}
                    <span className="text-2xl">%</span>
                  </p>

                  <p className="pb-1 text-base font-bold">
                    {score} of {total} correct
                  </p>
                </div>

                <p
                  className={`mt-4 text-sm font-bold ${
                    passed
                      ? "text-emerald-800"
                      : "text-[#08194A]"
                  }`}
                >
                  {passed
                    ? "You reached the practice target."
                    : "Keep practicing — review the questions below."}
                </p>

                <p className="mt-2 text-xs leading-5 text-slate-600">
                  Target for this round:{" "}
                  {requiredCorrect} correct out of{" "}
                  {total}.
                </p>
              </div>

              <p className="mt-4 text-sm leading-6 text-slate-600">
                Your score describes this round only.
                Continue studying the full NJ Driver
                Manual; a practice score does not
                guarantee an exam pass.
              </p>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {missed.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      startSession(
                        "Missed-question review",
                        missed.map(
                          (item) => item.question,
                        ),
                      )
                    }
                    className={goldButton}
                  >
                    Retry missed questions (
                    {missed.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={repeatRound}
                  className={
                    missed.length > 0
                      ? secondaryButton
                      : goldButton
                  }
                >
                  Repeat this round
                </button>

                <button
                  type="button"
                  onClick={() =>
                    dispatch({ type: "reset" })
                  }
                  className={secondaryButton}
                >
                  Choose another round
                </button>
              </div>

              <h3 className="mt-7 text-lg font-black">
                {missed.length > 0
                  ? "Review your missed questions"
                  : "Every answer correct this round"}
              </h3>

              {missed.length === 0 ? (
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Try another round and revisit
                  unfamiliar chapters in the manual
                  to keep building your knowledge.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {missed.map(
                    ({ question, selected }) => (
                      <details
                        key={question.id}
                        className="rounded-2xl border border-slate-200 p-4"
                      >
                        <summary className="cursor-pointer text-sm font-bold leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]">
                          {question.question}
                        </summary>

                        <p className="mt-3 text-sm leading-6 text-slate-600">
                          Your answer:{" "}
                          {question.answers[selected]}
                        </p>

                        <p className="mt-2 text-sm font-bold leading-6">
                          Correct answer:{" "}
                          {
                            question.answers[
                              question.correctIndex
                            ]
                          }
                        </p>

                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          {question.explanation}
                        </p>
                        <QuestionSource question={question} />
                      </details>
                    ),
                  )}
                </div>
              )}
            </>
          ) : current ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-600">
                  {answeredCount} of {total} answered
                  · {score} correct
                </p>

                <button
                  type="button"
                  onClick={() =>
                    requestChange("switch")
                  }
                  disabled={confirmation !== null}
                  className="min-h-11 rounded-lg px-2 text-xs font-bold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] disabled:opacity-50"
                >
                  Change round
                </button>
              </div>

              <div
                role="progressbar"
                aria-label="Questions answered"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={answeredCount}
                aria-valuetext={`${answeredCount} of ${total} questions answered`}
                className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="h-full rounded-full bg-[#f9c80e]"
                  style={{
                    width: `${progressPercent}%`,
                  }}
                />
              </div>

              <fieldset
                disabled={
                  showFeedback ||
                  confirmation !== null
                }
                className="mt-6"
              >
                <legend
                  ref={questionRef}
                  tabIndex={-1}
                  className="w-full text-lg font-bold leading-7 outline-none sm:text-xl"
                >
                  {current.question}
                </legend>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Choose one answer, then check your
                  response.
                </p>

                <div className="mt-4 space-y-3">
                  {current.answers.map(
                    (answer, index) => {
                      const selected =
                        session.selected === index

                      const correct =
                        showFeedback &&
                        index ===
                          current.correctIndex

                      const incorrect =
                        showFeedback &&
                        selected &&
                        !correct

                      const colors = correct
                        ? "border-emerald-600 bg-emerald-50"
                        : incorrect
                          ? "border-red-500 bg-red-50"
                          : selected
                            ? "border-[#08194A] bg-slate-50"
                            : "border-slate-200 bg-white"

                      return (
                        <label
                          key={`${current.id}-${index}`}
                          className={`flex min-h-16 items-start gap-3 rounded-2xl border-2 p-4 text-sm leading-6 transition focus-within:ring-2 focus-within:ring-[#08194A] focus-within:ring-offset-2 ${
                            showFeedback
                              ? "cursor-default"
                              : "cursor-pointer hover:border-slate-400"
                          } ${colors}`}
                        >
                          <input
                            type="radio"
                            name={`practice-${current.id}`}
                            value={index}
                            checked={selected}
                            onChange={() =>
                              dispatch({
                                type: "select",
                                answer: index,
                              })
                            }
                            className="sr-only"
                          />

                          <span
                            aria-hidden="true"
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                              selected || correct
                                ? "bg-[#08194A] text-white"
                                : "bg-slate-100 text-[#08194A]"
                            }`}
                          >
                            {String.fromCharCode(
                              65 + index,
                            )}
                          </span>

                          <span className="min-w-0 pt-0.5">
                            <span className="font-semibold">
                              {answer}
                            </span>

                            {correct && (
                              <span className="mt-1 block text-xs font-bold text-emerald-800">
                                Correct answer
                              </span>
                            )}

                            {incorrect && (
                              <span className="mt-1 block text-xs font-bold text-red-800">
                                Your answer
                              </span>
                            )}
                          </span>
                        </label>
                      )
                    },
                  )}
                </div>
              </fieldset>

              {showFeedback ? (
                <>
                  <div
                    ref={feedbackRef}
                    tabIndex={-1}
                    className="mt-5 rounded-2xl bg-slate-50 p-5 outline-none focus:ring-2 focus:ring-[#08194A]"
                  >
                    <h3 className="text-base font-bold">
                      {session.selected ===
                      current.correctIndex
                        ? "Correct — here’s why"
                        : "Review the rule"}
                    </h3>

                    <p className="mt-2 text-sm leading-7 text-slate-700">
                      {current.explanation}
                    </p>
                    <QuestionSource question={current} />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: "next" })
                    }
                    disabled={confirmation !== null}
                    className={`${goldButton} mt-5 w-full`}
                  >
                    {session.index === total - 1
                      ? "See my results"
                      : "Next question"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    dispatch({ type: "submit" })
                  }
                  disabled={
                    session.selected === null ||
                    confirmation !== null
                  }
                  className={`${primaryButton} mt-5 w-full`}
                >
                  Check answer
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  requestChange("restart")
                }
                disabled={confirmation !== null}
                className="mt-2 min-h-12 w-full rounded-xl px-4 py-3 text-xs font-bold text-slate-600 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A] disabled:opacity-50"
              >
                Restart this round
              </button>
            </>
          ) : null}

          <footer className="mt-6 border-t border-slate-200 pt-4 text-xs leading-6 text-slate-500">
            <p>
              Independent study support. NJDrive50
              is not affiliated with NJ MVC.
            </p>

            <a
              href={MANUAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block font-bold text-[#08194A] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08194A]"
            >
              Read the official NJ Driver Manual
            </a>
          </footer>
        </div>
      </div>
    </div>
  )
}