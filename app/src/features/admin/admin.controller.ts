import { Request, Response } from "express";

import { adminService } from "./admin.service";
import { ICreateManagerDTO, IManagerListQuery } from "./admin.validator";
import { ILocalsQuery } from "../api/req-res-types.interface";
import { STATUS_CODES } from "../../enums/status-codes.enum";

class AdminController {
    public async getStatistics(req: Request, res: Response) {
        res.json(await adminService.getStatistics());
    }

    public async getManagers(req: Request, res: Response<any, ILocalsQuery<IManagerListQuery>>) {
        res.json(await adminService.getManagers(res.locals.validQuery));
    }

    public async createManager(req: Request<any, any, ICreateManagerDTO>, res: Response) {
        res.status(STATUS_CODES.created).json(await adminService.createManager(req.body));
    }

    public async createActionToken(req: Request<{ id: string }>, res: Response) {
        res.status(STATUS_CODES.created).json(await adminService.createActionToken(req.params.id));
    }

    public async ban(req: Request<{ id: string }>, res: Response) {
        res.json(await adminService.setBanned(req.params.id, true));
    }

    public async unban(req: Request<{ id: string }>, res: Response) {
        res.json(await adminService.setBanned(req.params.id, false));
    }
}

export const adminController = new AdminController();
