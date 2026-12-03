import { useState, type FormEvent } from "react";
import { api, useAction } from "../api";
import type { Manager } from "../types";
import { Alert, Button, FormField, Input, Modal } from "./ui";

type FormKey = "email" | "name" | "surname";
type FormValues = Record<FormKey, string>;

// same rules as createManagerSchema on the server (all three fields required)
const validate = (values: FormValues) => {
    const errors: Partial<Record<FormKey, string>> = {};
    const email = values.email.trim();

    if (!email) errors.email = "Required";
    else if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Invalid email";
    for (const key of ["name", "surname"] as const) {
        const value = values[key].trim();
        if (!value) errors[key] = "Required";
        else if (value.length > 50) errors[key] = "At most 50 characters";
    }
    return errors;
};

interface CreateManagerModalProps {
    onClose: () => void;
    onCreated: (manager: Manager) => void;
}

// Create form (section 10): Email, Name, Surname; Cancel / Create.
// The manager has no password until they open the activation link (section 11)
export function CreateManagerModal({ onClose, onCreated }: CreateManagerModalProps) {
    const [values, setValues] = useState<FormValues>({ email: "", name: "", surname: "" });
    const [errors, setErrors] = useState<Partial<Record<FormKey, string>>>({});
    const create = useAction();

    const set = (key: FormKey, value: string) => {
        setValues((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const found = validate(values);
        setErrors(found);
        if (Object.keys(found).length) return;

        const body = { email: values.email.trim(), name: values.name.trim(), surname: values.surname.trim() };
        const manager = await create.run(() => api<Manager>("/admin/managers", { method: "POST", body }));
        if (manager) onCreated(manager);
    };

    const field = (key: FormKey, label: string, type = "text") => (
        <FormField label={label} error={errors[key]}>
            <Input
                type={type}
                value={values[key]}
                onChange={(e) => set(key, e.target.value)}
                aria-invalid={!!errors[key]}
                autoFocus={key === "email"}
            />
        </FormField>
    );

    return (
        <Modal title="Create manager" onClose={onClose}>
            <form onSubmit={submit} noValidate className="space-y-3">
                {field("email", "Email", "email")}
                {field("name", "Name")}
                {field("surname", "Surname")}
                <Alert error={create.error} />
                <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={create.pending}>
                        Create
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
