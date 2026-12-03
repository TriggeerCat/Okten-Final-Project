import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { publicApi, useAction } from "../api";
import { useAuth } from "../auth";
import { PASSWORD_MAX, PASSWORD_MIN } from "../constants";
import type { ActionTokenUser } from "../types";
import { Alert, Button, Card, FormField, Input, Loading } from "../components/ui";

type FormKey = "password" | "confirmPassword";
type FormValues = Record<FormKey, string>;

// same rules as setPasswordSchema on the server
const validate = ({ password, confirmPassword }: FormValues) => {
    const errors: Partial<Record<FormKey, string>> = {};
    if (password.length < PASSWORD_MIN) errors.password = `At least ${PASSWORD_MIN} characters`;
    else if (password.length > PASSWORD_MAX) errors.password = `At most ${PASSWORD_MAX} characters`;
    else if (password.trim() !== password) errors.password = "Must not start or end with a space";
    if (!confirmPassword) errors.confirmPassword = "Required";
    else if (confirmPassword !== password) errors.confirmPassword = "Passwords do not match";
    return errors;
};

// opened from an Activate / Recovery password link (section 11): Password, Confirm Password, Activate,
// then the login page. The link works once and for 30 minutes
export function ActivatePage() {
    const { token = "" } = useParams();
    const navigate = useNavigate();
    const { user, signOut } = useAuth();

    const [target, setTarget] = useState<ActionTokenUser | null>(null);
    const [linkError, setLinkError] = useState<string | null>(null);
    const [values, setValues] = useState<FormValues>({ password: "", confirmPassword: "" });
    const [errors, setErrors] = useState<Partial<Record<FormKey, string>>>({});
    const submitAction = useAction();

    // check the link first, so an expired or used one shows an error instead of the form
    useEffect(() => {
        let cancelled = false;
        publicApi<ActionTokenUser>(`/auth/activate/${encodeURIComponent(token)}`)
            .then((result) => !cancelled && setTarget(result))
            .catch((e: Error) => !cancelled && setLinkError(e.message));
        return () => {
            cancelled = true;
        };
    }, [token]);

    const set = (key: FormKey, value: string) => {
        setValues((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const found = validate(values);
        setErrors(found);
        if (Object.keys(found).length) return;

        const done = await submitAction.run(async () => {
            await publicApi(`/auth/activate/${encodeURIComponent(token)}`, { method: "POST", body: values });
            return true;
        });
        if (!done) return;

        // the login page sends a signed-in user away, e.g. an admin who opened the link to try it
        if (user) await signOut();
        navigate("/login", {
            replace: true,
            state: { message: "Password set. Sign in with your email and the new password.", email: target?.email }
        });
    };

    if (linkError) {
        return (
            <Card title="Activate account" className="mx-auto max-w-sm">
                <Alert error={linkError} />
                <p className="mt-3 text-sm text-slate-500">Ask the admin for a new link.</p>
            </Card>
        );
    }
    if (!target) return <Loading />;

    return (
        <Card title={target.is_active ? "Set a new password" : "Activate account"} className="mx-auto max-w-sm">
            <p className="mb-3 text-sm text-slate-500">
                {target.name} {target.surname} ({target.email})
            </p>
            <form onSubmit={submit} noValidate className="space-y-3">
                <FormField label="Password" error={errors.password}>
                    <Input
                        type="password"
                        autoComplete="new-password"
                        value={values.password}
                        onChange={(e) => set("password", e.target.value)}
                        aria-invalid={!!errors.password}
                        autoFocus
                    />
                </FormField>
                <FormField label="Confirm Password" error={errors.confirmPassword}>
                    <Input
                        type="password"
                        autoComplete="new-password"
                        value={values.confirmPassword}
                        onChange={(e) => set("confirmPassword", e.target.value)}
                        aria-invalid={!!errors.confirmPassword}
                    />
                </FormField>
                <Alert error={submitAction.error} />
                <Button type="submit" className="w-full" disabled={submitAction.pending}>
                    Activate
                </Button>
            </form>
        </Card>
    );
}
