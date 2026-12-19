// Magic-link email sender. Production sign-in never exposes one-time codes in API responses.
export async function sendMagicLink(env, email, code, origin) {
  const link = `${origin}/verify.html?code=${code}`;
  const html = `
  <div style="font-family:Georgia,serif;background:#0b0b0f;color:#f5f1e8;padding:32px;border-radius:12px;max-width:480px;margin:auto">
    <p style="letter-spacing:4px;color:#c9a227;font-size:12px;margin:0 0 8px">JJ_THE ONE</p>
    <h1 style="font-weight:400;font-size:26px;margin:0 0 16px">Your magic link</h1>
    <p style="color:#b9b3a6;line-height:1.6">Click below to sign in. No password needed. The link expires in 15 minutes.</p>
    <a href="${link}" style="display:inline-block;background:#c9a227;color:#0b0b0f;font-weight:700;padding:14px 28px;border-radius:8px;text-decoration:none;letter-spacing:1px;margin:16px 0">SIGN IN</a>
    <p style="color:#6e6a60;font-size:12px">If you didn't request this, ignore this email.</p>
  </div>`;
  if (!env.EMAIL_API_KEY) throw new Error("Magic-link email is not configured. Add the EMAIL_API_KEY Worker secret.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.EMAIL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM || "JJ_THE ONE <onboarding@resend.dev>",
      to: [email],
      subject: "Your JJ_THE ONE magic link",
      html,
    }),
  });
  if (!res.ok) throw new Error("Email send failed: " + res.status);
  return { dev: false };
}
