"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import AlertModal from "@/components/AlertModal";

// Bell icon in each watchlist row: opens the "create alert" modal for that stock
const AddAlertButton = ({ symbol, company, currentPrice }: { symbol: string; company: string; currentPrice?: number }) => {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                title={`Create a price alert for ${symbol}`}
                aria-label={`Create a price alert for ${symbol}`}
                className="p-2 rounded-md text-gray-500 hover:text-yellow-500 hover:bg-gray-600/40 transition-colors cursor-pointer"
            >
                <Bell className="h-4 w-4" />
            </button>
            <AlertModal open={open} setOpen={setOpen} symbol={symbol} company={company} currentPrice={currentPrice} />
        </>
    );
};

export default AddAlertButton;