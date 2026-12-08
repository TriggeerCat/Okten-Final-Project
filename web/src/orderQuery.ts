import { COURSE_FORMATS, COURSE_TYPES, COURSES, ORDER_STATUSES, type FilterKey } from "./constants";

// columns the table can be sorted by, same as SORTABLE_FIELDS on the server
export const SORTABLE_COLUMNS = [
    "id",
    "name",
    "surname",
    "email",
    "phone",
    "age",
    "course",
    "course_format",
    "course_type",
    "status",
    "sum",
    "alreadyPaid",
    "created_at",
    "manager",
    "group"
] as const;

export const DEFAULT_ORDER = "-id";

const isValidDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const oneOf = (options: readonly string[]) => (value: string) => options.includes(value);
const shortText = (value: string) => value.length <= 100;

// same rules as orderListQuerySchema on the server: a value the API would reject with 400
const FILTER_RULES: Record<FilterKey, (value: string) => boolean> = {
    name: shortText,
    surname: shortText,
    email: shortText,
    phone: shortText,
    group: shortText,
    age: (value) => /^\d{1,3}$/.test(value) && Number(value) <= 150,
    course: oneOf(COURSES),
    course_format: oneOf(COURSE_FORMATS),
    course_type: oneOf(COURSE_TYPES),
    status: oneOf(ORDER_STATUSES),
    start_date: isValidDate,
    end_date: isValidDate,
    my: (value) => value === "true"
};

const isValidOrder = (value: string) => (SORTABLE_COLUMNS as readonly string[]).includes(value.replace(/^-/, ""));

// A hand-edited or outdated link (?order=foo, ?status=Done, ?page=abc) would make GET /orders answer 400
// and leave the table empty. Returns the URL params without the bad values, or null when all of them are fine
export function cleanOrderParams(params: URLSearchParams): URLSearchParams | null {
    const next = new URLSearchParams(params);
    let changed = false;
    const drop = (key: string) => {
        next.delete(key);
        changed = true;
    };

    const order = params.get("order");
    if (order !== null && !isValidOrder(order)) drop("order");

    const page = params.get("page");
    if (page !== null && !/^[1-9]\d*$/.test(page)) drop("page");

    (Object.keys(FILTER_RULES) as FilterKey[]).forEach((key) => {
        const values = params.getAll(key);
        if (!values.length) return;
        // a repeated param (?status=New&status=Agree) is an array for the API, which rejects it
        if (values.length > 1 || !values[0] || !FILTER_RULES[key](values[0])) drop(key);
    });

    const start = next.get("start_date");
    const end = next.get("end_date");
    if (start && end && start > end) drop("end_date");

    return changed ? next : null;
}
