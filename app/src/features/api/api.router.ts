import { Router } from "express";
import swaggerUi from "swagger-ui-express";

import { adminRouter } from "../admin/admin.router";
import { authRouter } from "../auth/auth.router";
import { groupRouter } from "../group/group.router";
import { orderRouter } from "../order/order.router";
import { openApiDocument } from "../../docs/openapi";

const router = Router();

router.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

// API docs (section 2.3): Swagger UI at /docs, the raw OpenAPI file at /docs/openapi.json (Postman can import it)
router.get("/docs/openapi.json", (req, res) => {
    res.json(openApiDocument);
});
router.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
        customSiteTitle: "CRM Programming School API",
        swaggerOptions: { persistAuthorization: true }
    })
);

router.use("/admin", adminRouter);
router.use("/auth", authRouter);
router.use("/groups", groupRouter);
router.use("/orders", orderRouter);

export const apiRouter = router;
