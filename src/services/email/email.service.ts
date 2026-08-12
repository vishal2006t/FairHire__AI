import nodemailer, { type Transporter } from "nodemailer";
import { appConfig } from "@/config/app.config";
import { env } from "@/config/env";
import { emailRepository } from "@/db/repositories/token.repository";
import { logger } from "@/lib/logger";

export interface EmailMessage {
  to: string;
  subject: string;
  body: string;
}

export interface EmailResult {
  id: string;
  delivered: boolean;
  provider: string;
}

let transporter: Transporter | null = null;

function smtpConfigured(): boolean {
  const config = env();
  return Boolean(config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASSWORD);
}

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const config = env();
  transporter = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT ?? 587,
    secure: (config.SMTP_PORT ?? 587) === 465,
    auth: { user: config.SMTP_USER!, pass: config.SMTP_PASSWORD! },
  });
  return transporter;
}

/**
 * Durable email delivery.
 * Every message is persisted to the outbox first, then delivered over SMTP when
 * credentials are configured. Without SMTP the message stays QUEUED and remains
 * retrievable by the CEO, so an invitation is never silently lost.
 */
export const emailService = {
  get isConfigured(): boolean {
    return smtpConfigured();
  },

  async send(message: EmailMessage): Promise<EmailResult> {
    const record = await emailRepository.queue({ recipient: message.to, subject: message.subject, body: message.body });

    if (!smtpConfigured()) {
      logger.info("email.queued", { recipient: message.to, subject: message.subject, outboxId: record.id });
      return { id: record.id, delivered: false, provider: "outbox" };
    }

    try {
      await getTransporter().sendMail({
        from: env().MAIL_FROM,
        to: message.to,
        subject: message.subject,
        text: message.body,
      });
      await emailRepository.markSent(record.id, "smtp");
      return { id: record.id, delivered: true, provider: "smtp" };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown SMTP error";
      await emailRepository.markFailed(record.id, reason);
      logger.error("email.send_failed", { recipient: message.to, reason });
      return { id: record.id, delivered: false, provider: "smtp" };
    }
  },

  /** HR invitation containing the official email, temporary password and login link. */
  buildHrInvitation(input: { name: string; email: string; temporaryPassword: string; employeeId: string; designation: string }): EmailMessage {
    return {
      to: input.email,
      subject: `Your ${appConfig.name} HR account is ready`,
      body: [
        `Hello ${input.name},`,
        "",
        `An HR account has been created for you on ${appConfig.name}.`,
        "",
        `Employee ID:        ${input.employeeId}`,
        `Designation:        ${input.designation}`,
        `Official email:     ${input.email}`,
        `Temporary password: ${input.temporaryPassword}`,
        "",
        `Sign in at ${appConfig.url}/login`,
        "",
        "For security you will be asked to set a new password the first time you sign in.",
        "This temporary password can only be used once.",
        "",
        `- ${appConfig.name}`,
      ].join("\n"),
    };
  },

  buildPasswordReset(input: { name: string; email: string; resetUrl: string; expiresInMinutes: number }): EmailMessage {
    return {
      to: input.email,
      subject: `${appConfig.name} password reset`,
      body: [
        `Hello ${input.name},`,
        "",
        "We received a request to reset your password.",
        "",
        input.resetUrl,
        "",
        `This link expires in ${input.expiresInMinutes} minutes and can be used once.`,
        "If you did not request this, no action is required - your password remains unchanged.",
        "",
        `- ${appConfig.name}`,
      ].join("\n"),
    };
  },
};
