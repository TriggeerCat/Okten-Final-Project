import { ApiError } from "../api/api.error";
import { STATUS_CODES } from "../../enums/status-codes.enum";
import { userService } from "../user/user.service";
import { tokenService } from "../token/token.service";
import { ITokenPayload } from "../token/token.interface";
import { ISetPassword, ISignIn } from "./auth.validator";
import { UserModel } from "../user/user.model";

class AuthService {
    public async signIn({ email, password }: ISignIn) {
        const user = await userService.getByEmailWithPassword(email);
        if (!user?.password || !(await userService.comparePassword(password, user.password))) {
            throw new ApiError("Invalid email or password", STATUS_CODES.unauthorized);
        }
        if (!user.is_active) throw new ApiError("User is not activated", STATUS_CODES.forbidden);
        if (user.is_banned) throw new ApiError("User is banned", STATUS_CODES.forbidden);

        const userId = String(user._id);
        const tokens = await tokenService.createForUser({ userId, role: user.role });
        await userService.updateLastLogin(userId);

        delete user.password;
        return { user, tokens };
    }

    // refresh tokens are single use: the old pair is removed and a new one is issued
    public async refresh(refreshToken: string, { userId, role }: ITokenPayload) {
        await tokenService.deleteByRefreshToken(refreshToken);
        return await tokenService.createForUser({ userId, role });
    }

    public async signOut(accessToken: string) {
        await tokenService.deleteByAccessToken(accessToken);
    }

    // the activate page asks who the link is for before showing the form
    public async getActionTokenUser(token: string) {
        const { userId } = await tokenService.checkActionToken(token);
        const user = await userService.getById(userId);
        if (!user) throw new ApiError("The link is invalid or has expired", STATUS_CODES.bad_request);
        const { email, name, surname, is_active } = user;
        return { email, name, surname, is_active };
    }

    // activation and password recovery are the same step (section 11): set the password and activate.
    // Existing sessions are signed out, so a recovered account can't stay open somewhere else
    public async setPasswordByActionToken(token: string, { password }: ISetPassword) {
        const { userId } = await tokenService.consumeActionToken(token);
        const user = await UserModel.findByIdAndUpdate(userId, {
            password: await userService.hashPassword(password),
            is_active: true
        });
        if (!user) throw new ApiError("The link is invalid or has expired", STATUS_CODES.bad_request);
        await tokenService.deleteAllByUserId(userId);
    }

    public async me(userId: string) {
        const user = await userService.getById(userId);
        if (!user) throw new ApiError("User not found", STATUS_CODES.not_found);
        return user;
    }
}

export const authService = new AuthService();
