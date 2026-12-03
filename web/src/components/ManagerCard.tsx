import { STATISTICS_KEYS } from "../constants";
import type { Manager, OrderStatistics } from "../types";
import { Button } from "./ui";

// "total: 12  Agree: 3 ..." in the spec's order (section 10)
export function StatisticsList({ statistics, className = "" }: { statistics: OrderStatistics; className?: string }) {
    return (
        <dl className={`flex flex-wrap gap-x-4 gap-y-1 text-sm ${className}`}>
            {STATISTICS_KEYS.map((key) => (
                <div key={key} className="flex gap-1">
                    <dt className="text-slate-500">{key}:</dt>
                    <dd className="font-semibold">{statistics[key]}</dd>
                </div>
            ))}
        </dl>
    );
}

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleString("uk-UA") : "null");

interface ManagerCardProps {
    manager: Manager;
    pending: boolean;
    onBan: () => void;
    onUnban: () => void;
}

// a manager in the admin panel: id, email, name, surname, is_active, last_login and their order statistics.
// Activate / Recovery password buttons come with section 11
export function ManagerCard({ manager, pending, onBan, onUnban }: ManagerCardProps) {
    const fields: [string, string][] = [
        ["id", manager._id],
        ["email", manager.email],
        ["name", manager.name],
        ["surname", manager.surname],
        ["is_active", String(manager.is_active)],
        ["last_login", formatDate(manager.last_login)]
    ];

    return (
        <article
            className={`flex flex-col gap-3 rounded-lg border bg-white p-4 shadow-sm sm:flex-row sm:items-start sm:justify-between ${
                manager.is_banned ? "border-red-300" : "border-transparent"
            }`}
        >
            <div className="min-w-0 space-y-2">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                    {fields.map(([label, value]) => (
                        <div key={label} className="contents">
                            <dt className="text-slate-500">{label}:</dt>
                            <dd className="break-all">{value}</dd>
                        </div>
                    ))}
                </dl>
                <StatisticsList statistics={manager.statistics} />
            </div>
            <div className="flex shrink-0 items-center gap-2">
                {manager.is_banned && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">banned</span>
                )}
                <Button variant="danger" onClick={onBan} disabled={pending || manager.is_banned}>
                    Ban
                </Button>
                <Button variant="secondary" onClick={onUnban} disabled={pending || !manager.is_banned}>
                    Unban
                </Button>
            </div>
        </article>
    );
}
