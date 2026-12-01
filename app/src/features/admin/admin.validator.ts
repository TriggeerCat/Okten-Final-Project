import z from "zod";

const personName = z.string().trim().min(1, "Required").max(50);

// Create form (section 10): Email, Name, Surname. The manager sets a password on activation (section 11).
export const createManagerSchema = z.strictObject({
    // trimmed before the format check, so " a@b.com " is accepted
    email: z.string().trim().toLowerCase().pipe(z.email().max(100)),
    name: personName,
    surname: personName
});

export const managerListQuerySchema = z.object({
    page: z.coerce.number().int().min(1).optional().default(1)
});

export type ICreateManagerDTO = z.infer<typeof createManagerSchema>;
export type IManagerListQuery = z.infer<typeof managerListQuerySchema>;
