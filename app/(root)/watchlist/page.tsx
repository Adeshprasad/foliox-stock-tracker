import Link from "next/link";
import { Suspense } from "react";
import { Star, TrendingDown, TrendingUp } from "lucide-react";
import RemoveFromWatchlistButton from "@/components/RemoveFromWatchlistButton";
import WatchlistNews from "@/components/WatchlistNews";
import { getUserWatchlist } from "@/lib/actions/watchlist.actions";
import { getWatchlistStocksData } from "@/lib/actions/finnhub.actions";
import { getChangeColorClass } from "@/lib/utils";

const TABLE_HEADERS = ["Company", "Symbol", "Price", "Change", "Market Cap", "P/E Ratio", ""];

const PageHeader = ({ count }: { count?: number }) => (
    <div className="space-y-1">
        <h1 className="watchlist-title">Watchlist</h1>
        {count !== undefined && (
            <p className="text-sm text-gray-500">
                {count} {count === 1 ? "stock" : "stocks"} you&apos;re tracking
            </p>
        )}
    </div>
);

const NewsSection = ({ symbols }: { symbols: string[] }) => (
    <Suspense fallback={<p className="text-gray-500">Loading news...</p>}>
        <WatchlistNews symbols={symbols} />
    </Suspense>
);

// Reads the user's session, so it lives inside a Suspense boundary
async function WatchlistContent() {
    const items = await getUserWatchlist();

    if (items.length === 0) {
        return (
            <>
                <PageHeader count={0} />
                <div className="watchlist-empty-container">
                    <div className="watchlist-empty">
                        <Star className="watchlist-star" />
                        <h2 className="empty-title">Your watchlist is empty</h2>
                        <p className="empty-description">
                            Open any stock and tap &quot;Add to Watchlist&quot; to track it here.
                            Tip: press Ctrl/⌘ + K to search for stocks.
                        </p>
                    </div>
                </div>
                <NewsSection symbols={[]} />
            </>
        );
    }

    const stocks = await getWatchlistStocksData(items);

    return (
        <>
            <PageHeader count={stocks.length} />
            <div className="watchlist-table">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="table-header-row">
                                {TABLE_HEADERS.map((header, i) => (
                                    <th key={i} className="table-header p-4 whitespace-nowrap text-sm">
                                        {header}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {stocks.map((stock) => {
                                const up = (stock.changePercent ?? 0) > 0;
                                const down = (stock.changePercent ?? 0) < 0;
                                return (
                                    <tr key={stock.symbol} className="table-row">
                                        <td className="table-cell p-4 pl-4">
                                            <Link
                                                href={`/stocks/${stock.symbol}`}
                                                className="hover:text-yellow-500 transition-colors"
                                            >
                                                {stock.company}
                                            </Link>
                                        </td>
                                        <td className="table-cell p-4 text-gray-400">{stock.symbol}</td>
                                        <td className="table-cell p-4 whitespace-nowrap">{stock.priceFormatted}</td>
                                        <td className="table-cell p-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center gap-1.5 ${getChangeColorClass(stock.changePercent)}`}>
                                                {up && <TrendingUp className="h-4 w-4" />}
                                                {down && <TrendingDown className="h-4 w-4" />}
                                                {stock.changeFormatted}
                                            </span>
                                        </td>
                                        <td className="table-cell p-4 whitespace-nowrap">{stock.marketCap}</td>
                                        <td className="table-cell p-4">{stock.peRatio}</td>
                                        <td className="table-cell p-4 text-right">
                                            <RemoveFromWatchlistButton symbol={stock.symbol} />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
            <NewsSection symbols={stocks.map((s) => s.symbol)} />
        </>
    );
}

export default function WatchlistPage() {
    return (
        <section className="space-y-6">
            <Suspense
                fallback={
                    <>
                        <PageHeader />
                        <p className="text-gray-500">Loading your watchlist...</p>
                    </>
                }
            >
                <WatchlistContent />
            </Suspense>
        </section>
    );
}