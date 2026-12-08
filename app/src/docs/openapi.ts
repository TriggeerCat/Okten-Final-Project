// OpenAPI 3.0 description of the API, served by swagger-ui at /docs (section 2.3).
// Enum values come from the same constants the validators use, so the docs can't drift from them.
import { PASSWORD_MAX, PASSWORD_MIN } from "../features/auth/auth.validator";
import {
    COURSE_FORMATS,
    COURSE_TYPES,
    COURSES,
    ORDER_STATUSES,
    SORTABLE_FIELDS
} from "../features/order/enums/order.enum";
import { ROLES } from "../features/user/enums/role.enum";

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object, example?: unknown) => ({
    "application/json": example === undefined ? { schema } : { schema, example }
});
const errorResponse = (description: string) => ({ description, content: json(ref("Error")) });

const R = {
    badRequest: errorResponse("Validation error: bad body, query or id"),
    unauthorized: errorResponse("No access token, or it is invalid, expired or signed out"),
    forbidden: errorResponse("The user is banned, or not allowed to do this"),
    notFound: errorResponse("Not found")
};

const bearer = [{ bearerAuth: [] }];
const idParam = (description: string) => ({
    name: "id",
    in: "path",
    required: true,
    description,
    schema: { type: "string", pattern: "^[0-9a-fA-F]{24}$" },
    example: "6750f1c2a1b2c3d4e5f60718"
});
const tokenParam = {
    name: "token",
    in: "path",
    required: true,
    description: "Token from the link `<frontend>/activate/<token>`",
    schema: { type: "string" }
};
const pageParam = { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } };

const nullableString = (extra: object = {}) => ({ type: "string", nullable: true, ...extra });
const nullableEnum = (values: readonly string[]) => ({ type: "string", nullable: true, enum: [...values] });

// the filters shared by GET /orders and GET /orders/excel (section 8)
const filterParams = [
    {
        name: "order",
        in: "query",
        description: "Sort field; a leading `-` sorts DESC. `manager` sorts by surname, `group` by group name",
        schema: {
            type: "string",
            enum: [...SORTABLE_FIELDS.flatMap((field) => [field, `-${field}`])],
            default: "-id"
        }
    },
    ...["name", "surname", "email", "phone"].map((name) => ({
        name,
        in: "query",
        description: "Substring, case-insensitive",
        schema: { type: "string", maxLength: 100 }
    })),
    { name: "age", in: "query", description: "Exact age", schema: { type: "integer", minimum: 0, maximum: 150 } },
    { name: "course", in: "query", schema: { type: "string", enum: [...COURSES] } },
    { name: "course_format", in: "query", schema: { type: "string", enum: [...COURSE_FORMATS] } },
    { name: "course_type", in: "query", schema: { type: "string", enum: [...COURSE_TYPES] } },
    {
        name: "status",
        in: "query",
        description: "`New` also matches orders with no status",
        schema: { type: "string", enum: [...ORDER_STATUSES] }
    },
    {
        name: "group",
        in: "query",
        description: "Group name, case-insensitive; an unknown group returns no orders",
        schema: { type: "string", maxLength: 100 }
    },
    {
        name: "start_date",
        in: "query",
        description: "`YYYY-MM-DD`, inclusive (UTC)",
        schema: { type: "string", format: "date" }
    },
    {
        name: "end_date",
        in: "query",
        description: "`YYYY-MM-DD`, inclusive (UTC); must not be before `start_date`",
        schema: { type: "string", format: "date" }
    },
    {
        name: "my",
        in: "query",
        description: "`true`: only orders assigned to the current user",
        schema: { type: "boolean" }
    }
];

const statisticsExample = { total: 500, "In work": 12, New: 470, Agree: 9, Disagree: 6, Dubbing: 3 };

export const openApiDocument = {
    openapi: "3.0.3",
    info: {
        title: "CRM Programming School API",
        version: "1.0.0",
        description: [
            "REST API of the CRM for course applications (orders).",
            "",
            "1. Call **POST /auth/sign-in** (default admin: `admin@gmail.com` / `admin`).",
            "2. Click **Authorize** and paste `tokens.accessToken` (without `Bearer`).",
            "3. The access token lives 10 minutes by default; get a new pair with **POST /auth/refresh**.",
            "",
            'Every error has the body `{ "status": <code>, "message": "..." }`.'
        ].join("\n")
    },
    // relative to the docs page: /docs/ -> /, and /api/docs/ (through the frontend's nginx) -> /api/
    servers: [{ url: "..", description: "This server" }],
    tags: [
        { name: "Auth", description: "Sign in, tokens, activate / recovery password link" },
        { name: "Orders", description: "Orders table, filters, Excel, edit form, comments" },
        { name: "Groups", description: "Groups for the edit form" },
        { name: "Admin", description: "Admin panel (admins only)" },
        { name: "Health" }
    ],
    paths: {
        "/health": {
            get: {
                tags: ["Health"],
                summary: "Health check",
                responses: {
                    200: { description: "The API is up", content: json({ type: "object" }, { status: "ok" }) }
                }
            }
        },

        "/auth/sign-in": {
            post: {
                tags: ["Auth"],
                summary: "Sign in",
                requestBody: {
                    required: true,
                    content: json(ref("SignIn"), { email: "admin@gmail.com", password: "admin" })
                },
                responses: {
                    200: { description: "Signed in", content: json(ref("SignInResult")) },
                    400: R.badRequest,
                    401: errorResponse("Wrong email or password"),
                    403: errorResponse("The user is not activated or is banned")
                }
            }
        },
        "/auth/refresh": {
            post: {
                tags: ["Auth"],
                summary: "New token pair",
                description: "Refresh tokens are single use: the old pair stops working.",
                requestBody: {
                    required: true,
                    content: json(
                        {
                            type: "object",
                            required: ["refreshToken"],
                            properties: { refreshToken: { type: "string" } }
                        },
                        { refreshToken: "<refreshToken from sign-in>" }
                    )
                },
                responses: {
                    200: { description: "New pair", content: json(ref("Tokens")) },
                    401: errorResponse("No refresh token, or it is invalid, expired or already used")
                }
            }
        },
        "/auth/sign-out": {
            post: {
                tags: ["Auth"],
                summary: "Sign out",
                description: "Removes the current token pair.",
                security: bearer,
                responses: { 204: { description: "Signed out" }, 401: R.unauthorized }
            }
        },
        "/auth/me": {
            get: {
                tags: ["Auth"],
                summary: "Current user",
                security: bearer,
                responses: {
                    200: { description: "The signed-in user", content: json(ref("User")) },
                    401: R.unauthorized,
                    403: R.forbidden
                }
            }
        },
        "/auth/activate/{token}": {
            get: {
                tags: ["Auth"],
                summary: "Who an activate / recovery link is for",
                parameters: [tokenParam],
                responses: {
                    200: {
                        description: "The link is valid",
                        content: json(ref("ActionTokenUser"), {
                            email: "manager@gmail.com",
                            name: "Олена",
                            surname: "Коваль",
                            is_active: false
                        })
                    },
                    400: errorResponse("The link is invalid, expired or already used")
                }
            },
            post: {
                tags: ["Auth"],
                summary: "Set the password (activation and recovery)",
                description:
                    "Sets the password, activates the account, signs the user out everywhere and uses up the link.",
                parameters: [tokenParam],
                requestBody: {
                    required: true,
                    content: json(ref("SetPassword"), { password: "secret-pass-1", confirmPassword: "secret-pass-1" })
                },
                responses: {
                    204: { description: "Password set" },
                    400: errorResponse("Bad password, passwords don't match, or the link is invalid / expired / used")
                }
            }
        },

        "/orders": {
            get: {
                tags: ["Orders"],
                summary: "Orders, 25 per page, sorted and filtered",
                description: "All filters are optional and combined with AND; an empty value (`?name=`) is ignored.",
                security: bearer,
                parameters: [pageParam, ...filterParams],
                responses: {
                    200: { description: "One page of orders", content: json(ref("OrderPage")) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: R.forbidden
                }
            }
        },
        "/orders/excel": {
            get: {
                tags: ["Orders"],
                summary: "Excel export",
                description: "All orders matching the same filters and sort as `GET /orders` (no paging).",
                security: bearer,
                parameters: filterParams,
                responses: {
                    200: {
                        description: "The .xlsx file; its name is in `Content-Disposition`",
                        content: {
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
                                schema: { type: "string", format: "binary" }
                            }
                        }
                    },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: R.forbidden
                }
            }
        },
        "/orders/{id}": {
            get: {
                tags: ["Orders"],
                summary: "One order",
                security: bearer,
                parameters: [idParam("Order `_id`")],
                responses: {
                    200: { description: "The order", content: json(ref("Order")) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    404: R.notFound
                }
            },
            patch: {
                tags: ["Orders"],
                summary: "Edit an order (edit form)",
                description: [
                    "Only for an unassigned order or one assigned to you (admins included), otherwise 403.",
                    "Send only the fields to change; an empty string or `null` clears a field.",
                    "Status `New` (or no status) frees the order (`manager` → null); any other status assigns it to you."
                ].join(" "),
                security: bearer,
                parameters: [idParam("Order `_id`")],
                requestBody: {
                    required: true,
                    content: json(ref("OrderEdit"), { status: "Agree", sum: 30000, alreadyPaid: 10000 })
                },
                responses: {
                    200: { description: "The updated order", content: json(ref("Order")) },
                    400: errorResponse("Validation error, empty body, unknown field or unknown group"),
                    401: R.unauthorized,
                    403: errorResponse("The order is assigned to another manager, or the user is banned"),
                    404: R.notFound
                }
            }
        },
        "/orders/{id}/comments": {
            get: {
                tags: ["Orders"],
                summary: "Comment history, oldest first",
                security: bearer,
                parameters: [idParam("Order `_id`")],
                responses: {
                    200: { description: "Comments", content: json({ type: "array", items: ref("Comment") }) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    404: R.notFound
                }
            },
            post: {
                tags: ["Orders"],
                summary: "Add a comment",
                description:
                    "Same ownership rule as the edit. Assigns the order to you and turns a null / New status into In work.",
                security: bearer,
                parameters: [idParam("Order `_id`")],
                requestBody: {
                    required: true,
                    content: json(
                        {
                            type: "object",
                            required: ["text"],
                            properties: { text: { type: "string", minLength: 1, maxLength: 1000 } }
                        },
                        { text: "Called, will think about it" }
                    )
                },
                responses: {
                    201: {
                        description: "The comment and the updated order",
                        content: json({
                            type: "object",
                            properties: { comment: ref("Comment"), order: ref("Order") }
                        })
                    },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: errorResponse("The order is assigned to another manager, or the user is banned"),
                    404: R.notFound
                }
            }
        },

        "/groups": {
            get: {
                tags: ["Groups"],
                summary: "All groups, sorted by name",
                security: bearer,
                responses: {
                    200: { description: "Groups", content: json({ type: "array", items: ref("Group") }) },
                    401: R.unauthorized
                }
            },
            post: {
                tags: ["Groups"],
                summary: "Add a group",
                security: bearer,
                requestBody: {
                    required: true,
                    content: json(
                        {
                            type: "object",
                            required: ["name"],
                            properties: { name: { type: "string", minLength: 1, maxLength: 50 } }
                        },
                        { name: "dec-2026" }
                    )
                },
                responses: {
                    201: { description: "The new group", content: json(ref("Group")) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    409: errorResponse("A group with this name exists (in any letter case)")
                }
            }
        },

        "/admin/statistics": {
            get: {
                tags: ["Admin"],
                summary: "Order counts, overall and per status",
                security: bearer,
                responses: {
                    200: { description: "Statistics", content: json(ref("Statistics"), statisticsExample) },
                    401: R.unauthorized,
                    403: errorResponse("Not an admin")
                }
            }
        },
        "/admin/managers": {
            get: {
                tags: ["Admin"],
                summary: "Managers, newest first, 10 per page",
                description: "Admins are not listed. Each manager has statistics for their own orders.",
                security: bearer,
                parameters: [pageParam],
                responses: {
                    200: { description: "One page of managers", content: json(ref("ManagerPage")) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: errorResponse("Not an admin")
                }
            },
            post: {
                tags: ["Admin"],
                summary: "Create a manager",
                description: "The manager is not active and has no password until they use an activate link.",
                security: bearer,
                requestBody: {
                    required: true,
                    content: json(ref("CreateManager"), {
                        email: "manager@gmail.com",
                        name: "Олена",
                        surname: "Коваль"
                    })
                },
                responses: {
                    201: { description: "The new manager", content: json(ref("Manager")) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: errorResponse("Not an admin"),
                    409: errorResponse("The email is taken")
                }
            }
        },
        "/admin/managers/{id}/action-token": {
            post: {
                tags: ["Admin"],
                summary: "Activate / recovery password link",
                description:
                    "Token for `<frontend>/activate/<token>`. Works once, for 30 minutes; a new link replaces the previous one.",
                security: bearer,
                parameters: [idParam("Manager `_id`")],
                responses: {
                    201: {
                        description: "The token",
                        content: json({ type: "object", properties: { token: { type: "string" } } })
                    },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: errorResponse("Not an admin"),
                    404: errorResponse("No manager with this id (admins can't get links)")
                }
            }
        },
        "/admin/managers/{id}/ban": {
            patch: {
                tags: ["Admin"],
                summary: "Ban a manager",
                description: "Also signs the manager out everywhere.",
                security: bearer,
                parameters: [idParam("Manager `_id`")],
                responses: {
                    200: { description: "The updated manager", content: json(ref("User")) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: errorResponse("Not an admin"),
                    404: errorResponse("No manager with this id")
                }
            }
        },
        "/admin/managers/{id}/unban": {
            patch: {
                tags: ["Admin"],
                summary: "Unban a manager",
                security: bearer,
                parameters: [idParam("Manager `_id`")],
                responses: {
                    200: { description: "The updated manager", content: json(ref("User")) },
                    400: R.badRequest,
                    401: R.unauthorized,
                    403: errorResponse("Not an admin"),
                    404: errorResponse("No manager with this id")
                }
            }
        }
    },
    components: {
        securitySchemes: {
            bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
        },
        schemas: {
            Error: {
                type: "object",
                properties: { status: { type: "integer" }, message: { type: "string" } },
                example: { status: 400, message: 'Validation error: Invalid email address at "email"' }
            },
            SignIn: {
                type: "object",
                required: ["email", "password"],
                properties: { email: { type: "string", format: "email" }, password: { type: "string" } }
            },
            Tokens: {
                type: "object",
                properties: {
                    accessToken: { type: "string" },
                    refreshToken: { type: "string" },
                    userId: { type: "string" }
                }
            },
            SignInResult: {
                type: "object",
                properties: { user: ref("User"), tokens: ref("Tokens") }
            },
            SetPassword: {
                type: "object",
                required: ["password", "confirmPassword"],
                properties: {
                    password: {
                        type: "string",
                        minLength: PASSWORD_MIN,
                        maxLength: PASSWORD_MAX,
                        description: "No spaces at the start or end"
                    },
                    confirmPassword: { type: "string", description: "Must equal `password`" }
                }
            },
            ActionTokenUser: {
                type: "object",
                properties: {
                    email: { type: "string" },
                    name: { type: "string" },
                    surname: { type: "string" },
                    is_active: { type: "boolean" }
                }
            },
            User: {
                type: "object",
                properties: {
                    _id: { type: "string" },
                    email: { type: "string" },
                    name: { type: "string" },
                    surname: { type: "string" },
                    role: { type: "string", enum: Object.values(ROLES) },
                    is_active: { type: "boolean" },
                    is_banned: { type: "boolean" },
                    last_login: nullableString({ format: "date-time" }),
                    createdAt: { type: "string", format: "date-time" },
                    updatedAt: { type: "string", format: "date-time" }
                }
            },
            Statistics: {
                type: "object",
                description: "Order counts; an order with no status counts as New",
                properties: {
                    total: { type: "integer" },
                    ...Object.fromEntries(ORDER_STATUSES.map((status) => [status, { type: "integer" }]))
                }
            },
            Manager: {
                allOf: [ref("User"), { type: "object", properties: { statistics: ref("Statistics") } }]
            },
            CreateManager: {
                type: "object",
                required: ["email", "name", "surname"],
                additionalProperties: false,
                properties: {
                    email: { type: "string", format: "email", maxLength: 100 },
                    name: { type: "string", minLength: 1, maxLength: 50 },
                    surname: { type: "string", minLength: 1, maxLength: 50 }
                }
            },
            Group: {
                type: "object",
                properties: { _id: { type: "string" }, name: { type: "string" } }
            },
            Order: {
                type: "object",
                properties: {
                    _id: { type: "string" },
                    id: { type: "integer", description: "Number shown in the table (1..500 for the dump)" },
                    name: nullableString(),
                    surname: nullableString(),
                    email: nullableString(),
                    phone: nullableString(),
                    age: { type: "integer", nullable: true },
                    course: nullableEnum(COURSES),
                    course_format: nullableEnum(COURSE_FORMATS),
                    course_type: nullableEnum(COURSE_TYPES),
                    status: nullableEnum(ORDER_STATUSES),
                    sum: { type: "integer", nullable: true },
                    alreadyPaid: { type: "integer", nullable: true },
                    created_at: { type: "string", format: "date-time" },
                    utm: nullableString(),
                    msg: nullableString(),
                    manager: {
                        type: "object",
                        nullable: true,
                        properties: { _id: { type: "string" }, name: { type: "string" }, surname: { type: "string" } }
                    },
                    group: { allOf: [ref("Group")], nullable: true }
                }
            },
            OrderEdit: {
                type: "object",
                additionalProperties: false,
                minProperties: 1,
                description: "All fields optional; an empty string or `null` clears the field",
                properties: {
                    name: nullableString({ maxLength: 50 }),
                    surname: nullableString({ maxLength: 50 }),
                    email: nullableString({ format: "email", maxLength: 100 }),
                    phone: nullableString({ pattern: "^\\+?[\\d\\s()-]{5,20}$" }),
                    age: { type: "integer", nullable: true, minimum: 0, maximum: 150 },
                    course: nullableEnum(COURSES),
                    course_format: nullableEnum(COURSE_FORMATS),
                    course_type: nullableEnum(COURSE_TYPES),
                    status: nullableEnum(ORDER_STATUSES),
                    sum: { type: "integer", nullable: true, minimum: 0, maximum: 1_000_000_000 },
                    alreadyPaid: { type: "integer", nullable: true, minimum: 0, maximum: 1_000_000_000 },
                    group: nullableString({ description: "Group `_id` from GET /groups", pattern: "^[0-9a-fA-F]{24}$" })
                }
            },
            Comment: {
                type: "object",
                properties: {
                    _id: { type: "string" },
                    text: { type: "string" },
                    createdAt: { type: "string", format: "date-time" },
                    author: {
                        type: "object",
                        properties: { _id: { type: "string" }, name: { type: "string" }, surname: { type: "string" } }
                    }
                }
            },
            OrderPage: {
                type: "object",
                properties: {
                    data: { type: "array", items: ref("Order") },
                    page: { type: "integer" },
                    pageSize: { type: "integer", example: 25 },
                    total: { type: "integer" },
                    totalPages: { type: "integer" }
                }
            },
            ManagerPage: {
                type: "object",
                properties: {
                    data: { type: "array", items: ref("Manager") },
                    page: { type: "integer" },
                    pageSize: { type: "integer", example: 10 },
                    total: { type: "integer" },
                    totalPages: { type: "integer" }
                }
            }
        }
    }
};
