using System.Net;

namespace SafeDriveAuth.Api.Email;

/// <summary>The "reset your password" e-mail, in HTML and plain text.</summary>
public static class PasswordResetEmail
{
    public const string Subject = "Reset your SafeDrive password";

    public static (string Html, string Text) Build(string fullName, string link, int minutes)
    {
        var name = WebUtility.HtmlEncode(fullName);
        var href = WebUtility.HtmlEncode(link);

        var html = $"""
            <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
              <div style="background:#0f1b33;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;font-size:20px;font-weight:700">SafeDrive</div>
              <div style="border:1px solid #e5e7eb;border-top:0;padding:24px;border-radius:0 0 12px 12px">
                <p>Hello {name},</p>
                <p>We received a request to reset the password of your SafeDrive account.</p>
                <p style="margin:28px 0">
                  <a href="{href}" style="background:#2563eb;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600">Set a new password</a>
                </p>
                <p style="color:#475569">This link works once and expires in {minutes} minutes.
                  If you did not ask for it, you can ignore this e-mail: your password stays the same.</p>
                <p style="color:#94a3b8;font-size:12px;word-break:break-all">If the button does not work, open this address:<br>{href}</p>
              </div>
            </div>
            """;

        var text = $"""
            Hello {fullName},

            We received a request to reset the password of your SafeDrive account.
            Set a new password here (works once, expires in {minutes} minutes):
            {link}

            If you did not ask for it, you can ignore this e-mail: your password stays the same.
            """;

        return (html, text);
    }
}
