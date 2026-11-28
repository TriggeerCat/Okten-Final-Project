import { PipelineStage, QueryFilter, Types } from "mongoose";

import { OrderModel } from "./order.model";
import { IOrder, IOrderListItem } from "./order.interface";
import { IOrderEditDTO, IOrderExportQuery, IOrderFilterQuery, IOrderListQuery } from "./order.validator";
import { PAGE_SIZE, paginate } from "../api/pagination";
import { GroupModel } from "../group/group.model";
import { UserModel } from "../user/user.model";
import { ApiError } from "../api/api.error";
import { STATUS_CODES } from "../../enums/status-codes.enum";
import { commentService } from "../comment/comment.service";

const TEXT_FILTERS = ["name", "surname", "email", "phone"] as const;
const EXACT_FILTERS = ["age", "course", "course_format", "course_type"] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// manager and group are refs, so they are sorted by what the table shows (surname / group name)
const REF_SORT = {
    manager: { from: () => UserModel.collection.name, field: "surname" },
    group: { from: () => GroupModel.collection.name, field: "name" }
} as const;

const populateRefs: PipelineStage[] = [
    {
        $lookup: {
            from: UserModel.collection.name,
            localField: "manager",
            foreignField: "_id",
            pipeline: [{ $project: { name: 1, surname: 1 } }],
            as: "manager"
        }
    },
    {
        $lookup: {
            from: GroupModel.collection.name,
            localField: "group",
            foreignField: "_id",
            pipeline: [{ $project: { name: 1 } }],
            as: "group"
        }
    },
    {
        $set: {
            manager: { $ifNull: [{ $first: "$manager" }, null] },
            group: { $ifNull: [{ $first: "$group" }, null] }
        }
    }
];

// true when the order counts as nobody's: status null or New (section 6)
const IS_FREE_STATUS = { $in: [{ $ifNull: ["$status", null] }, [null, "New"]] };

class OrderService {
    // section 8 filters as a Mongo filter. Aggregation does not cast types, so ids and dates are built here.
    // Shared by the list and the Excel export.
    public async buildFilter(query: IOrderFilterQuery, userId: string): Promise<QueryFilter<IOrder>> {
        const filter: Record<string, unknown> = {};

        for (const field of TEXT_FILTERS) {
            const value = query[field];
            if (value) filter[field] = { $regex: escapeRegex(value), $options: "i" };
        }

        for (const field of EXACT_FILTERS) {
            const value = query[field];
            if (value !== undefined) filter[field] = value;
        }

        // New and null mean the same thing (section 6)
        if (query.status) filter.status = query.status === "New" ? { $in: ["New", null] } : query.status;

        if (query.group) {
            const group = await GroupModel.findOne({ name: query.group })
                .collation({ locale: "en", strength: 2 })
                .lean();
            // unknown group: nothing matches, but the request is still valid
            filter.group = group ? new Types.ObjectId(group._id) : { $in: [] };
        }

        if (query.start_date || query.end_date) {
            const range: Record<string, Date> = {};
            if (query.start_date) range.$gte = new Date(query.start_date);
            // end date is inclusive: everything before the start of the next day
            if (query.end_date) range.$lt = new Date(new Date(query.end_date).getTime() + DAY_MS);
            filter.created_at = range;
        }

        if (query.my) filter.manager = new Types.ObjectId(userId);

        return filter as QueryFilter<IOrder>;
    }

    // ?order=field / -field; _id is a tie breaker that keeps pages stable when the field has duplicates
    private buildSortStages(order: string): PipelineStage[] {
        const field = order.replace(/^-/, "");
        const direction = order.startsWith("-") ? -1 : 1;

        const refSort = REF_SORT[field as keyof typeof REF_SORT];
        if (!refSort) return [{ $sort: { [field]: direction, _id: direction } }];

        return [
            {
                $lookup: {
                    from: refSort.from(),
                    localField: field,
                    foreignField: "_id",
                    pipeline: [{ $project: { [refSort.field]: 1 } }],
                    as: "_sort"
                }
            },
            { $set: { _sort: { $first: `$_sort.${refSort.field}` } } },
            { $sort: { _sort: direction, _id: direction } },
            { $unset: "_sort" }
        ];
    }

    public async getList({ page, order, ...filters }: IOrderListQuery, userId: string) {
        const filter = await this.buildFilter(filters, userId);

        const [data, total] = await Promise.all([
            OrderModel.aggregate<IOrderListItem>([
                { $match: filter },
                ...this.buildSortStages(order),
                { $skip: (page - 1) * PAGE_SIZE },
                { $limit: PAGE_SIZE },
                ...populateRefs
            ]),
            OrderModel.countDocuments(filter)
        ]);

        return paginate(data, total, page);
    }

    // every order that matches the filters, in table order, streamed so a big export does not sit in memory
    public async getExportCursor({ order, ...filters }: IOrderExportQuery, userId: string) {
        const filter = await this.buildFilter(filters, userId);
        return OrderModel.aggregate<IOrderListItem>([
            { $match: filter },
            ...this.buildSortStages(order),
            ...populateRefs
        ]).cursor();
    }

    public async getById(orderId: string): Promise<IOrderListItem> {
        const [order] = await OrderModel.aggregate<IOrderListItem>([
            { $match: { _id: new Types.ObjectId(orderId) } },
            ...populateRefs
        ]);
        if (!order) throw new ApiError("Order not found", STATUS_CODES.not_found);
        return order;
    }

    // Section 6: once an order has a manager, only that manager may change it (even the super admin may not).
    // An order without a manager is open to anyone. Used as the update filter, so the check and the write are atomic.
    private editableBy(orderId: string, userId: string): QueryFilter<IOrder> {
        return { _id: orderId, manager: { $in: [null, new Types.ObjectId(userId)] } } as QueryFilter<IOrder>;
    }

    // the update matched nothing: either there is no such order or it belongs to someone else
    private async notEditableError(orderId: string) {
        if (!(await OrderModel.exists({ _id: orderId })))
            return new ApiError("Order not found", STATUS_CODES.not_found);
        return new ApiError("Order is assigned to another manager", STATUS_CODES.forbidden);
    }

    public async getComments(orderId: string) {
        if (!(await OrderModel.exists({ _id: orderId }))) throw new ApiError("Order not found", STATUS_CODES.not_found);
        return await commentService.getByOrder(orderId);
    }

    // a comment takes the order: the author becomes its manager, and a null / New status becomes In work
    public async addComment(orderId: string, userId: string, text: string) {
        const { matchedCount } = await OrderModel.updateOne(
            this.editableBy(orderId, userId),
            [
                {
                    $set: {
                        manager: new Types.ObjectId(userId),
                        status: { $cond: [IS_FREE_STATUS, "In work", "$status"] }
                    }
                }
            ],
            { updatePipeline: true }
        );
        if (!matchedCount) throw await this.notEditableError(orderId);

        const comment = await commentService.create(orderId, userId, text);
        return { comment, order: await this.getById(orderId) };
    }

    // Edit form (section 7). Status New (or none) frees the order; any other status keeps it with the editor.
    public async edit(orderId: string, userId: string, dto: IOrderEditDTO) {
        const { group, ...fields } = dto;
        const set: Record<string, unknown> = {};

        for (const [field, value] of Object.entries(fields)) {
            // $literal: user text such as "$name" must not be read as a field path inside the pipeline
            if (value !== undefined) set[field] = { $literal: value };
        }

        if (group !== undefined) {
            if (group !== null && !(await GroupModel.exists({ _id: group }))) {
                throw new ApiError("Group not found", STATUS_CODES.bad_request);
            }
            set.group = group && new Types.ObjectId(group);
        }

        const { matchedCount } = await OrderModel.updateOne(
            this.editableBy(orderId, userId),
            [{ $set: set }, { $set: { manager: { $cond: [IS_FREE_STATUS, null, new Types.ObjectId(userId)] } } }],
            { updatePipeline: true }
        );
        if (!matchedCount) throw await this.notEditableError(orderId);

        return await this.getById(orderId);
    }
}

export const orderService = new OrderService();
