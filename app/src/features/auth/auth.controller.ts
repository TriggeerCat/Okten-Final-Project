import { Request, Response } from "express";

import { authService } from "./auth.service";
import { STATUS_CODES } from "../../enums/status-codes.enum";
import { ITokenPayload } from "../token/token.interface";
import { ISetPassword } from "./auth.validator";

class AuthController {
    public async signIn(req: Request, res: Response) {
        res.json(await authService.signIn(req.body));
    }

    public async refresh(req: Request, res: Response) {
        const { refreshToken, tokenPayload } = res.locals as { refreshToken: string; tokenPayload: ITokenPayload };
        res.json(await authService.refresh(refreshToken, tokenPayload));
    }

    public async signOut(req: Request, res: Response) {
        await authService.signOut(res.locals.accessToken);
        res.sendStatus(STATUS_CODES.no_content);
    }

    public async getActionTokenUser(req: Request<{ token: string }>, res: Response) {
        res.json(await authService.getActionTokenUser(req.params.token));
    }

    public async setPassword(req: Request<{ token: string }, any, ISetPassword>, res: Response) {
        await authService.setPasswordByActionToken(req.params.token, req.body);
        res.sendStatus(STATUS_CODES.no_content);
    }

    public async me(req: Request, res: Response) {
        res.json(await authService.me(res.locals.tokenPayload.userId));
    }
}

export const authController = new AuthController();
