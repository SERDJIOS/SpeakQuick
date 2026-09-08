import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export async function sendPasswordResetEmail({ email, resetUrl }) {
  if (!env.smtpUser || !env.smtpPass) {
    console.warn(`SMTP is not configured. Password reset link for ${email}: ${resetUrl}`);
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  const info = await transporter.sendMail({
    from: env.mailFrom || env.smtpUser,
    to: email,
    subject: 'Your SpeakQuick password reset link',
    text: buildPasswordResetText(resetUrl),
    html: buildPasswordResetHtml(resetUrl),
  });

  console.log(`Password reset email sent to ${email}: ${info.messageId}`);
  return { sent: true, messageId: info.messageId };
}

function buildPasswordResetText(resetUrl) {
  return `SpeakQuick\n\nReset your password\n\nOpen this link to choose a new password:\n${resetUrl}\n\nThis link expires in 30 minutes. If you did not request it, ignore this email.`;
}

function buildPasswordResetHtml(resetUrl) {
  return `
    <!doctype html>
    <html>
      <body style="margin:0;padding:0;background:#eef3f6;font-family:Arial,Helvetica,sans-serif;color:#10231e;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef3f6;padding:28px 12px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #d9e3e8;border-radius:22px;overflow:hidden;">
                <tr>
                  <td style="padding:30px 30px 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td width="78" height="78" align="center" valign="middle" style="width:78px;height:78px;border-radius:50%;background:#10231e;border:4px solid #34d399;color:#d8ff61;font-size:25px;font-weight:900;line-height:78px;text-align:center;letter-spacing:0;">
                          SQ
                        </td>
                        <td valign="middle" style="padding-left:16px;">
                          <div style="color:#0d6b4f;font-size:14px;font-weight:900;letter-spacing:0;text-transform:uppercase;">SpeakQuick</div>
                          <div style="color:#65747d;font-size:14px;margin-top:4px;">Your language cockpit</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td style="padding:34px 30px 0;">
                    <div style="display:inline-block;padding:7px 11px;border-radius:999px;background:#eef8f3;color:#0d6b4f;font-size:12px;font-weight:900;">Password reset</div>
                    <h1 style="margin:18px 0 14px;color:#10231e;font-size:44px;line-height:0.98;font-weight:900;letter-spacing:0;">Set a new password</h1>
                    <p style="margin:0;color:#526372;font-size:17px;line-height:1.55;">Tap the button below to choose a new password for your SpeakQuick account. This secure link expires in 30 minutes.</p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:28px 30px 0;">
                    <a href="${resetUrl}" style="display:block;padding:17px 20px;border-radius:12px;background:#10231e;color:#ffffff;text-align:center;text-decoration:none;font-size:16px;font-weight:900;">Reset password :)</a>
                  </td>
                </tr>

                <tr>
                  <td style="padding:28px 30px 0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-radius:14px;background:#f6f8fb;border:1px solid #e2eaee;">
                      <tr>
                        <td style="padding:16px;">
                          <div style="color:#10231e;font-size:14px;font-weight:900;margin-bottom:6px;">Button not working?</div>
                          <div style="color:#526372;font-size:13px;line-height:1.45;margin-bottom:8px;">Copy this link into your browser:</div>
                          <a href="${resetUrl}" style="color:#0d6b4f;font-size:13px;line-height:1.45;word-break:break-all;">${resetUrl}</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td style="padding:24px 30px 30px;">
                    <p style="margin:0;color:#7b8990;font-size:13px;line-height:1.5;">If you did not request this email, you can safely ignore it. Your password will stay the same.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}
