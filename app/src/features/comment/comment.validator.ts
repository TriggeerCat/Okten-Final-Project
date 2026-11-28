import z from "zod";

export const createCommentSchema = z.object({
    text: z.string().trim().min(1, "Comment is required").max(1000)
});

export type ICreateCommentDTO = z.infer<typeof createCommentSchema>;
