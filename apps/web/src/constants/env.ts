import { z } from "zod";

const webEnvSchema = z.object({
  VITE_API_URL: z.string().url().default("http://localhost:4000/api/v1"),
});

const parsed = webEnvSchema.safeParse({
  VITE_API_URL: import.meta.env.VITE_API_URL || "http://localhost:4000/api/v1",
});

export const webEnv = parsed.success
  ? parsed.data
  : {
      VITE_API_URL: "http://localhost:4000/api/v1",
    };
