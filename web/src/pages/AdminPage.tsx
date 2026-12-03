import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api, useAction, useApi } from "../api";
import type { Manager, OrderStatistics, Paginated, User } from "../types";
import { Alert, Button, Card, Loading } from "../components/ui";
import { Paginator } from "../components/Paginator";
import { CreateManagerModal } from "../components/CreateManagerModal";
import { ManagerCard, StatisticsList, type ActionLink } from "../components/ManagerCard";
import { copyText } from "../clipboard";

// admin panel (section 10): order statistics, Create button, managers newest first with paging (?page in the URL)
export function AdminPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const page = Math.max(1, Math.floor(Number(searchParams.get("page"))) || 1);

    const statistics = useApi<OrderStatistics>("/admin/statistics");
    const managers = useApi<Paginated<Manager>>(`/admin/managers?page=${page}`);
    const action = useAction();
    const [creating, setCreating] = useState(false);
    const [pendingId, setPendingId] = useState<string | null>(null);
    const [actionLinks, setActionLinks] = useState<Record<string, ActionLink>>({});

    const setPage = (next: number) => setSearchParams(next > 1 ? { page: String(next) } : {});

    // a link to a page past the end opens the last page
    const totalPages = managers.data?.totalPages;
    useEffect(() => {
        if (totalPages && page > totalPages) setSearchParams({ page: String(totalPages) }, { replace: true });
    }, [page, totalPages, setSearchParams]);

    // new managers are at the top of the list, so show page 1
    const onCreated = () => {
        setCreating(false);
        if (page === 1) managers.reload();
        else setPage(1);
    };

    // Activate / Recovery password (section 11): a new single-use link, copied to the clipboard
    const createActionLink = async (manager: Manager) => {
        setPendingId(manager._id);
        const result = await action.run(() =>
            api<{ token: string }>(`/admin/managers/${manager._id}/action-token`, { method: "POST" })
        );
        if (result) {
            const link = `${window.location.origin}/activate/${result.token}`;
            const copied = await copyText(link);
            setActionLinks((prev) => ({ ...prev, [manager._id]: { link, copied } }));
        }
        setPendingId(null);
    };

    // the API returns the user without statistics, so they are kept from the card
    const setBanned = async (manager: Manager, banned: boolean) => {
        setPendingId(manager._id);
        const updated = await action.run(() =>
            api<User>(`/admin/managers/${manager._id}/${banned ? "ban" : "unban"}`, { method: "PATCH" })
        );
        setPendingId(null);
        if (updated) {
            managers.setData(
                (prev) =>
                    prev && {
                        ...prev,
                        data: prev.data.map((m) => (m._id === updated._id ? { ...m, ...updated } : m))
                    }
            );
        }
    };

    return (
        <div className="space-y-4">
            <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                        <h2 className="text-lg font-semibold">Orders statistic</h2>
                        {statistics.data && <StatisticsList statistics={statistics.data} className="text-base" />}
                        {statistics.loading && !statistics.data && <p className="text-sm text-slate-400">Loading...</p>}
                        <Alert error={statistics.error} />
                    </div>
                    <Button onClick={() => setCreating(true)}>Create</Button>
                </div>
            </Card>

            <Alert error={managers.error ?? action.error} />
            {managers.loading && !managers.data && <Loading />}
            {managers.data && managers.data.data.length === 0 && (
                <p className="py-8 text-center text-slate-400">No managers yet.</p>
            )}
            <div className={`space-y-3 ${managers.loading ? "opacity-60" : ""}`}>
                {managers.data?.data.map((manager) => (
                    <ManagerCard
                        key={manager._id}
                        manager={manager}
                        pending={pendingId === manager._id}
                        actionLink={actionLinks[manager._id]}
                        onActionLink={() => createActionLink(manager)}
                        onBan={() => setBanned(manager, true)}
                        onUnban={() => setBanned(manager, false)}
                    />
                ))}
            </div>
            {managers.data && <Paginator page={page} totalPages={managers.data.totalPages} onChange={setPage} />}

            {creating && <CreateManagerModal onClose={() => setCreating(false)} onCreated={onCreated} />}
        </div>
    );
}
