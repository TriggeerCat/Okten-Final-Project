import { useState, type FormEvent, type ReactNode } from "react";
import { api, useAction } from "../api";
import { COURSE_FORMATS, COURSE_TYPES, COURSES, ORDER_STATUSES } from "../constants";
import type { Group, Order } from "../types";
import { Alert, Button, Input, Modal, Select } from "./ui";

// the 12 fields of the form (section 7), in the order PATCH /orders/:id accepts them
type FormKey =
    | "group"
    | "status"
    | "name"
    | "sum"
    | "surname"
    | "alreadyPaid"
    | "email"
    | "course"
    | "phone"
    | "course_format"
    | "age"
    | "course_type";
type FormValues = Record<FormKey, string>;

const toForm = (order: Order): FormValues => {
    const str = (value: string | number | null) => (value === null || value === undefined ? "" : String(value));
    return {
        group: order.group?._id ?? "",
        status: str(order.status),
        name: str(order.name),
        sum: str(order.sum),
        surname: str(order.surname),
        alreadyPaid: str(order.alreadyPaid),
        email: str(order.email),
        course: str(order.course),
        phone: str(order.phone),
        course_format: str(order.course_format),
        age: str(order.age),
        course_type: str(order.course_type)
    };
};

const isWholeNumber = (value: string, max: number) => /^\d+$/.test(value) && Number(value) <= max;

// same rules as orderEditSchema on the server; an empty field is always allowed (it clears the value)
const validate = (values: FormValues) => {
    const errors: Partial<Record<FormKey, string>> = {};
    const v = (key: FormKey) => values[key].trim();

    if (v("name").length > 50) errors.name = "At most 50 characters";
    if (v("surname").length > 50) errors.surname = "At most 50 characters";
    if (v("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) errors.email = "Invalid email";
    if (v("phone") && !/^\+?[\d\s()-]{5,20}$/.test(v("phone"))) errors.phone = "Invalid phone number";
    if (v("age") && !isWholeNumber(v("age"), 150)) errors.age = "Whole number from 0 to 150";
    if (v("sum") && !isWholeNumber(v("sum"), 1_000_000_000)) errors.sum = "Whole number, 0 or more";
    if (v("alreadyPaid") && !isWholeNumber(v("alreadyPaid"), 1_000_000_000))
        errors.alreadyPaid = "Whole number, 0 or more";
    return errors;
};

function FormField({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
    return (
        <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-500 uppercase">{label}</span>
            {children}
            {error && <span className="block text-xs text-red-600">{error}</span>}
        </label>
    );
}

interface EditOrderModalProps {
    order: Order;
    groups: Group[];
    onClose: () => void;
    onSaved: (order: Order) => void;
    onGroupCreated: (group: Group) => void;
}

// EDIT form (section 7): every field optional, group dropdown with ADD GROUP, Close / Submit
export function EditOrderModal({ order, groups, onClose, onSaved, onGroupCreated }: EditOrderModalProps) {
    const initial = toForm(order);
    const [values, setValues] = useState(initial);
    const [errors, setErrors] = useState<Partial<Record<FormKey, string>>>({});
    const [newGroup, setNewGroup] = useState<string | null>(null);
    const save = useAction();
    const addGroup = useAction();

    const set = (key: FormKey, value: string) => {
        setValues((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const text = (key: FormKey, label: string, props: { type?: string; inputMode?: "numeric" } = {}) => (
        <FormField label={label} error={errors[key]}>
            <Input value={values[key]} onChange={(e) => set(key, e.target.value)} aria-invalid={!!errors[key]} {...props} />
        </FormField>
    );

    const select = (key: FormKey, label: string, options: readonly string[]) => (
        <FormField label={label} error={errors[key]}>
            <Select value={values[key]} onChange={(e) => set(key, e.target.value)}>
                <option value="">—</option>
                {options.map((option) => (
                    <option key={option}>{option}</option>
                ))}
            </Select>
        </FormField>
    );

    const createGroup = async () => {
        const group = await addGroup.run(() => api<Group>("/groups", { method: "POST", body: { name: newGroup } }));
        if (!group) return;
        onGroupCreated(group);
        set("group", group._id);
        setNewGroup(null);
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const found = validate(values);
        setErrors(found);
        if (Object.keys(found).length) return;

        // only changed fields: old dump values that the form would reject stay untouched
        const changes = Object.fromEntries(
            (Object.keys(values) as FormKey[])
                .filter((key) => values[key].trim() !== initial[key].trim())
                .map((key) => [key, values[key].trim() || null])
        );
        if (!Object.keys(changes).length) {
            onClose();
            return;
        }

        const saved = await save.run(() => api<Order>(`/orders/${order._id}`, { method: "PATCH", body: changes }));
        if (saved) onSaved(saved);
    };

    return (
        <Modal title={`Edit order #${order.id ?? order._id}`} onClose={onClose}>
            <form onSubmit={submit} noValidate className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Group" error={addGroup.error ?? undefined}>
                        {newGroup === null ? (
                            <div className="flex gap-2">
                                <Select value={values.group} onChange={(e) => set("group", e.target.value)}>
                                    <option value="">—</option>
                                    {groups.map((group) => (
                                        <option key={group._id} value={group._id}>
                                            {group.name}
                                        </option>
                                    ))}
                                </Select>
                                <Button type="button" variant="secondary" className="whitespace-nowrap" onClick={() => setNewGroup("")}>
                                    ADD GROUP
                                </Button>
                            </div>
                        ) : (
                            <div className="flex gap-2">
                                <Input
                                    autoFocus
                                    placeholder="New group name"
                                    value={newGroup}
                                    maxLength={50}
                                    onChange={(e) => setNewGroup(e.target.value)}
                                    onKeyDown={(e) => {
                                        // Enter adds the group instead of submitting the whole form
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            if (newGroup.trim()) createGroup();
                                        }
                                    }}
                                />
                                <Button type="button" onClick={createGroup} disabled={!newGroup.trim() || addGroup.pending}>
                                    ADD
                                </Button>
                                <Button type="button" variant="secondary" onClick={() => setNewGroup(null)}>
                                    SELECT
                                </Button>
                            </div>
                        )}
                    </FormField>
                    {select("status", "Status", ORDER_STATUSES)}
                    {text("name", "Name")}
                    {text("sum", "Sum", { inputMode: "numeric" })}
                    {text("surname", "Surname")}
                    {text("alreadyPaid", "Already paid", { inputMode: "numeric" })}
                    {text("email", "Email", { type: "email" })}
                    {select("course", "Course", COURSES)}
                    {text("phone", "Phone", { type: "tel" })}
                    {select("course_format", "Course format", COURSE_FORMATS)}
                    {text("age", "Age", { inputMode: "numeric" })}
                    {select("course_type", "Course type", COURSE_TYPES)}
                </div>

                <Alert error={save.error} />
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        CLOSE
                    </Button>
                    <Button type="submit" disabled={save.pending}>
                        SUBMIT
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
