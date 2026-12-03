import z from "zod";

export const signInSchema = z.object({
    email: z.email(),
    password: z.string().min(1)
});

// Activate page (section 11): Password + Confirm Password
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const setPasswordSchema = z
    .strictObject({
        password: z
            .string()
            .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`)
            .max(PASSWORD_MAX, `Password must be at most ${PASSWORD_MAX} characters`)
            .refine((value) => value.trim() === value, "Password must not start or end with a space"),
        confirmPassword: z.string()
    })
    .refine(({ password, confirmPassword }) => password === confirmPassword, {
        message: "Passwords do not match",
        path: ["confirmPassword"]
    });

export type ISignIn = z.infer<typeof signInSchema>;
export type ISetPassword = z.infer<typeof setPasswordSchema>;
