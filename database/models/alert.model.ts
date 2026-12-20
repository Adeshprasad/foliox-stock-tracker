import { Schema, model, models, type Document, type Model } from 'mongoose';

export type AlertType = 'upper' | 'lower';

export interface AlertItem extends Document {
    userId: string;
    symbol: string;
    company: string;
    alertName: string;
    alertType: AlertType; // upper: fires when price >= threshold, lower: when price <= threshold
    threshold: number;
    active: boolean; // an alert fires once, then switches itself off
    triggeredAt?: Date | null;
    triggeredPrice?: number | null;
    createdAt: Date;
}

// Plain-object shape returned to the UI (no Mongoose document, safe to pass to client components)
export type AlertRecord = {
    id: string;
    symbol: string;
    company: string;
    alertName: string;
    alertType: AlertType;
    threshold: number;
    active: boolean;
    triggeredAt: Date | null;
    triggeredPrice: number | null;
    createdAt: Date;
};

const AlertSchema = new Schema<AlertItem>(
    {
        userId: { type: String, required: true, index: true },
        symbol: { type: String, required: true, uppercase: true, trim: true },
        company: { type: String, required: true, trim: true },
        alertName: { type: String, required: true, trim: true, maxlength: 60 },
        alertType: { type: String, required: true, enum: ['upper', 'lower'] },
        threshold: { type: Number, required: true, min: 0 },
        active: { type: Boolean, default: true },
        triggeredAt: { type: Date, default: null },
        triggeredPrice: { type: Number, default: null },
        createdAt: { type: Date, default: Date.now },
    },
    { timestamps: false }
);

// The background job only ever looks at active alerts
AlertSchema.index({ active: 1, symbol: 1 });

export const Alert: Model<AlertItem> =
    (models?.Alert as Model<AlertItem>) || model<AlertItem>('Alert', AlertSchema);