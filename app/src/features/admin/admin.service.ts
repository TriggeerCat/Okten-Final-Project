import { Types } from "mongoose";

import { IManagerItem, IOrderStatistics } from "./admin.interface";
import { ICreateManagerDTO, IManagerListQuery } from "./admin.validator";
import { ORDER_STATUSES } from "../order/enums/order.enum";
import { OrderModel } from "../order/order.model";
import { UserModel } from "../user/user.model";
import { userService } from "../user/user.service";
import { tokenService } from "../token/token.service";
import { ROLES } from "../user/enums/role.enum";
import { paginate } from "../api/pagination";
import { ApiError } from "../api/api.error";
import { STATUS_CODES } from "../../enums/status-codes.enum";

export const MANAGERS_PAGE_SIZE = 10;

const emptyStatistics = (): IOrderStatistics =>
    ({ total: 0, ...Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) }) as IOrderStatistics;

// a null / missing status is the same as New (section 6)
const STATUS_OR_NEW = { $ifNull: ["$status", "New"] };

const addCount = (statistics: IOrderStatistics, status: string, count: number) => {
    statistics.total += count;
    if (status in statistics) statistics[status as keyof IOrderStatistics] += count;
};

class AdminService {
    // statistics block at the top of the admin panel: every order in the database
    public async getStatistics(): Promise<IOrderStatistics> {
        const rows = await OrderModel.aggregate<{ _id: string; count: number }>([
            { $group: { _id: STATUS_OR_NEW, count: { $sum: 1 } } }
        ]);
        const statistics = emptyStatistics();
        rows.forEach(({ _id, count }) => addCount(statistics, _id, count));
        return statistics;
    }

    // one query for the whole page of managers instead of one per card
    private async getStatisticsByManager(managerIds: Types.ObjectId[]) {
        const rows = await OrderModel.aggregate<{ _id: { manager: Types.ObjectId; status: string }; count: number }>([
            { $match: { manager: { $in: managerIds } } },
            { $group: { _id: { manager: "$manager", status: STATUS_OR_NEW }, count: { $sum: 1 } } }
        ]);

        const byManager = new Map(managerIds.map((id) => [String(id), emptyStatistics()]));
        rows.forEach(({ _id, count }) => addCount(byManager.get(String(_id.manager))!, _id.status, count));
        return byManager;
    }

    // managers only (not admins), newest first, each with the statistics of their orders
    public async getManagers({ page }: IManagerListQuery) {
        const filter = { role: ROLES.manager };
        const [managers, total] = await Promise.all([
            UserModel.find(filter)
                .sort({ createdAt: -1, _id: -1 })
                .skip((page - 1) * MANAGERS_PAGE_SIZE)
                .limit(MANAGERS_PAGE_SIZE)
                .lean(),
            UserModel.countDocuments(filter)
        ]);

        const statistics = await this.getStatisticsByManager(managers.map(({ _id }) => new Types.ObjectId(_id)));
        const data: IManagerItem[] = managers.map((manager) => ({
            ...manager,
            statistics: statistics.get(String(manager._id))!
        }));
        return paginate(data, total, page, MANAGERS_PAGE_SIZE);
    }

    // a new manager is inactive and has no password until they open the activation link (section 11)
    public async createManager(dto: ICreateManagerDTO): Promise<IManagerItem> {
        // the unique index also catches a race between two requests (11000 -> 409 in main.ts)
        if (await UserModel.exists({ email: dto.email })) {
            throw new ApiError(`User with email ${dto.email} already exists`, STATUS_CODES.conflict);
        }
        const user = await userService.create({ ...dto, role: ROLES.manager, is_active: false });
        const manager = user.toObject();
        delete manager.password;
        return { ...manager, statistics: emptyStatistics() };
    }

    // Activate / Recovery password buttons (section 11): a 30-minute single-use link token.
    // Both buttons work the same way; a new link replaces the manager's previous one
    public async createActionToken(managerId: string) {
        const manager = await UserModel.findOne({ _id: managerId, role: ROLES.manager }, { role: 1 }).lean();
        if (!manager) throw new ApiError("Manager not found", STATUS_CODES.not_found);
        const token = await tokenService.createActionToken({ userId: managerId, role: manager.role });
        return { token };
    }

    // a ban also signs the manager out everywhere (auth middleware checks is_banned on every request too)
    public async setBanned(managerId: string, is_banned: boolean) {
        const manager = await UserModel.findOneAndUpdate(
            { _id: managerId, role: ROLES.manager },
            { is_banned },
            { returnDocument: "after" }
        ).lean();
        if (!manager) throw new ApiError("Manager not found", STATUS_CODES.not_found);

        if (is_banned) await tokenService.deleteAllByUserId(managerId);
        return manager;
    }
}

export const adminService = new AdminService();
