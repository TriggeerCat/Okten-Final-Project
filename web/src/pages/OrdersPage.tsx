import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { downloadFile, toQuery, useAction, useApi } from "../api";
import { FILTER_KEYS, type FilterKey, type Filters } from "../constants";
import type { Group, Order, Paginated } from "../types";
import { Alert, Loading } from "../components/ui";
import { Paginator } from "../components/Paginator";
import { FilterPanel } from "../components/FilterPanel";
import { OrderDetails } from "../components/OrderDetails";
import { EditOrderModal } from "../components/EditOrderModal";
import { cleanOrderParams, DEFAULT_ORDER, SORTABLE_COLUMNS } from "../orderQuery";

const COLUMNS: readonly (keyof Order)[] = SORTABLE_COLUMNS;

const formatCell = (order: Order, column: keyof Order) => {
    const value = order[column];
    if (value === null || value === undefined) return "null";
    if (column === "created_at") return new Date(String(value)).toLocaleDateString("uk-UA");
    // section 5: the manager column shows the manager's surname
    if (column === "manager") return order.manager?.surname ?? "null";
    if (column === "group") return order.group?.name ?? "null";
    return String(value);
};

// filter panel + table + paginator; page, order and every filter live in the URL.
// A click on a row expands it (section 6); EDIT in the expanded row opens the edit form (section 7)
export function OrdersPage() {
    const [rawParams, setSearchParams] = useSearchParams();
    // bad values from a hand-edited link are left out of the request and removed from the URL (effect below)
    const cleanParams = useMemo(() => cleanOrderParams(rawParams), [rawParams]);
    const searchParams = cleanParams ?? rawParams;
    const page = Number(searchParams.get("page")) || 1;
    const order = searchParams.get("order") ?? DEFAULT_ORDER;

    useEffect(() => {
        if (cleanParams) setSearchParams(cleanParams, { replace: true });
    }, [cleanParams, setSearchParams]);

    const filters = useMemo(
        () => Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""])) as Filters,
        [searchParams]
    );
    const filterQuery = toQuery({ order, ...filters });

    const { data, error, loading, reload, setData } = useApi<Paginated<Order>>(
        `/orders${toQuery({ page, order, ...filters })}`
    );
    const { data: groups, setData: setGroups } = useApi<Group[]>("/groups");
    const excel = useAction();
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [editing, setEditing] = useState<Order | null>(null);

    // puts the server's copy of a changed order into the table without reloading the page
    const updateRow = (updated: Order) =>
        setData((prev) => prev && { ...prev, data: prev.data.map((row) => (row._id === updated._id ? updated : row)) });

    // a new group goes into the edit form and the filter dropdown, sorted like GET /groups
    const addGroup = (group: Group) =>
        setGroups((prev) => [...(prev ?? []), group].sort((a, b) => a.name.localeCompare(b.name)));

    // a link to a page past the end (e.g. after filtering) opens the last page instead of an empty table
    useEffect(() => {
        if (data && page > data.totalPages) {
            const next = new URLSearchParams(searchParams);
            next.set("page", String(data.totalPages));
            setSearchParams(next, { replace: true });
        }
    }, [data, page, searchParams, setSearchParams]);

    const setParam = (key: string, value: string | number) => {
        const next = new URLSearchParams(searchParams);
        next.set(key, String(value));
        setSearchParams(next);
    };

    // a new filter starts from page 1; replace keeps typing from filling the browser history.
    // Reads the live URL: react-router's updater sees the params of the last render, so two quick
    // changes (a debounced input firing right after a dropdown) would otherwise drop one of them
    const setFilter = useCallback(
        (key: FilterKey, value: string) => {
            const next = new URLSearchParams(window.location.search);
            if (value) next.set(key, value);
            else next.delete(key);
            next.delete("page");
            setSearchParams(next, { replace: true });
        },
        [setSearchParams]
    );

    // keeps the sort order, drops filters and page
    const resetFilters = () => {
        const next = new URLSearchParams();
        if (searchParams.has("order")) next.set("order", order);
        setSearchParams(next);
    };

    const exportExcel = () => excel.run(() => downloadFile(`/orders/excel${filterQuery}`, "orders.xlsx"));

    const toggleSort = (column: string) => {
        const next = new URLSearchParams(searchParams);
        next.set("order", order === column ? `-${column}` : column);
        next.delete("page");
        setSearchParams(next);
    };

    return (
        <div className="space-y-3">
            <FilterPanel
                filters={filters}
                groups={groups ?? []}
                onChange={setFilter}
                onReset={resetFilters}
                onRefresh={reload}
                onExport={exportExcel}
                exporting={excel.pending}
            />
            <Alert error={error ?? excel.error} />
            <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
                <table className="w-full text-left text-sm">
                    <thead className="bg-green-600 text-white">
                        <tr>
                            {COLUMNS.map((column) => (
                                <th
                                    key={column}
                                    onClick={() => toggleSort(column)}
                                    className="cursor-pointer px-2 py-2 whitespace-nowrap select-none"
                                >
                                    {column}
                                    {order === column && " ▲"}
                                    {order === `-${column}` && " ▼"}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {data?.data.map((row, index) => {
                            const expanded = row._id === expandedId;
                            return (
                                <Fragment key={row._id}>
                                    <tr
                                        onClick={() => setExpandedId(expanded ? null : row._id)}
                                        aria-expanded={expanded}
                                        className={`cursor-pointer border-t border-slate-100 hover:bg-green-50 ${
                                            expanded ? "bg-green-100" : index % 2 ? "" : "bg-slate-50"
                                        }`}
                                    >
                                        {COLUMNS.map((column) => (
                                            <td key={column} className="px-2 py-1.5 whitespace-nowrap">
                                                {formatCell(row, column)}
                                            </td>
                                        ))}
                                    </tr>
                                    {expanded && (
                                        <tr className="bg-green-50">
                                            <td colSpan={COLUMNS.length}>
                                                {/* the table is wider than the screen: keep the panel in the visible part */}
                                                <div className="sticky left-0 max-w-[min(calc(100vw-3rem),1504px)]">
                                                    <OrderDetails
                                                        order={row}
                                                        onOrderChange={updateRow}
                                                        onEdit={() => setEditing(row)}
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                    </tbody>
                </table>
                {loading && <Loading />}
                {!loading && data?.data.length === 0 && (
                    <p className="py-8 text-center text-slate-400">
                        {Object.values(filters).some(Boolean)
                            ? "No orders match the filters."
                            : "No orders. Did you restore the dump?"}
                    </p>
                )}
            </div>

            {data && (
                <Paginator page={data.page} totalPages={data.totalPages} onChange={(p) => setParam("page", p)} />
            )}

            {editing && (
                <EditOrderModal
                    order={editing}
                    groups={groups ?? []}
                    onClose={() => setEditing(null)}
                    onSaved={(saved) => {
                        updateRow(saved);
                        setEditing(null);
                    }}
                    onGroupCreated={addGroup}
                />
            )}
        </div>
    );
}
