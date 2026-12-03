import { model, Schema } from "mongoose";

import envData from "../../env/env";

export interface IActionToken {
    token: string;
    userId: string;
}

// activate / recovery password links (section 11). A token works only while it is stored here:
// using it deletes it, and a new link for the same manager replaces the old one
const ActionTokenSchema = new Schema(
    {
        token: { type: String, required: true, unique: true },
        userId: { type: String, required: true, index: true }
    },
    { timestamps: true, versionKey: false }
);

// MongoDB removes unused links on its own once they have expired (the JWT itself expires too)
ActionTokenSchema.index({ createdAt: 1 }, { expireAfterSeconds: Math.ceil(envData.JWT_ACTION_LIFETIME / 1000) });

export const ActionTokenModel = model<IActionToken>("action_tokens", ActionTokenSchema);
