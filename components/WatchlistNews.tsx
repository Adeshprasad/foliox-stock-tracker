import { getNews } from "@/lib/actions/finnhub.actions";
import { formatTimeAgo } from "@/lib/utils";

// Server component: news for the user's watchlist symbols
// (getNews falls back to general market news when there are no symbols)
const WatchlistNews = async ({ symbols }: { symbols: string[] }) => {
    let news: MarketNewsArticle[] = [];
    let failed = false;

    try {
        news = await getNews(symbols);
    } catch (err) {
        console.error("WatchlistNews error:", err);
        failed = true;
    }

    const title = symbols.length > 0 ? "News for your watchlist" : "Market news";

    return (
        <section className="space-y-4">
            <h2 className="watchlist-title">{title}</h2>

            {failed || news.length === 0 ? (
                <p className="text-gray-500">
                    {failed ? "Couldn't load news right now. Please try again later." : "No news available right now."}
                </p>
            ) : (
                <div className="watchlist-news">
                    {news.map((article) => (
                        <a
                            key={article.id}
                            href={article.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="news-item flex flex-col"
                        >
                            {article.related && <span className="news-tag">{article.related}</span>}
                            <h3 className="news-title">{article.headline}</h3>
                            <div className="news-meta">
                                <span>{article.source}</span>
                                <span className="mx-2">•</span>
                                <span>{formatTimeAgo(article.datetime)}</span>
                            </div>
                            <p className="news-summary">{article.summary}</p>
                            <span className="news-cta">Read more →</span>
                        </a>
                    ))}
                </div>
            )}
        </section>
    );
};

export default WatchlistNews;