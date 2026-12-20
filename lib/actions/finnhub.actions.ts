'use server';

import {
    getDateRange,
    validateArticle,
    formatArticle,
    formatPrice,
    formatChangePercent,
    formatMarketCapValue,
} from '@/lib/utils';
import { POPULAR_STOCK_SYMBOLS } from '@/lib/constants';
import { cache } from 'react';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

async function fetchJSON<T>(url: string, revalidateSeconds?: number): Promise<T> {
    const options: RequestInit & { next?: { revalidate?: number } } = revalidateSeconds
        ? { cache: 'force-cache', next: { revalidate: revalidateSeconds } }
        : { cache: 'no-store' };

    const res = await fetch(url, options);
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Fetch failed ${res.status}: ${text}`);
    }
    return (await res.json()) as T;
}

export { fetchJSON };

export async function getNews(symbols?: string[]): Promise<MarketNewsArticle[]> {
    try {
        const range = getDateRange(5);
        const token = process.env.FINNHUB_API_KEY;
        if (!token) {
            throw new Error('FINNHUB API key is not configured');
        }
        const cleanSymbols = (symbols || [])
            .map((s) => s?.trim().toUpperCase())
            .filter((s): s is string => Boolean(s));

        const maxArticles = 6;

        // If we have symbols, try to fetch company news per symbol and round-robin select
        if (cleanSymbols.length > 0) {
            const perSymbolArticles: Record<string, RawNewsArticle[]> = {};

            await Promise.all(
                cleanSymbols.map(async (sym) => {
                    try {
                        const url = `${FINNHUB_BASE_URL}/company-news?symbol=${encodeURIComponent(sym)}&from=${range.from}&to=${range.to}&token=${token}`;
                        const articles = await fetchJSON<RawNewsArticle[]>(url, 300);
                        perSymbolArticles[sym] = (articles || []).filter(validateArticle);
                    } catch (e) {
                        console.error('Error fetching company news for', sym, e);
                        perSymbolArticles[sym] = [];
                    }
                })
            );

            const collected: MarketNewsArticle[] = [];
            // Round-robin up to 6 picks
            for (let round = 0; round < maxArticles; round++) {
                for (let i = 0; i < cleanSymbols.length; i++) {
                    const sym = cleanSymbols[i];
                    const list = perSymbolArticles[sym] || [];
                    if (list.length === 0) continue;
                    const article = list.shift();
                    if (!article || !validateArticle(article)) continue;
                    collected.push(formatArticle(article, true, sym, round));
                    if (collected.length >= maxArticles) break;
                }
                if (collected.length >= maxArticles) break;
            }

            if (collected.length > 0) {
                // Sort by datetime desc
                collected.sort((a, b) => (b.datetime || 0) - (a.datetime || 0));
                return collected.slice(0, maxArticles);
            }
            // If none collected, fall through to general news
        }

        // General market news fallback or when no symbols provided
        const generalUrl = `${FINNHUB_BASE_URL}/news?category=general&token=${token}`;
        const general = await fetchJSON<RawNewsArticle[]>(generalUrl, 300);

        const seen = new Set<string>();
        const unique: RawNewsArticle[] = [];
        for (const art of general || []) {
            if (!validateArticle(art)) continue;
            const key = `${art.id}-${art.url}-${art.headline}`;
            if (seen.has(key)) continue;
            seen.add(key);
            unique.push(art);
            if (unique.length >= 20) break; // cap early before final slicing
        }

        const formatted = unique.slice(0, maxArticles).map((a, idx) => formatArticle(a, false, undefined, idx));
        return formatted;
    } catch (err) {
        console.error('getNews error:', err);
        throw new Error('Failed to fetch news');
    }
}

export const searchStocks = cache(async (query?: string): Promise<StockWithWatchlistStatus[]> => {
    try {
        const token = process.env.FINNHUB_API_KEY;
        if (!token) {
            // If no token, log and return empty to avoid throwing per requirements
            console.error('Error in stock search:', new Error('FINNHUB API key is not configured'));
            return [];
        }

        const trimmed = typeof query === 'string' ? query.trim() : '';

        let results: FinnhubSearchResult[] = [];
        const exchangeMap = new WeakMap<FinnhubSearchResult, string | undefined>();

        if (!trimmed) {
            // Fetch top 10 popular symbols' profiles
            const top = POPULAR_STOCK_SYMBOLS.slice(0, 10);
            const profiles = await Promise.all(
                top.map(async (sym) => {
                    try {
                        const url = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(sym)}&token=${token}`;
                        // Revalidate every hour
                        const profile = await fetchJSON<ProfileData>(url, 3600);
                        return { sym, profile } as { sym: string; profile: ProfileData | null };
                    } catch (e) {
                        console.error('Error fetching profile2 for', sym, e);
                        return { sym, profile: null } as { sym: string; profile: ProfileData | null };
                    }
                })
            );

            results = profiles
                .map(({ sym, profile }) => {
                    const symbol = sym.toUpperCase();
                    const name: string | undefined = profile?.name || profile?.ticker || undefined;
                    const exchange: string | undefined = profile?.exchange || undefined;
                    if (!name) return undefined;
                    const r: FinnhubSearchResult = {
                        symbol,
                        description: name,
                        displaySymbol: symbol,
                        type: 'Common Stock',
                    };
                    exchangeMap.set(r, exchange);
                    return r;
                })
                .filter((x): x is FinnhubSearchResult => Boolean(x));
        } else {
            const url = `${FINNHUB_BASE_URL}/search?q=${encodeURIComponent(trimmed)}&token=${token}`;
            const data = await fetchJSON<FinnhubSearchResponse>(url, 1800);
            results = Array.isArray(data?.result) ? data.result : [];
        }

        const mapped: StockWithWatchlistStatus[] = results
            .map((r) => {
                const upper = (r.symbol || '').toUpperCase();
                const name = r.description || upper;
                const exchangeFromDisplay = (r.displaySymbol as string | undefined) || undefined;
                const exchangeFromProfile = exchangeMap.get(r) || undefined;
                const exchange = exchangeFromDisplay || exchangeFromProfile || 'US';
                const type = r.type || 'Stock';
                const item: StockWithWatchlistStatus = {
                    symbol: upper,
                    name,
                    exchange,
                    type,
                    isInWatchlist: false,
                };
                return item;
            })
            .slice(0, 15);

        return mapped;
    } catch (err) {
        console.error('Error in stock search:', err);
        return [];
    }
});

// Look up a company's display name (falls back to the ticker if unavailable)
export const getCompanyName = cache(async (symbol: string): Promise<string> => {
    const upper = symbol?.trim().toUpperCase();
    if (!upper) return '';

    try {
        const token = process.env.FINNHUB_API_KEY;
        if (!token) return upper;

        const url = `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(upper)}&token=${token}`;
        const profile = await fetchJSON<ProfileData>(url, 3600);
        return profile?.name || upper;
    } catch (err) {
        console.error('getCompanyName error:', err);
        return upper;
    }
});


// Fetch price, change, market cap and P/E for each watchlist item.
// Every request is allowed to fail on its own: a missing value just shows as N/A.
export async function getWatchlistStocksData(
    items: { symbol: string; company: string; addedAt: Date }[]
): Promise<StockWithData[]> {
    const token = process.env.FINNHUB_API_KEY;

    const safeFetch = async <T,>(url: string, revalidate?: number): Promise<T | null> => {
        try {
            return await fetchJSON<T>(url, revalidate);
        } catch (err) {
            console.error('Finnhub request failed:', url.split('&token=')[0], err);
            return null;
        }
    };

    return Promise.all(
        items.map(async (item) => {
            const sym = encodeURIComponent(item.symbol);

            const [quote, profile, financials] = token
                ? await Promise.all([
                    safeFetch<QuoteData>(`${FINNHUB_BASE_URL}/quote?symbol=${sym}&token=${token}`), // live, never cached
                    safeFetch<ProfileData>(`${FINNHUB_BASE_URL}/stock/profile2?symbol=${sym}&token=${token}`, 3600),
                    safeFetch<FinancialsData>(`${FINNHUB_BASE_URL}/stock/metric?symbol=${sym}&metric=all&token=${token}`, 3600),
                ])
                : [null, null, null];

            const price = typeof quote?.c === 'number' && quote.c > 0 ? quote.c : undefined;
            const change = typeof quote?.dp === 'number' ? quote.dp : undefined;
            const pe = financials?.metric?.peTTM ?? financials?.metric?.peBasicExclExtraTTM;
            // Finnhub reports market cap in millions of USD
            const marketCapUsd = (profile?.marketCapitalization ?? 0) * 1e6;

            return {
                symbol: item.symbol,
                company: item.company,
                addedAt: item.addedAt,
                currentPrice: price,
                changePercent: change,
                priceFormatted: price !== undefined ? formatPrice(price) : 'N/A',
                changeFormatted:
                    change === undefined ? 'N/A' : change === 0 ? '0.00%' : formatChangePercent(change),
                marketCap: formatMarketCapValue(marketCapUsd),
                peRatio: typeof pe === 'number' && Number.isFinite(pe) ? pe.toFixed(2) : 'N/A',
            };
        })
    );
}

// Latest price for each symbol, in one pass (used by the price-alert job).
// Symbols that fail or have no price are simply left out of the result.
export async function getQuotePrices(symbols: string[]): Promise<Record<string, number>> {
    const token = process.env.FINNHUB_API_KEY;
    const unique = [...new Set(symbols.map((s) => s?.trim().toUpperCase()).filter(Boolean))];
    const prices: Record<string, number> = {};
    if (!token || unique.length === 0) return prices;

    // Small batches keep us well under Finnhub's per-minute rate limit
    const BATCH_SIZE = 10;
    for (let i = 0; i < unique.length; i += BATCH_SIZE) {
        const batch = unique.slice(i, i + BATCH_SIZE);
        await Promise.all(
            batch.map(async (symbol) => {
                try {
                    const quote = await fetchJSON<QuoteData>(
                        `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${token}`
                    );
                    if (typeof quote?.c === 'number' && quote.c > 0) prices[symbol] = quote.c;
                } catch (err) {
                    console.error('getQuotePrices failed for', symbol, err);
                }
            })
        );
    }
    return prices;
}