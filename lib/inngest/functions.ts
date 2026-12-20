import { inngest } from "@/lib/inngest/client";
import { NEWS_SUMMARY_EMAIL_PROMPT, PERSONALIZED_WELCOME_EMAIL_PROMPT } from "@/lib/inngest/prompts";
import { sendNewsSummaryEmail, sendStockAlertEmail, sendWelcomeEmail } from "@/lib/nodemailer";
import { getAllUsersForNewsEmail, getUserContactById } from "@/lib/actions/user.actions";
import { getWatchlistSymbolsByEmail } from "@/lib/actions/watchlist.actions";
import { getNews, getQuotePrices } from "@/lib/actions/finnhub.actions";
import { connectToDatabase } from "@/database/mongoose";
import { Alert } from "@/database/models/alert.model";
import { getFormattedTodayDate } from "@/lib/utils";

export const sendSignUpEmail = inngest.createFunction(
    { id: 'sign-up-email', triggers: [{ event: 'app/user.created' }] },
    async ({ event, step }) => {
        const userProfile = `
            - Country: ${event.data.country}
            - Investment goals: ${event.data.investmentGoals}
            - Risk tolerance: ${event.data.riskTolerance}
            - Preferred industry: ${event.data.preferredIndustry}
        `

        const prompt = PERSONALIZED_WELCOME_EMAIL_PROMPT.replace('{{userProfile}}', userProfile)

        const response = await step.ai.infer('generate-welcome-intro', {
            model: step.ai.models.gemini({ model: 'gemini-3.5-flash-lite' }),
            body: {
                contents: [
                    {
                        role: 'user',
                        parts: [
                            { text: prompt }
                        ]
                    }]
            }
        })

        await step.run('send-welcome-email', async () => {
            const part = response.candidates?.[0]?.content?.parts?.[0];
            const introText = (part && 'text' in part ? part.text : null) ||'Thanks for joining FolioX. You now have the tools to track markets and make smarter moves.'

            const { data: { email, name } } = event;

            return await sendWelcomeEmail({ email, name, intro: introText });
        })

        return {
            success: true,
            message: 'Welcome email sent successfully'
        }
    }
)

export const sendDailyNewsSummary = inngest.createFunction(
    { id: 'daily-news-summary', triggers: [{ event: 'app/send.daily.news' }, { cron: 'TZ=Asia/Kolkata 0 12 * * *' }] },
    async ({ step }) => {
        // Step #1: Get all users for news delivery
        const users = await step.run('get-all-users', getAllUsersForNewsEmail)

        if(!users || users.length === 0) return { success: false, message: 'No users found for news email' };

        // Step #2: For each user, get watchlist symbols -> fetch news (fallback to general)
        const results = await step.run('fetch-user-news', async () => {
            const perUser: Array<{ user: UserForNewsEmail; articles: MarketNewsArticle[] }> = [];
            for (const user of users as UserForNewsEmail[]) {
                try {
                    const symbols = await getWatchlistSymbolsByEmail(user.email);
                    let articles = await getNews(symbols);
                    // Enforce max 6 articles per user
                    articles = (articles || []).slice(0, 6);
                    // If still empty, fallback to general
                    if (!articles || articles.length === 0) {
                        articles = await getNews();
                        articles = (articles || []).slice(0, 6);
                    }
                    perUser.push({ user, articles });
                } catch (e) {
                    console.error('daily-news: error preparing user news', user.email, e);
                    perUser.push({ user, articles: [] });
                }
            }
            return perUser;
        });

        // Step #3: (placeholder) Summarize news via AI
        const userNewsSummaries: { user: UserForNewsEmail; newsContent: string | null }[] = [];

        for (const { user, articles } of results) {
            try {
                const prompt = NEWS_SUMMARY_EMAIL_PROMPT.replace('{{newsData}}', JSON.stringify(articles, null, 2));

                const response = await step.ai.infer(`summarize-news-${user.email}`, {
                    model: step.ai.models.gemini({ model: 'gemini-3.5-flash-lite' }),
                    body: {
                        contents: [{ role: 'user', parts: [{ text:prompt }]}]
                    }
                });

                const part = response.candidates?.[0]?.content?.parts?.[0];
                const newsContent = (part && 'text' in part ? part.text : null) || 'No market news.'

                userNewsSummaries.push({ user, newsContent });
            } catch (e) {
                console.error('Failed to summarize news for : ', user.email);
                userNewsSummaries.push({ user, newsContent: null });
            }
        }

        // Step #4: (placeholder) Send the emails
        await step.run('send-news-emails', async () => {
            await Promise.all(
                userNewsSummaries.map(async ({ user, newsContent}) => {
                    if(!newsContent) return false;

                    return await sendNewsSummaryEmail({ email: user.email, date: getFormattedTodayDate(), newsContent })
                })
            )
        })

        return { success: true, message: 'Daily news summary emails sent successfully' }
    }
)


// Checks every active price alert and emails the user when one is hit.
// Runs every 10 minutes during US market hours (Mon-Fri), plus on demand via the
// "app/check.alerts" event for testing.
export const checkPriceAlerts = inngest.createFunction(
    { id: 'check-price-alerts', triggers: [{ event: 'app/check.alerts' }, { cron: 'TZ=America/New_York */10 9-16 * * 1-5' }] },
    async ({ step }) => {
        // Step #1: all alerts that are still waiting to fire
        const alerts = await step.run('load-active-alerts', async () => {
            await connectToDatabase();
            const docs = await Alert.find({ active: true }).lean();
            return docs.map((a) => ({
                id: String(a._id),
                userId: a.userId,
                symbol: a.symbol,
                company: a.company,
                alertType: a.alertType,
                threshold: a.threshold,
            }));
        });

        if (alerts.length === 0) return { success: true, checked: 0, triggered: 0, sent: 0 };

        // Step #2: one price lookup per unique symbol (not per alert)
        const symbols = [...new Set(alerts.map((a) => a.symbol))];
        const prices = await step.run('fetch-quotes', () => getQuotePrices(symbols));

        // Step #3: which alerts crossed their line?
        const triggered = alerts.filter((a) => {
            const price = prices[a.symbol];
            if (price === undefined) return false;
            return a.alertType === 'upper' ? price >= a.threshold : price <= a.threshold;
        });

        // Step #4: one step per alert, so a failed email retries on its own
        let sent = 0;
        for (const alert of triggered) {
            const outcome = await step.run(`trigger-alert-${alert.id}`, async () => {
                const price = prices[alert.symbol];
                await connectToDatabase();

                // Claim the alert first: if two runs overlap, only one gets it
                const claimed = await Alert.findOneAndUpdate(
                    { _id: alert.id, active: true },
                    { $set: { active: false, triggeredAt: new Date(), triggeredPrice: price } }
                );
                if (!claimed) return 'skipped';

                const user = await getUserContactById(alert.userId);
                if (!user) {
                    console.warn('price-alerts: no email found for user', alert.userId);
                    return 'no-email';
                }

                try {
                    await sendStockAlertEmail({
                        email: user.email,
                        symbol: alert.symbol,
                        company: alert.company,
                        currentPrice: price,
                        targetPrice: alert.threshold,
                        alertType: alert.alertType,
                    });
                    return 'sent';
                } catch (e) {
                    // Email failed: re-arm the alert so the retry (or next run) can try again
                    await Alert.updateOne(
                        { _id: alert.id },
                        { $set: { active: true, triggeredAt: null, triggeredPrice: null } }
                    );
                    throw e;
                }
            });

            if (outcome === 'sent') sent++;
        }

        return { success: true, checked: alerts.length, triggered: triggered.length, sent };
    }
)