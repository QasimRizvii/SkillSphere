import { z } from "zod";

const webEnvSchema = z.object({
  VITE_API_URL: z.string().url().default("http://localhost:4000/api/v1"),
  VITE_RAZORPAY_KEY_ID: z.string().trim().optional().default(""),
});

const parsed = webEnvSchema.safeParse({
  VITE_API_URL: import.meta.env.VITE_API_URL || "http://localhost:4000/api/v1",
  VITE_RAZORPAY_KEY_ID: import.meta.env.VITE_RAZORPAY_KEY_ID || "",
});

export const webEnv = parsed.success
  ? parsed.data
  : {
      VITE_API_URL: "http://localhost:4000/api/v1",
      VITE_RAZORPAY_KEY_ID: "",
    };
