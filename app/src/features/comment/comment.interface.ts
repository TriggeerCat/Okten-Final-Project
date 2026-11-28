import { Types } from "mongoose";

export interface IComment {
    _id: Types.ObjectId;
    order: Types.ObjectId;
    author: Types.ObjectId;
    text: string;
    createdAt: Date;
}

// what the API returns: the author is populated, the order id is left out
export interface ICommentItem extends Omit<IComment, "order" | "author"> {
    author: { _id: Types.ObjectId; name: string; surname: string } | null;
}
