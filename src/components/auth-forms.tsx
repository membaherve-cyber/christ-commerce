"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { loginCustomer, registerCustomer, type AccountState } from "@/lib/actions/account";
import { cn } from "@/lib/format";

const initial: AccountState = { status: "idle" };

function StatusMessage({ state, labels }: { state: AccountState; labels: Dictionary["auth"] }) {
  if (state.status === "idle") return null;
  const text =
    state.status === "invalid"
      ? labels.invalid
      : state.status === "bad_credentials"
        ? labels.badCredentials
        : state.status === "email_taken"
          ? labels.emailTaken
          : state.status === "rate_limited"
            ? labels.rateLimited
            : labels.error;
  return (
    <p role={state.status === "error" ? "alert" : "status"} className="border border-sale/30 px-4 py-3 text-[14px] text-sale">
      {text}
    </p>
  );
}

/** Sign-in / registration tabs. Visitors can always keep ordering as guests. */
export function AuthForms({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const labels = dict.auth;
  const [tab, setTab] = useState<"login" | "register">("login");
  const [loginState, loginAction, loginPending] = useActionState(loginCustomer, initial);
  const [registerState, registerAction, registerPending] = useActionState(registerCustomer, initial);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [reg, setReg] = useState({ name: "", phone: "", email: "", password: "" });
  const setRegField = (key: keyof typeof reg) => (event: { target: { value: string } }) =>
    setReg((current) => ({ ...current, [key]: event.target.value }));
  const field = "input";
  const label = "mb-1.5 block text-[13px] text-ink-soft";

  return (
    <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
      <div role="tablist" aria-label={dict.account.title} className="grid grid-cols-2 gap-2 rounded-full bg-sand p-1.5">
        {(["login", "register"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "h-11 rounded-full text-[13px] font-medium uppercase tracking-[0.12em] transition-colors",
              tab === key ? "bg-ink text-white" : "text-ink-soft hover:text-ink",
            )}
          >
            {key === "login" ? labels.loginTitle : labels.registerTitle}
          </button>
        ))}
      </div>

      {tab === "login" ? (
        <form action={loginAction} className="mt-6 space-y-5" noValidate>
          <input type="hidden" name="locale" value={locale} />
          <label className="block">
            <span className={label}>{labels.email}</span>
            <input name="email" type="email" required autoComplete="email" maxLength={254} value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={label}>{labels.password}</span>
            <input name="password" type="password" required autoComplete="current-password" maxLength={128} value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} className={field} />
          </label>
          <StatusMessage state={loginState} labels={labels} />
          <button type="submit" disabled={loginPending} className="btn-primary w-full rounded-full">
            {labels.loginCta}
          </button>
        </form>
      ) : (
        <form action={registerAction} className="mt-6 space-y-5" noValidate>
          <input type="hidden" name="locale" value={locale} />
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className={label}>{dict.checkout.name}</span>
              <input name="name" type="text" required autoComplete="name" maxLength={100} value={reg.name} onChange={setRegField("name")} className={field} />
            </label>
            <label className="block">
              <span className={label}>{dict.checkout.phone}</span>
              <input name="phone" type="tel" required autoComplete="tel" maxLength={30} value={reg.phone} onChange={setRegField("phone")} className={field} />
            </label>
          </div>
          <label className="block">
            <span className={label}>{labels.email}</span>
            <input name="email" type="email" required autoComplete="email" maxLength={254} value={reg.email} onChange={setRegField("email")} className={field} />
          </label>
          <label className="block">
            <span className={label}>
              {labels.password} <span className="text-muted">· {labels.passwordMin}</span>
            </span>
            <input name="password" type="password" required autoComplete="new-password" minLength={8} maxLength={128} value={reg.password} onChange={setRegField("password")} className={field} />
          </label>
          <StatusMessage state={registerState} labels={labels} />
          <button type="submit" disabled={registerPending} className="btn-primary w-full rounded-full">
            {labels.registerCta}
          </button>
        </form>
      )}
      <p className="mt-5 text-[13px] leading-relaxed text-muted">{labels.guestNote}</p>
    </div>
  );
}
