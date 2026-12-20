"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import AlertModal from "@/components/AlertModal";
import { deleteAlert } from "@/lib/actions/alert.actions";
import { formatPrice } from "@/lib/utils";
import type { AlertRecord } from "@/database/models/alert.model";

export type AlertWithPrice = AlertRecord & { currentPrice?: number };

const formatDate = (d: Date | null) =>
    d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

const AlertRow = ({ alert, onEdit }: { alert: AlertWithPrice; onEdit: (a: AlertWithPrice) => void }) => {
    const [isPending, startTransition] = useTransition();

    const handleDelete = () => {
        startTransition(async () => {
            const result = await deleteAlert(alert.id);
            if (!result.success) {
                toast.error(result.error ?? "Failed to delete alert");
                return;
            }
            toast.success("Alert deleted");
        });
    };

    const condition = alert.alertType === "upper" ? "rises to or above" : "falls to or below";

    return (
        <div className={`alert-item ${alert.active ? "" : "opacity-70"}`}>
            <h3 className="alert-name">{alert.alertName}</h3>

            <div className="alert-details">
                <div>
                    <p className="alert-company">{alert.company}</p>
                    <p className="text-xs text-gray-500">{alert.symbol}</p>
                </div>
                {alert.currentPrice !== undefined && <p className="alert-price">{formatPrice(alert.currentPrice)}</p>}
            </div>

            <div className="alert-actions">
                <div className="space-y-1">
                    <p className="text-sm text-gray-300">
                        When price {condition} <span className="font-semibold text-gray-100">{formatPrice(alert.threshold)}</span>
                    </p>
                    {alert.active ? (
                        <p className="text-xs text-green-500">Active</p>
                    ) : (
                        <p className="text-xs text-gray-500">
                            Triggered {formatDate(alert.triggeredAt)}
                            {alert.triggeredPrice !== null && <> at {formatPrice(alert.triggeredPrice)}</>}
                        </p>
                    )}
                </div>

                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => onEdit(alert)}
                        title="Edit alert"
                        aria-label={`Edit alert ${alert.alertName}`}
                        className="alert-update-btn p-2"
                    >
                        <Pencil className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleDelete}
                        disabled={isPending}
                        title="Delete alert"
                        aria-label={`Delete alert ${alert.alertName}`}
                        className="alert-delete-btn p-2 disabled:opacity-50"
                    >
                        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                </div>
            </div>
        </div>
    );
};

const AlertsList = ({ alerts }: { alerts: AlertWithPrice[] }) => {
    const [editing, setEditing] = useState<AlertWithPrice | null>(null);

    return (
        <div className="space-y-4">
            <h2 className="watchlist-title">Alerts</h2>

            <div className="alert-list">
                {alerts.length === 0 ? (
                    <div className="alert-empty">
                        <p>No alerts yet.</p>
                        <p className="text-sm mt-1">Tap the bell next to a stock to create one.</p>
                    </div>
                ) : (
                    alerts.map((alert) => <AlertRow key={alert.id} alert={alert} onEdit={setEditing} />)
                )}
            </div>

            {editing && (
                <AlertModal
                    open={!!editing}
                    setOpen={(o) => !o && setEditing(null)}
                    symbol={editing.symbol}
                    company={editing.company}
                    currentPrice={editing.currentPrice}
                    alert={editing}
                />
            )}
        </div>
    );
};

export default AlertsList;