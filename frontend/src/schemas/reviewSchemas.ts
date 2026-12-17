import { z } from "zod";
import { MAX_RATING, MAX_REVIEW_COMMENT_LENGTH, MIN_RATING } from "../constants/validation";

export const submitReviewSchema = z.object({
  rate: z
    .number()
    .int()
    .min(MIN_RATING, `Rating must be at least ${MIN_RATING}.`)
    .max(MAX_RATING, `Rating cannot exceed ${MAX_RATING}.`),
  comment: z
    .string()
    .trim()
    .max(
      MAX_REVIEW_COMMENT_LENGTH,
      `Comment cannot exceed ${MAX_REVIEW_COMMENT_LENGTH} characters.`
    )
    .optional(),
});

export type SubmitReviewValues = z.infer<typeof submitReviewSchema>;
