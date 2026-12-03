import { STATISTICS_KEYS } from "../constants";
import type { Manager, OrderStatistics } from "../types";
import { Button, Input } from "./ui";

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

// the link from the last Activate / Recovery password click on this card
export interface ActionLink {
    link: string;
    copied: boolean;
}

interface ManagerCardProps {
    manager: Manager;
    pending: boolean;
    actionLink?: ActionLink;
    onActionLink: () => void;
    onBan: () => void;
    onUnban: () => void;
}

// a manager in the admin panel: id, email, name, surname, is_active, last_login and their order statistics;
// Activate (not active yet) or Recovery password (active) copies a 30-minute link (section 11), Ban / Unban
export function ManagerCard({ manager, pending, actionLink, onActionLink, onBan, onUnban }: ManagerCardProps) {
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
                {actionLink && <ActionLinkNotice {...actionLink} />}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
                {manager.is_banned && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">banned</span>
                )}
                <Button onClick={onActionLink} disabled={pending}>
                    {manager.is_active ? "Recovery password" : "Activate"}
                </Button>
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

// the link stays visible, so it can be copied by hand if the browser blocked the clipboard
function ActionLinkNotice({ link, copied }: ActionLink) {
    return (
        <div className="space-y-1 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
            <p>
                {copied ? "Link copied to the clipboard." : "Copy this link and send it to the manager."} It works once,
                for 30 minutes.
            </p>
            <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Activation link" />
        </div>
    );
}
