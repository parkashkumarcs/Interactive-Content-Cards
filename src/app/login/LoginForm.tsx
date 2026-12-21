"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signInAction, type SignInState } from "@/app/actions/auth";

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<SignInState, FormData>(signInAction, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div className="notice" role="status">
        <p>
          Check <strong>{state.email}</strong> for a sign-in link. Open it in this browser to continue.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="form">
      {params.get("error") === "link" && (
        <p className="form-error" role="alert">
          That sign-in link has expired or was already used. Please request a new one.
        </p>
      )}
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <label className="form-label" htmlFor="email">
        Email
      </label>
      <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      {state.status === "error" && (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" className="button button-primary" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
