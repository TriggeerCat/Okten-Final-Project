export type Role = "admin" | "manager";

export interface User {
    _id: string;
    email: string;
    name: string;
    surname: string;
    role: Role;
    is_active: boolean;
    is_banned: boolean;
    last_login: string | null;
}

export interface Tokens {
    accessToken: string;
    refreshToken: string;
}

export interface AuthResponse {
    user: User;
    tokens: Tokens;
}

export interface Paginated<T> {
    data: T[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

export interface Order {
    _id: string;
    id?: number;
    name: string | null;
    surname: string | null;
    email: string | null;
    phone: string | null;
    age: number | null;
    course: string | null;
    course_format: string | null;
    course_type: string | null;
    status: string | null;
    sum: number | null;
    alreadyPaid: number | null;
    created_at: string;
    utm: string | null;
    msg: string | null;
    manager: { _id: string; name: string; surname: string } | null;
    group: { _id: string; name: string } | null;
}

export interface Group {
    _id: string;
    name: string;
}

export interface OrderComment {
    _id: string;
    text: string;
    createdAt: string;
    author: { _id: string; name: string; surname: string } | null;
}

// order counts from GET /admin/statistics and each manager card; no status counts as New
export type OrderStatistics = { total: number } & Record<"In work" | "New" | "Agree" | "Disagree" | "Dubbing", number>;

// a card in the admin panel's managers list (GET /admin/managers)
export interface Manager extends User {
    createdAt: string;
    statistics: OrderStatistics;
}

// who an activate / recovery link is for (GET /auth/activate/:token)
export type ActionTokenUser = Pick<User, "email" | "name" | "surname" | "is_active">;
