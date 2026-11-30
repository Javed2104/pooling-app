import { env } from '../config/env.js';

function renderOtpHtml(heading: string, intro: string, code: string, expiresMinutes: number) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
      <div style="font-size:18px;font-weight:800;color:#0f766e;margin-bottom:16px;">RideMate</div>
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0f172a;">${heading}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#475569;">${intro}</p>
      <div style="margin:0 0 24px;padding:18px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;text-align:center;">
        <span style="font-family:'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#0f766e;">${code}</span>
      </div>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">
        This code expires in ${expiresMinutes} minutes. If you did not request this, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`;
}

async function deliver(to: string, subject: string, text: string, html: string): Promise<void> {
  if (env.EMAIL_PROVIDER === 'console') {
    console.info(`[email:console] to=${to} subject=${subject}\n${text}`);
    return;
  }

  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new Error('RESEND_API_KEY and EMAIL_FROM are required when EMAIL_PROVIDER=resend.');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject,
      text,
      html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Email provider rejected the request (${response.status}): ${body.slice(0, 200)}`);
  }
}

export function sendEmailVerificationCode(email: string, code: string) {
  const subject = 'Verify your RideMate email';
  const text = `Your RideMate verification code is ${code}. It expires in ${env.OTP_EXPIRES_MINUTES} minutes.`;
  const html = renderOtpHtml(
    'Verify your email',
    'Enter the six-digit code below to verify your RideMate email address.',
    code,
    env.OTP_EXPIRES_MINUTES,
  );
  return deliver(email, subject, text, html);
}

export function sendPasswordResetCode(email: string, code: string) {
  const subject = 'Reset your RideMate password';
  const text = `Your RideMate password reset code is ${code}. It expires in ${env.PASSWORD_RESET_EXPIRES_MINUTES} minutes.`;
  const html = renderOtpHtml(
    'Reset your password',
    'Enter the six-digit code below to choose a new RideMate password.',
    code,
    env.PASSWORD_RESET_EXPIRES_MINUTES,
  );
  return deliver(email, subject, text, html);
}
