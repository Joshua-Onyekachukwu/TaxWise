// Provider-agnostic email abstraction. Currently backed by Resend when
// RESEND_API_KEY is set; returns { sent: false } gracefully otherwise and
// NEVER throws — email is best-effort (used by cron reminders, invites, etc.).

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  sent: boolean;
  provider?: string;
  error?: string;
}

const RESEND_URL = "https://api.resend.com/emails";

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const resendKey = process.env.RESEND_API_KEY;

  if (resendKey) {
    try {
      const res = await fetch(RESEND_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM ?? "Taxwise <onboarding@resend.dev>",
          to: input.to,
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return { sent: false, provider: "resend", error: `Resend ${res.status}: ${body.slice(0, 200)}` };
      }
      return { sent: true, provider: "resend" };
    } catch (err) {
      return {
        sent: false,
        provider: "resend",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // Generic provider hook: EMAIL_PROVIDER names a provider we don't ship a
  // driver for yet. Without RESEND_API_KEY we cannot actually deliver, so we
  // report not-sent rather than pretending.
  const provider = process.env.EMAIL_PROVIDER;
  if (provider) {
    console.warn(`[email] EMAIL_PROVIDER=${provider} configured but no driver implemented; email not sent`);
  }

  return { sent: false, error: "No email provider configured (set RESEND_API_KEY)" };
}
