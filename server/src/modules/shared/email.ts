// ---------------------------------------------------------------------------
// Shared email service (Resend)
//
// Single send function used by all form handlers.
// Keeps transport concerns in one place.
// ---------------------------------------------------------------------------

import { Resend } from "resend";
import { config } from "../../config/index.js";

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

let resend: Resend | null = null;

function getClient(): Resend {
  if (!resend) {
    if (!config.resendApiKey) {
      throw new Error("RESEND_API_KEY is not configured.");
    }
    resend = new Resend(config.resendApiKey);
  }
  return resend;
}

// ---------------------------------------------------------------------------
// Send interface
// ---------------------------------------------------------------------------

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  // The visitor's name, shown as the sender in the inbox: "Petar Petrović (sa sajta)".
  // The address stays ours (EMAIL_FROM): mail "from" a visitor's own address
  // would fail the mail providers' checks. Replies go to replyTo.
  senderName?: string;
}

/**
 * The From header: the visitor's name with our sending address, or EMAIL_FROM
 * as configured when there is no name. Characters that could break the header
 * (quotes, angle brackets, line breaks…) are removed from the name.
 */
export function buildFrom(senderName: string | undefined, emailFrom: string = config.emailFrom): string {
  const name = (senderName ?? "").replace(/["<>\\\r\n\t,;]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) return emailFrom;
  const address = emailFrom.match(/<([^>]+)>/)?.[1] ?? emailFrom.trim();
  return `"${name} (sa sajta)" <${address}>`;
}

export interface SendEmailResult {
  success: boolean;
  error?: string;
}

/**
 * Send an email via Resend.
 * Returns a result object instead of throwing, so callers can handle
 * failures cleanly in the request-response cycle.
 */
export async function sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
  try {
    const client = getClient();

    const { error } = await client.emails.send({
      from: buildFrom(params.senderName),
      to: params.to,
      subject: params.subject,
      html: params.html,
      replyTo: params.replyTo,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    return { success: false, error: message };
  }
}
