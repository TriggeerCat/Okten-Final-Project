import { model, Schema } from "mongoose";

import { IComment } from "./comment.interface";

// comments live in their own collection, so the orders list does not load them
const CommentSchema = new Schema(
    {
        order: { type: Schema.Types.ObjectId, ref: "orders", required: true },
        author: { type: Schema.Types.ObjectId, ref: "users", required: true },
        text: { type: String, required: true, trim: true }
    },
    { timestamps: { createdAt: true, updatedAt: false }, versionKey: false, collection: "comments" }
);

// comment history of one order, oldest first
CommentSchema.index({ order: 1, createdAt: 1 });

export const CommentModel = model<IComment>("comments", CommentSchema);
