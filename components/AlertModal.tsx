"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import InputField from "@/components/forms/InputField";
import SelectField from "@/components/forms/SelectField";
import { createAlert, updateAlert } from "@/lib/actions/alert.actions";
import { formatPrice } from "@/lib/utils";
import type { AlertRecord } from "@/database/models/alert.model";

type AlertFormValues = {
    alertName: string;
    alertType: "upper" | "lower";
    threshold: string;
};

type AlertModalComponentProps = {
    open: boolean;
    setOpen: (open: boolean) => void;
    symbol: string;
    company: string;
    currentPrice?: number;
    alert?: AlertRecord; // when set, the modal edits this alert instead of creating one
};

const TYPE_OPTIONS = [
    { value: "upper", label: "Upper - price rises to or above" },
    { value: "lower", label: "Lower - price falls to or below" },
] as const;

const AlertModal = ({ open, setOpen, symbol, company, currentPrice, alert }: AlertModalComponentProps) => {
    const isEdit = !!alert;
    const [submitting, setSubmitting] = useState(false);

    const defaults: AlertFormValues = {
        alertName: alert?.alertName ?? "",
        alertType: alert?.alertType ?? "upper",
        threshold: alert ? String(alert.threshold) : "",
    };

    const {
        register,
        handleSubmit,
        control,
        reset,
        formState: { errors },
    } = useForm<AlertFormValues>({ defaultValues: defaults, mode: "onBlur" });

    // Reset the form each time the modal opens (or switches to another alert)
    useEffect(() => {
        if (open) reset(defaults);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, alert?.id]);

    const type = useWatch({ control, name: "alertType" });
    const thresholdNum = Number(useWatch({ control, name: "threshold" }));

    // Soft warning: this alert would fire on the very next price check
    const wouldFireImmediately =
        currentPrice !== undefined &&
        Number.isFinite(thresholdNum) &&
        thresholdNum > 0 &&
        ((type === "upper" && currentPrice >= thresholdNum) || (type === "lower" && currentPrice <= thresholdNum));

    const onSubmit = async (values: AlertFormValues) => {
        setSubmitting(true);
        try {
            const data: AlertData = {
                symbol,
                company,
                alertName: values.alertName,
                alertType: values.alertType,
                threshold: values.threshold,
            };
            const result = isEdit ? await updateAlert(alert!.id, data) : await createAlert(data);

            if (!result.success) {
                toast.error(result.error ?? "Something went wrong");
                return;
            }
            toast.success(isEdit ? "Alert updated" : "Alert created");
            setOpen(false);
        } catch (e) {
            console.error(e);
            toast.error("Something went wrong");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="alert-dialog">
                <DialogHeader>
                    <DialogTitle className="alert-title">{isEdit ? "Edit price alert" : "Create price alert"}</DialogTitle>
                    <DialogDescription>
                        {company} ({symbol})
                        {currentPrice !== undefined && <> &middot; current price {formatPrice(currentPrice)}</>}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                    <InputField
                        name="alertName"
                        label="Alert name"
                        placeholder={`e.g. ${symbol} breakout`}
                        register={register}
                        error={errors.alertName}
                        validation={{
                            required: "Alert name is required",
                            maxLength: { value: 60, message: "Max 60 characters" },
                            validate: (v: string) => v.trim().length > 0 || "Alert name is required",
                        }}
                    />

                    <SelectField
                        name="alertType"
                        label="Alert type"
                        placeholder="Select alert type"
                        options={TYPE_OPTIONS}
                        control={control}
                        error={errors.alertType}
                        required
                    />

                    <InputField
                        name="threshold"
                        label="Target price (USD)"
                        placeholder="e.g. 250.00"
                        register={register}
                        error={errors.threshold}
                        validation={{
                            required: "Target price is required",
                            validate: (v: string) => Number(v) > 0 || "Enter a number greater than 0",
                        }}
                    />

                    {wouldFireImmediately && (
                        <p className="text-sm text-yellow-500">
                            The price is already {type === "upper" ? "above" : "below"} this target, so this alert will
                            fire on the next check.
                        </p>
                    )}
                    {isEdit && !alert!.active && (
                        <p className="text-sm text-gray-400">This alert already fired. Saving will turn it back on.</p>
                    )}

                    <Button type="submit" disabled={submitting} className="yellow-btn w-full">
                        {submitting ? "Saving..." : isEdit ? "Save changes" : "Create alert"}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default AlertModal;