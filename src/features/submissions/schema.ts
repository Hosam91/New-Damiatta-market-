import { z } from "zod";
import { productSchema } from "@/features/products/schema";

/** Same validation as an admin-entered product, minus the status field a visitor never sets. */
export const submissionSchema = productSchema.omit({ status: true });

export type SubmissionInput = z.input<typeof submissionSchema>;
