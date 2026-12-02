import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { isValidEmail } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";

// Vercel rejects request bodies over 4.5 MB before this route runs, so stay below that.
const MAX_HTML_LENGTH = 20_000;
const MAX_PDF_BASE64_LENGTH = 4_000_000;

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Ungültige E-Mail-Anfrage." }, { status: 400 });
    }

    const { to, subject, html, pdfBase64, pdfFilename } = body as Record<string, unknown>;
    const recipient = typeof to === "string" ? to.trim() : "";
    const mailSubject = typeof subject === "string" ? subject.trim() : "";
    const mailHtml = typeof html === "string" ? html : "";
    const attachment = typeof pdfBase64 === "string" ? pdfBase64 : "";

    if (!isValidEmail(recipient) || /[,;\r\n]/.test(recipient)) {
      return NextResponse.json({ error: "Die E-Mail-Adresse des Mieters ist ungültig." }, { status: 400 });
    }

    if (!mailSubject.startsWith("Sommarbukt") || mailSubject.length > 200 || /[\r\n]/.test(mailSubject)) {
      return NextResponse.json({ error: "Der E-Mail-Betreff ist ungültig." }, { status: 400 });
    }

    if (!mailHtml || mailHtml.length > MAX_HTML_LENGTH) {
      return NextResponse.json({ error: "Der E-Mail-Inhalt ist ungültig oder zu groß." }, { status: 400 });
    }

    if (attachment.length > MAX_PDF_BASE64_LENGTH) {
      return NextResponse.json({ error: PDF_TOO_LARGE }, { status: 413 });
    }
    if (!attachment || !/^[A-Za-z0-9+/=]+$/.test(attachment)) {
      return NextResponse.json({ error: "Der PDF-Anhang ist ungültig." }, { status: 400 });
    }

    const safeFilename = sanitizePdfFilename(pdfFilename);

    const host = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const port = Number(process.env.SMTP_PORT) || 587;

    if (!host || !smtpUser || !smtpPass) {
      return NextResponse.json({ error: "Die SMTP-Einstellungen sind unvollständig." }, { status: 500 });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
      requireTLS: port === 587,
      // Fail fast instead of nodemailer's multi-minute defaults, so the button doesn't hang.
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
    });

    await transporter.sendMail({
      from: `"Sommarbukt" <${smtpUser}>`,
      to: recipient,
      subject: mailSubject,
      html: mailHtml,
      attachments: [{
        filename: safeFilename,
        content: Buffer.from(attachment, "base64"),
        contentType: "application/pdf",
      }],
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Email error:", error);
    return NextResponse.json({ error: "Die E-Mail konnte nicht gesendet werden." }, { status: 500 });
  }
}

const PDF_TOO_LARGE = "Das PDF ist zu groß für eine E-Mail (zu viele Fotos). Bitte herunterladen und selbst verschicken.";

function sanitizePdfFilename(value: unknown) {
  const fallback = "sommarbukt-miete.pdf";
  if (typeof value !== "string" || !value.trim()) return fallback;

  const cleaned = value
    .trim()
    .replace(/[\\/:*?"<>|\r\n]/g, "-")
    .replace(/\s+/g, "-")
    .slice(0, 120);

  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned}.pdf`;
}
