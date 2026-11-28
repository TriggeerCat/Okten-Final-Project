import { Router } from "express";

import { orderController } from "./order.controller";
import { authMiddleware } from "../auth/auth.middleware";
import { commonMiddleware } from "../api/common.middleware";
import { orderEditSchema, orderExportQuerySchema, orderListQuerySchema } from "./order.validator";
import { createCommentSchema } from "../comment/comment.validator";

const router = Router();

router.get(
    "/",
    authMiddleware.checkAccessToken,
    commonMiddleware.validate(orderListQuerySchema, "query"),
    orderController.getList
);

// same filters and sorting as GET /, all matching orders in one .xlsx file
router.get(
    "/excel",
    authMiddleware.checkAccessToken,
    commonMiddleware.validate(orderExportQuerySchema, "query"),
    orderController.exportExcel
);

router.get("/:id", authMiddleware.checkAccessToken, commonMiddleware.validateId, orderController.getById);

// edit form (section 7); only an unassigned order or one assigned to the current user
router.patch(
    "/:id",
    authMiddleware.checkAccessToken,
    commonMiddleware.validateId,
    commonMiddleware.validate(orderEditSchema, "body"),
    orderController.edit
);

router.get("/:id/comments", authMiddleware.checkAccessToken, commonMiddleware.validateId, orderController.getComments);

// same ownership rule as the edit; the comment assigns the order to its author (section 6)
router.post(
    "/:id/comments",
    authMiddleware.checkAccessToken,
    commonMiddleware.validateId,
    commonMiddleware.validate(createCommentSchema, "body"),
    orderController.addComment
);

export const orderRouter = router;
