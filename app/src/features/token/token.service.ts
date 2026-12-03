import { randomUUID } from "node:crypto";

import jwt from "jsonwebtoken";

import { ITokenPair, ITokenPayload } from "./token.interface";
import { TokenModel } from "./token.model";
import { ActionTokenModel } from "./action-token.model";
import { AuthTokens, getLifetimeByTokenType, getSecretByTokenType } from "./token.enum";
import { ApiError } from "../api/api.error";
import { STATUS_CODES } from "../../enums/status-codes.enum";

class TokenService {
    public sign({ userId, role }: ITokenPayload, type: AuthTokens) {
        // jwtid makes two tokens signed in the same second differ
        return jwt.sign({ userId, role }, getSecretByTokenType(type), {
            expiresIn: getLifetimeByTokenType(type),
            jwtid: randomUUID()
        });
    }

    public async createForUser(payload: ITokenPayload): Promise<ITokenPair> {
        const tokens = { accessToken: this.sign(payload, "access"), refreshToken: this.sign(payload, "refresh") };
        await TokenModel.create({ ...tokens, userId: payload.userId });
        return tokens;
    }

    public verifyToken(token: string, type: AuthTokens): ITokenPayload {
        try {
            return jwt.verify(token, getSecretByTokenType(type)) as ITokenPayload;
        } catch {
            throw new ApiError("Invalid or expired token", STATUS_CODES.unauthorized);
        }
    }

    public async doesTokenExist(token: string, type: "access" | "refresh") {
        const filter = type === "access" ? { accessToken: token } : { refreshToken: token };
        return !!(await TokenModel.exists(filter));
    }

    public deleteByRefreshToken(refreshToken: string) {
        return TokenModel.deleteOne({ refreshToken });
    }

    public deleteByAccessToken(accessToken: string) {
        return TokenModel.deleteOne({ accessToken });
    }

    public deleteAllByUserId(userId: string) {
        return TokenModel.deleteMany({ userId });
    }

    // activate / recovery password link (section 11): only the newest link of a user works
    public async createActionToken(payload: ITokenPayload) {
        const token = this.sign(payload, "action");
        await ActionTokenModel.deleteMany({ userId: payload.userId });
        await ActionTokenModel.create({ token, userId: payload.userId });
        return token;
    }

    // checks the link without using it up (the activate page shows who it is for)
    public async checkActionToken(token: string) {
        const payload = this.verifyActionToken(token);
        if (!(await ActionTokenModel.exists({ token }))) throw this.linkUsedError();
        return payload;
    }

    // single use: the token is deleted in the same step it is found, so two requests can't both use it
    public async consumeActionToken(token: string) {
        const payload = this.verifyActionToken(token);
        if (!(await ActionTokenModel.findOneAndDelete({ token }))) throw this.linkUsedError();
        return payload;
    }

    // a bad link is 400, not 401: the activate page is public and 401 means "sign in again" to the frontend
    private verifyActionToken(token: string): ITokenPayload {
        try {
            return jwt.verify(token, getSecretByTokenType("action")) as ITokenPayload;
        } catch {
            throw new ApiError("The link is invalid or has expired", STATUS_CODES.bad_request);
        }
    }

    private linkUsedError() {
        return new ApiError("The link has already been used or replaced by a newer one", STATUS_CODES.bad_request);
    }
}

export const tokenService = new TokenService();
