"use client";
import { useState } from "react";

import { Button } from "@nizar-repo/ui";

import { LinkPurpose, resendEmailLink } from "helpers/emailConfirmation";

type Props = {
  purpose?: LinkPurpose;
  label?: string;
};

/**
 * "Send the link again" (a secondary sm button, "Sending..." with the
 * spinner while it runs), with its result read out (role="status"): the
 * auth API's one message whether or not a link was sent, or why it could
 * not be asked (429 after a few requests).
 */
const ResendLink = ({ purpose = "email-confirmation", label = "Send the link again" }: Props) => {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const send = async () => {
    setSending(true);
    setResult(null);
    const answer = await resendEmailLink(purpose);
    setSending(false);
    setResult(answer.ok ? { ok: true, message: answer.value.message } : { ok: false, message: answer.message });
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={sending}
        loadingLabel="Sending..."
        onClick={() => void send()}
      >
        {label}
      </Button>
      <p role="status" className="m-0 text-small text-text empty:sr-only">
        {result?.message ?? ""}
      </p>
    </div>
  );
};

export default ResendLink;
