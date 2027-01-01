import { AppError } from '../utils/errors';

interface EmailAttachment {
  name: string;
  content: string; // base64
}

interface SendEmailParams {
  to: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  attachments?: EmailAttachment[];
}

export const isEmailConfigured = (): boolean =>
  Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);

export const sendEmailViaBrevo = async ({
  to,
  toName,
  subject,
  htmlContent,
  attachments,
}: SendEmailParams): Promise<void> => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'FiTrack';

  if (!apiKey || !senderEmail) {
    throw new AppError(
      'Layanan email belum dikonfigurasi di server (BREVO_API_KEY / BREVO_SENDER_EMAIL).',
      503
    );
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to, name: toName || to }],
      subject,
      htmlContent,
      ...(attachments && attachments.length > 0 ? { attachment: attachments } : {}),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Brevo API error (${response.status}): ${errorText || response.statusText}`);
  }
};
