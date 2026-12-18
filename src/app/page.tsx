import { HomeCallToAction, PublicBoard } from "./public-board";

/** The public page: what LendLoop is, the live board, and one way in. */
export default function Home() {
  return (
    <main className="flex flex-1 flex-col lg:grid lg:grid-cols-[max(22rem,calc((100vw-80rem)/2+28rem))_minmax(0,1fr)]">
      {/* On wide screens the text stays in view while the board scrolls beside it.
          The column grows with the left gutter that lines the text up with the
          header, so the text keeps about 24rem however wide the screen is. */}
      <div className="flex flex-col justify-center gap-5 px-4 py-10 sm:px-6 lg:sticky lg:top-0 lg:min-h-[calc(100dvh-4rem)] lg:self-start lg:py-16 lg:pr-10 lg:pl-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]">
        <h1 className="text-4xl leading-tight sm:text-5xl">
          Borrow what you need. Lend what you don&apos;t.
        </h1>
        <p className="max-w-prose text-lg text-muted-foreground">
          LendLoop is your neighborhood&apos;s tool wall. Ask to borrow a drill for the weekend, lend
          the ladder you use twice a year, and see at a glance what is free right now.
        </p>
        <div>
          <HomeCallToAction />
        </div>
      </div>
      <PublicBoard />
    </main>
  );
}
