import { OrderStatus } from "../order/enums/order.enum";
import { IUser } from "../user/user.interface";

// order counts: all of them and per status; an order with no status counts as New (section 6)
export type IOrderStatistics = { total: number } & Record<OrderStatus, number>;

// a manager card in the admin panel (section 10)
export type IManagerItem = Omit<IUser, "password"> & { statistics: IOrderStatistics };
