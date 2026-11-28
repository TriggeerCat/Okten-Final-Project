import { Types } from "mongoose";

import { CommentModel } from "./comment.model";
import { ICommentItem } from "./comment.interface";

class CommentService {
    public async getByOrder(orderId: string): Promise<ICommentItem[]> {
        const comments = await CommentModel.find({ order: orderId }, { order: 0 })
            .sort({ createdAt: 1, _id: 1 })
            .populate("author", { name: 1, surname: 1 })
            .lean();
        return comments as unknown as ICommentItem[];
    }

    public async create(orderId: string, authorId: string, text: string): Promise<ICommentItem> {
        const { _id } = await CommentModel.create({
            order: new Types.ObjectId(orderId),
            author: new Types.ObjectId(authorId),
            text
        });
        // same shape as the history list
        const comment = await CommentModel.findById(_id, { order: 0 })
            .populate("author", { name: 1, surname: 1 })
            .lean();
        return comment as unknown as ICommentItem;
    }
}

export const commentService = new CommentService();
