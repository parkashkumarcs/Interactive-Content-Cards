"use client";

import { deleteCardAction } from "@/app/actions/cards";

export function DeleteCardButton({ id, title }: { id: string; title: string }) {
  return (
    <form
      action={deleteCardAction}
      onSubmit={(e) => {
        if (!window.confirm(`Delete “${title}”? Its public link will stop working. This cannot be undone.`)) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="link-button link-danger">
        Delete
      </button>
    </form>
  );
}
