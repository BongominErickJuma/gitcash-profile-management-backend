const nodemailer = require('nodemailer');
const config = require('../config/index');
let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (config.smtp?.host) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user
        ? { user: config.smtp.user, pass: config.smtp.pass }
        : undefined
    });
  }
  return transporter;
}

/** Common options to improve deliverability (reduce spam folder) */
function inboxFriendlyOptions() {
  return {
    headers: {
      'X-Priority': '1',
      'X-Mailer': 'Gitcash Platform',
      Precedence: 'auto'
    }
  };
}

function getOTPHtml(code, purpose, expiryMinutes) {
  const title =
    purpose === 'signup'
      ? 'Verify your account'
      : purpose === 'admin_login'
        ? 'Admin login code'
        : purpose === 'password_reset'
          ? 'Your sign-in code'
          : 'Your login code';
  const mainCopy =
    purpose === 'password_reset'
      ? `Use this one-time code to sign in and set a new password. After signing in, go to Settings to set your new password.`
      : `Use this code to continue:`;
  const expiryCopy =
    purpose === 'password_reset'
      ? `This code expires in <strong>${expiryMinutes} minutes</strong>.`
      : `This code expires in <strong>${expiryMinutes} minutes</strong>.`;
  const fromAddr = config.smtp?.from || 'support@cognospheredynamics.com';
  const footerNote = `If you didn't request this, you can safely ignore this email. To keep our messages in your inbox, add ${fromAddr} to your contacts or safe senders.`;
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0; padding:0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background: #f4f4f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background: #f4f4f5; padding: 24px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 480px; background: #ffffff; border-radius: 16px; box-shadow: 0 4px 24px rgba(0,0,0,0.08); overflow: hidden;">
          <tr>
            <td style="background: linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%); padding: 28px 24px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700;">Gitcash</h1>
              <p style="margin: 8px 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">${title}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 24px;">
              <p style="margin: 0 0 16px; color: #374151; font-size: 15px; line-height: 1.6;">${mainCopy}</p>
              <div style="background: #f3f4f6; border-radius: 12px; padding: 20px; text-align: center; margin: 0 0 24px;">
                <span style="font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #1d4ed8;">${code}</span>
              </div>
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 13px;">${expiryCopy}</p>
              <p style="margin: 0; color: #6b7280; font-size: 13px;">${footerNote}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 24px; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0; color: #9ca3af; font-size: 12px; line-height: 1.5;">
                — The Gitcash Team<br>
                <a href="#" style="color: #3b82f6; text-decoration: none;">support@cognospheredynamics.com</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function getProfileStatusHtml(name, status, type, reason = '') {
  const statusTitle =
    status === 'approved'
      ? 'Profile Approved'
      : status === 'rejected'
        ? 'Profile Rejected'
        : 'Profile Suspended';

  const message =
    status === 'approved'
      ? `Great news! Your ${type} profile has been <strong>approved</strong>. You can now access all the features available to verified ${type}s on Gitcash.`
      : status === 'rejected'
        ? `Unfortunately, your ${type} profile verification request has been <strong>rejected</strong>.`
        : `Your ${type} profile has been <strong>suspended</strong> by the Gitcash administration team.`;

  const reasonBlock =
    reason && (status === 'rejected' || status === 'suspended')
      ? `<div style="background:#fef2f2;padding:16px;border-radius:10px;margin-top:16px;">
           <strong>Reason:</strong><br>${reason}
         </div>`
      : '';

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${statusTitle}</title>
</head>

<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">

<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px;background:#f4f4f5;">
<tr>
<td align="center">

<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

<tr>
<td style="background:linear-gradient(135deg,#1d4ed8 0%,#3b82f6 100%);padding:28px;text-align:center;">
<h1 style="margin:0;color:#fff;">Gitcash</h1>
<p style="margin-top:8px;color:#e5e7eb;font-size:14px;">${statusTitle}</p>
</td>
</tr>

<tr>
<td style="padding:32px 24px;">

<p style="margin:0 0 16px;color:#374151;font-size:15px;">
Hello ${name},
</p>

<p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6;">
${message}
</p>

${reasonBlock}

<p style="margin-top:24px;color:#6b7280;font-size:13px;">
If you believe this action was taken in error, please contact our support team.
</p>

</td>
</tr>

<tr>
<td style="padding:20px 24px;border-top:1px solid #e5e7eb;">
<p style="margin:0;font-size:12px;color:#9ca3af;">
— The Gitcash Team<br>
<a href="mailto:support@cognospheredynamics.com" style="color:#3b82f6;text-decoration:none;">
support@cognospheredynamics.com
</a>
</p>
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

function getProfileStatusText(name, status, type, reason = '') {
  const base =
    status === 'approved'
      ? `Good news! Your ${type} profile has been approved.`
      : status === 'rejected'
        ? `Your ${type} profile verification request has been rejected.`
        : `Your ${type} profile has been suspended.`;

  return `
Hello ${name},

${base}

${reason ? `Reason: ${reason}` : ''}

If you believe this action was taken in error, please contact support.

— The Gitcash Team
`;
}

exports.sendProfileStatusEmail = async function (
  to,
  name,
  type,
  status,
  reason = ''
) {
  const trans = getTransporter();

  const subject =
    status === 'approved'
      ? 'Your Gitcash profile has been approved'
      : status === 'rejected'
        ? 'Your Gitcash profile verification was rejected'
        : 'Your Gitcash profile has been suspended';

  const html = getProfileStatusHtml(name, status, type, reason);
  const text = getProfileStatusText(name, status, type, reason);

  if (trans) {
    await trans.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text,
      html,
      ...inboxFriendlyOptions()
    });

    return true;
  }

  console.log('[Mail] Profile status (no SMTP):', {
    to,
    status,
    type
  });

  return false;
};

function getOTPText(code, purpose, expiryMinutes) {
  const title =
    purpose === 'signup'
      ? 'Verify your account'
      : purpose === 'admin_login'
        ? 'Admin login code'
        : purpose === 'password_reset'
          ? 'Your sign-in code'
          : 'Your login code';
  return `${title}\n\nYour code: ${code}\n\nThis code expires in ${expiryMinutes} minutes.\n\nIf you didn't request this, you can safely ignore this email.\n\n— The Gitcash Team`;
}

exports.sendOTPEmail = async function (to, code, purpose = 'Verification') {
  const trans = getTransporter();
  const subject =
    purpose === 'signup'
      ? 'Your signup verification code'
      : purpose === 'admin_login'
        ? 'Your admin login code'
        : purpose === 'password_reset'
          ? 'Your sign-in code – set a new password'
          : 'Your login code';
  const html = getOTPHtml(code, purpose, config.otp.expiryMinutes);
  const text = getOTPText(code, purpose, config.otp.expiryMinutes);
  if (trans) {
    await trans.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text,
      html,
      ...inboxFriendlyOptions()
    });
    return true;
  }
  console.log('[Mail] OTP (no SMTP):', { to, code, subject });
  return false;
};

/** Send a generic HTML email (e.g. admin-sent individual/bulk). Includes plain-text and inbox-friendly options. */
exports.sendEmail = async function (to, subject, html) {
  const trans = getTransporter();
  if (trans) {
    const text =
      (html || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 2000) || 'No content';
    await trans.sendMail({
      from: config.smtp.from,
      to: Array.isArray(to) ? to.join(', ') : to,
      subject,
      text,
      html: html || '<p>No content</p>',
      ...inboxFriendlyOptions()
    });
    return true;
  }
  console.log('[Mail] (no SMTP):', {
    to: Array.isArray(to) ? to.length : 1,
    subject
  });
  return false;
};
