
import { Button } from "@/shared/ui/Button";
import { Container } from "@/shared/ui/Container";

import { LocaleLink } from "@/features/locale-currency";

export function QuizBanner() {
  return (
    <section className="bg-surface py-16">
      <Container>
        <div className="relative overflow-hidden bg-accent text-accent-foreground">
          <div className="grid items-center gap-8 px-6 py-12 sm:px-10 lg:grid-cols-[1.2fr_1fr] lg:py-16">
            <div className="flex flex-col items-start gap-4">
              <span className="text-xs font-semibold uppercase tracking-widest2 text-accent-foreground/70">
                Quiz
              </span>
              <h2 className="font-display text-3xl font-semibold tracking-tightest sm:text-4xl">
                Not sure where to start?
              </h2>
              <p className="max-w-md text-accent-foreground/80">
                Answer a few quick questions and we&apos;ll guide you to the
                blade that fits how you actually cook.
              </p>
              <LocaleLink href="/pages/quiz">
                <Button variant="secondary" size="lg" className="mt-2">
                  Take the Quiz
                </Button>
              </LocaleLink>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/products/shirobana-sujihiki-240.jpg"
              alt="Find your knife quiz preview"
              className="aspect-[4/3] w-full object-cover opacity-90"
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
