"use client";

import { useState } from "react";

export default function DeleteRecordButton({
  kind,
  id,
  label,
  onDeleted,
  onError,
}: {
  kind: string;
  id: string;
  label: string;
  onDeleted: () => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    if (!window.confirm(`Permanently delete ${label} and its linked records? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/records/${kind}/${encodeURIComponent(id)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? `Could not delete ${label}.`);
      await onDeleted();
    } catch (error) {
      onError(error instanceof Error ? error.message : `Could not delete ${label}.`);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      className="table-action table-action-delete"
      disabled={deleting}
      onClick={() => void remove()}
    >
      {deleting ? "Deleting…" : "Delete"}
    </button>
  );
}
