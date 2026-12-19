"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { ErrorMessage, SecondaryButton, SelectInput, TextArea } from "@/components/ui";

const REASONS = [
  "Safety concern",
  "Harassment or hate",
  "Spam or scam",
  "Fake or misleading",
  "Inappropriate content",
  "No-show / poor sportsmanship",
  "Other",
];

export function ReportButton({
  targetType,
  targetId,
  label = "Report",
}: {
  targetType: "USER" | "GAME" | "POST" | "MESSAGE" | "TEAM";
  targetId: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to submit report");
      setDone("Thanks. Our team will review this report.");
      setOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to submit report");
    } finally {
      setLoading(false);
    }
  }

  if (done) return <p className="text-xs text-emerald-700">{done}</p>;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600"
      >
        <Flag className="h-3.5 w-3.5" /> {label}
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-slate-800">Report {targetType.toLowerCase()}</p>
      <SelectInput value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Reason">
        {REASONS.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </SelectInput>
      <TextArea
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        placeholder="Anything our moderators should know? (optional)"
      />
      <ErrorMessage message={error} />
      <div className="flex gap-2">
        <SecondaryButton type="button" onClick={submit} disabled={loading} className="px-4 py-2 text-xs">
          {loading ? "Sending..." : "Submit report"}
        </SecondaryButton>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-500">
          Cancel
        </button>
      </div>
    </div>
  );
}
