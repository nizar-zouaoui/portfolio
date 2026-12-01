"use client";
import { useState } from "react";

import { Button } from "@nizar-repo/ui";

import { LinkPurpose, resendEmailLink } from "helpers/emailConfirmation";

type Props = {
  purpose?: LinkPurpose;
  label?: string;
};

/**
 * "Send the link again", with its result read out (role="status"): the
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
      <Button type="button" variant="outline" size="sm" disabled={sending} onClick={() => void send()}>
        {sending ? "Sending..." : label}
      </Button>
      <p
        role="status"
        className={`text-sm ${
          result?.ok === false ? "text-error-700 dark:text-error-300" : "text-gray-700 dark:text-gray-300"
        }`}
      >
        {result?.message ?? ""}
      </p>
    </div>
  );
};

export default ResendLink;
