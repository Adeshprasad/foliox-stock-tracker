import nodemailer from "nodemailer";
import {
    NEWS_SUMMARY_EMAIL_TEMPLATE,
    STOCK_ALERT_LOWER_EMAIL_TEMPLATE,
    STOCK_ALERT_UPPER_EMAIL_TEMPLATE,
    WELCOME_EMAIL_TEMPLATE,
} from "@/lib/nodemailer/templates";
import { formatPrice } from "@/lib/utils";

export const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.NODEMAILER_EMAIL!,
        pass: process.env.NODEMAILER_PASSWORD!,
    }
})

// Gmail only sends from the authenticated account, so use the same address
const FROM_EMAIL = process.env.NODEMAILER_EMAIL!;

// Escape text that comes from users before putting it into HTML
export const escapeHtml = (value: string) =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

// Replace EVERY {{placeholder}} in a template. Uses a function so special
// replacement patterns like "$&" or "$$" in the values are inserted literally.
// Unknown placeholders are left untouched.
export const fillTemplate = (template: string, values: Record<string, string>) =>
    template.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
        Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    );

export const sendWelcomeEmail = async ({ email, name, intro }: WelcomeEmailData) => {
    const htmlTemplate = fillTemplate(WELCOME_EMAIL_TEMPLATE, {
        name: escapeHtml(name), // user-provided: escape
        intro,                  // AI-generated HTML: inserted as-is on purpose
    });

    const mailOptions = {
        from: `"FolioX" <${FROM_EMAIL}>`,
        to: email,
        subject: 'Welcome to FolioX - your stock market toolkit is ready!',
        text: 'Thanks for joining FolioX',
        html: htmlTemplate
    }

    await transporter.sendMail(mailOptions);
}

export const sendNewsSummaryEmail = async (
    { email, date, newsContent }: { email: string; date: string; newsContent: string }
): Promise<void> => {
    const htmlTemplate = fillTemplate(NEWS_SUMMARY_EMAIL_TEMPLATE, {
        date,
        newsContent, // AI-generated HTML: inserted as-is on purpose
    });

    const mailOptions = {
        from: `"FolioX News" <${FROM_EMAIL}>`,
        to: email,
        subject: `📈 Market News Summary Today - ${date}`,
        text: `Today's market news summary from FolioX`,
        html: htmlTemplate,
    };

    await transporter.sendMail(mailOptions);
};

export const sendStockAlertEmail = async (
    { email, symbol, company, currentPrice, targetPrice, alertType }: {
        email: string;
        symbol: string;
        company: string;
        currentPrice: number;
        targetPrice: number;
        alertType: 'upper' | 'lower';
    }
): Promise<void> => {
    const isUpper = alertType === 'upper';

    // Market time, with the zone shown so the email is unambiguous
    const timestamp = new Date().toLocaleString('en-US', {
        timeZone: 'America/New_York',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
    });

    const htmlTemplate = fillTemplate(isUpper ? STOCK_ALERT_UPPER_EMAIL_TEMPLATE : STOCK_ALERT_LOWER_EMAIL_TEMPLATE, {
        symbol: escapeHtml(symbol),
        company: escapeHtml(company),
        currentPrice: formatPrice(currentPrice),
        targetPrice: formatPrice(targetPrice),
        timestamp,
    });

    const subject = isUpper
        ? `📈 ${symbol} rose to ${formatPrice(currentPrice)} - your upper alert triggered`
        : `📉 ${symbol} fell to ${formatPrice(currentPrice)} - your lower alert triggered`;

    await transporter.sendMail({
        from: `"FolioX Alerts" <${FROM_EMAIL}>`,
        to: email,
        subject,
        text: `${symbol} is now ${formatPrice(currentPrice)} (your ${alertType} target: ${formatPrice(targetPrice)}).`,
        html: htmlTemplate,
    });
};