import { Router } from "express";

import { adminController } from "./admin.controller";
import { createManagerSchema, managerListQuerySchema } from "./admin.validator";
import { authMiddleware } from "../auth/auth.middleware";
import { commonMiddleware } from "../api/common.middleware";
import { ROLES } from "../user/enums/role.enum";

const router = Router();

// admin panel (section 10), admins only
router.use(authMiddleware.checkAccessToken, authMiddleware.requireRole(ROLES.admin));

router.get("/statistics", adminController.getStatistics);

router.get("/managers", commonMiddleware.validate(managerListQuerySchema, "query"), adminController.getManagers);
router.post("/managers", commonMiddleware.validate(createManagerSchema, "body"), adminController.createManager);

// Activate / Recovery password link (section 11)
router.post("/managers/:id/action-token", commonMiddleware.validateId, adminController.createActionToken);

router.patch("/managers/:id/ban", commonMiddleware.validateId, adminController.ban);
router.patch("/managers/:id/unban", commonMiddleware.validateId, adminController.unban);

export const adminRouter = router;
