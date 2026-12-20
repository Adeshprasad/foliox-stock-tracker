import Link from "next/link";
import { Suspense } from "react";
import { Star, TrendingDown, TrendingUp } from "lucide-react";
import RemoveFromWatchlistButton from "@/components/RemoveFromWatchlistButton";
import AddAlertButton from "@/components/AddAlertButton";
import AlertsList from "@/components/AlertsList";
import WatchlistNews from "@/components/WatchlistNews";
import { getUserWatchlist } from "@/lib/actions/watchlist.actions";
import { getUserAlerts } from "@/lib/actions/alert.actions";
import { getWatchlistStocksData } from "@/lib/actions/finnhub.actions";
import { getChangeColorClass } from "@/lib/utils";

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

const EmptyState = () => (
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
);

const StocksTable = ({ stocks }: { stocks: StockWithData[] }) => (
    <div className="watchlist-table">
        <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead>
                    <tr className="table-header-row">
                        <th className="table-header p-4 whitespace-nowrap text-sm">Company</th>
                        <th className="table-header p-4 whitespace-nowrap text-sm">Symbol</th>
                        <th className="table-header p-4 whitespace-nowrap text-sm">Price</th>
                        <th className="table-header p-4 whitespace-nowrap text-sm">Change</th>
                        <th className="table-header p-4 whitespace-nowrap text-sm hidden xl:table-cell">Market Cap</th>
                        <th className="table-header p-4 whitespace-nowrap text-sm hidden xl:table-cell">P/E Ratio</th>
                        <th className="table-header p-4 whitespace-nowrap text-sm text-right">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {stocks.map((stock) => {
                        const up = (stock.changePercent ?? 0) > 0;
                        const down = (stock.changePercent ?? 0) < 0;
                        return (
                            <tr key={stock.symbol} className="table-row">
                                <td className="table-cell p-4 pl-4">
                                    <Link href={`/stocks/${stock.symbol}`} className="hover:text-yellow-500 transition-colors">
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
                                <td className="table-cell p-4 whitespace-nowrap hidden xl:table-cell">{stock.marketCap}</td>
                                <td className="table-cell p-4 hidden xl:table-cell">{stock.peRatio}</td>
                                <td className="table-cell p-4">
                                    <div className="flex items-center justify-end gap-1">
                                        <AddAlertButton
                                            symbol={stock.symbol}
                                            company={stock.company}
                                            currentPrice={stock.currentPrice}
                                        />
                                        <RemoveFromWatchlistButton symbol={stock.symbol} />
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    </div>
);

// Reads the user's session, so it lives inside a Suspense boundary
async function WatchlistContent() {
    const [items, alerts] = await Promise.all([getUserWatchlist(), getUserAlerts()]);
    const stocks = items.length > 0 ? await getWatchlistStocksData(items) : [];

    // Show the live price next to each alert when the stock is on the watchlist
    const priceBySymbol = new Map(stocks.map((s) => [s.symbol, s.currentPrice]));
    const alertsWithPrice = alerts.map((a) => ({ ...a, currentPrice: priceBySymbol.get(a.symbol) }));

    return (
        <>
            <PageHeader count={items.length} />
            <div className="flex flex-col gap-8 lg:grid lg:grid-cols-3">
                <div className="lg:col-span-2 min-w-0 space-y-8">
                    {items.length === 0 ? <EmptyState /> : <StocksTable stocks={stocks} />}
                    <NewsSection symbols={stocks.map((s) => s.symbol)} />
                </div>
                <div className="lg:col-span-1 min-w-0">
                    <AlertsList alerts={alertsWithPrice} />
                </div>
            </div>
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