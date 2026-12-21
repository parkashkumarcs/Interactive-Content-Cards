"use client";

import { useActionState, useState } from "react";
import { generateCardAction, type GenerateState } from "@/app/actions/generate";
import { CARD_TYPE_LABELS } from "@/lib/cards/templates";
import { CARD_TYPES } from "@/lib/cards/types";

export function GenerateForm({ maxChars }: { maxChars: number }) {
  const [state, action, pending] = useActionState<GenerateState, FormData>(generateCardAction, { status: "idle" });
  // Controlled, so an error does not clear what was pasted (React resets uncontrolled fields after an action).
  const [text, setText] = useState("");
  const [type, setType] = useState("");

  return (
    <form action={action} className="form generate-form">
      <label className="form-label" htmlFor="generate-text">
        Paste your text
      </label>
      <p className="form-hint" id="generate-hint">
        A post draft, notes, research or a table. The AI uses only the facts and numbers in it, and the card opens
        as a draft for you to check before anyone sees it.
      </p>
      <textarea
        id="generate-text"
        name="text"
        rows={7}
        required
        minLength={20}
        maxLength={maxChars}
        aria-describedby="generate-hint generate-count"
        className="input generate-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p className="form-hint" id="generate-count">
        {text.length.toLocaleString("en-US")} / {maxChars.toLocaleString("en-US")} characters
      </p>
      <div className="generate-row">
        <label className="form-label" htmlFor="generate-type">
          Card type
        </label>
        <select
          id="generate-type"
          name="type"
          className="input generate-type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Let the AI choose</option>
          {CARD_TYPES.map((t) => (
            <option key={t} value={t}>
              {CARD_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        <button type="submit" className="button button-primary" disabled={pending}>
          {pending ? "Making your card…" : "Make card"}
        </button>
      </div>
      <p className="form-status" role="status">
        {pending ? "This usually takes 10–30 seconds." : ""}
      </p>
      {state.status === "error" && !pending && (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
