import { Router } from "express";

import { authController } from "./auth.controller";
import { authMiddleware } from "./auth.middleware";
import { commonMiddleware } from "../api/common.middleware";
import { setPasswordSchema, signInSchema } from "./auth.validator";

const router = Router();

router.post("/sign-in", commonMiddleware.validate(signInSchema, "body"), authController.signIn);
router.post("/refresh", authMiddleware.checkRefreshToken, authController.refresh);
router.post("/sign-out", authMiddleware.checkAccessToken, authController.signOut);
router.get("/me", authMiddleware.checkAccessToken, authController.me);

// activate / recovery password link (section 11): the same endpoint serves both
router.get("/activate/:token", authController.getActionTokenUser);
router.post("/activate/:token", commonMiddleware.validate(setPasswordSchema, "body"), authController.setPassword);

export const authRouter = router;
