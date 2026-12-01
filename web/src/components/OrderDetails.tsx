import { useState, type FormEvent } from "react";
import { api, useAction, useApi } from "../api";
import { useAuth } from "../auth";
import type { Order, OrderComment } from "../types";
import { Alert, Button, Input } from "./ui";

// section 6: once an order has a manager, only that manager may comment on it or edit it (admins included)
export const canEditOrder = (order: Order, userId: string | undefined) => !order.manager || order.manager._id === userId;

const formatDateTime = (value: string) =>
    new Date(value).toLocaleString("uk-UA", { dateStyle: "short", timeStyle: "short" });

interface OrderDetailsProps {
    order: Order;
    // the server's copy of the order after a comment (manager and status may have changed)
    onOrderChange: (order: Order) => void;
    onEdit: () => void;
}

// expanded row (section 6): Message, UTM, comment history, comment form and the EDIT button
export function OrderDetails({ order, onOrderChange, onEdit }: OrderDetailsProps) {
    const { user } = useAuth();
    const comments = useApi<OrderComment[]>(`/orders/${order._id}/comments`);
    const send = useAction();
    const [text, setText] = useState("");

    const editable = canEditOrder(order, user?._id);
    const lockedReason = editable ? undefined : `Assigned to ${order.manager?.name} ${order.manager?.surname}`;

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const result = await send.run(() =>
            api<{ comment: OrderComment; order: Order }>(`/orders/${order._id}/comments`, {
                method: "POST",
                body: { text }
            })
        );
        if (!result) return;
        setText("");
        comments.setData((list) => [...(list ?? []), result.comment]);
        onOrderChange(result.order);
    };

    return (
        <div className="grid gap-4 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
            <div className="space-y-2 text-sm">
                <p className="break-words whitespace-pre-wrap">
                    <span className="font-semibold">Message: </span>
                    {order.msg ?? "null"}
                </p>
                <p className="break-words">
                    <span className="font-semibold">UTM: </span>
                    {order.utm ?? "null"}
                </p>
                <Button onClick={onEdit} disabled={!editable} title={lockedReason}>
                    EDIT
                </Button>
            </div>

            <div className="space-y-2">
                {comments.loading && <p className="text-sm text-slate-400">Loading comments...</p>}
                <Alert error={comments.error} />
                {comments.data?.length === 0 && <p className="text-sm text-slate-400">No comments yet.</p>}
                {!!comments.data?.length && (
                    <ul className="max-h-60 space-y-1.5 overflow-y-auto">
                        {comments.data.map((comment) => (
                            <li key={comment._id} className="rounded-md bg-white px-3 py-2 text-sm shadow-sm">
                                <p className="break-words whitespace-pre-wrap">{comment.text}</p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {comment.author ? `${comment.author.name} ${comment.author.surname}` : "deleted user"}
                                    {" · "}
                                    {formatDateTime(comment.createdAt)}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}

                <form onSubmit={submit} className="flex gap-2">
                    <Input
                        placeholder={editable ? "Comment" : lockedReason}
                        aria-label="Comment"
                        value={text}
                        maxLength={1000}
                        onChange={(e) => setText(e.target.value)}
                        disabled={!editable || send.pending}
                    />
                    <Button type="submit" disabled={!editable || send.pending || !text.trim()}>
                        SUBMIT
                    </Button>
                </form>
                <Alert error={send.error} />
            </div>
        </div>
    );
}
