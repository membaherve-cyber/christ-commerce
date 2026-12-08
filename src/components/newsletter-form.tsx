"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { subscribeToNewsletter, type NewsletterState } from "@/lib/actions/newsletter";
import { cn } from "@/lib/format";

const initial: NewsletterState = { status: "idle" };

export function NewsletterForm({ locale, labels }: { locale: Locale; labels: Dictionary["newsletter"] }) {
  const [state, formAction, pending] = useActionState(subscribeToNewsletter, initial);
  const message =
    state.status === "success" ? labels.success : state.status === "invalid" ? labels.invalid : state.status === "rate_limited" ? labels.rateLimited : state.status === "error" ? labels.error : "";
  return (
    <form action={formAction} className="w-full" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">
          {labels.label}
        </label>
        <input id="newsletter-email" name="email" type="email" required autoComplete="email" placeholder={labels.placeholder} aria-describedby="newsletter-status" className="input min-h-11 flex-1" />
        <button type="submit" disabled={pending} className="btn-primary shrink-0">
          {labels.submit}
        </button>
      </div>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] text-ink-soft">
        <input type="checkbox" name="consent" value="on" required className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
        <span>
          {labels.agree} — <a href={`/${locale}/pages/confidentialite`} className="link-underline">{labels.privacy}</a>
        </span>
      </label>
      <p id="newsletter-status" role="status" aria-live="polite" className={cn("mt-3 min-h-5 text-[13px]", state.status === "success" ? "text-success" : "text-sale")}>
        {message}
      </p>
      <p className="text-[12px] text-muted">{labels.consent}</p>
    </form>
  );
}
