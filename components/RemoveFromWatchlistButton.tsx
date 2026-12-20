"use client";

import { useTransition } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { removeFromWatchlist } from "@/lib/actions/watchlist.actions";

// Small trash-icon button used in watchlist table rows.
// The server action revalidates /watchlist, so the row disappears once it succeeds.
const RemoveFromWatchlistButton = ({ symbol }: { symbol: string }) => {
    const [isPending, startTransition] = useTransition();

    const handleRemove = () => {
        startTransition(async () => {
            const result = await removeFromWatchlist(symbol);
            if (!result.success) {
                toast.error(result.error ?? "Failed to remove from watchlist");
                return;
            }
            toast.success(`${symbol} removed from watchlist`);
        });
    };

    return (
        <button
            type="button"
            onClick={handleRemove}
            disabled={isPending}
            title={`Remove ${symbol} from watchlist`}
            aria-label={`Remove ${symbol} from watchlist`}
            className="p-2 rounded-md text-gray-500 hover:text-red-400 hover:bg-gray-600/40 transition-colors cursor-pointer disabled:opacity-50"
        >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
    );
};

export default RemoveFromWatchlistButton;