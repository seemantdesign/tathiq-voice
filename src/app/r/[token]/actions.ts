"use server";

import { z } from "zod";
import { logServerError } from "@/server/log";
import { enterDeviceCode, sendDeviceCode } from "@/server/resume/links";

const token = z.string().min(20).max(100);
const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/);

export async function requestCode(linkToken: string) {
  try {
    return await sendDeviceCode(token.parse(linkToken));
  } catch (error) {
    logServerError("requestCode", error);
    return "failed" as const;
  }
}

export async function submitCode(linkToken: string, entered: string) {
  const parsed = code.safeParse(entered);
  if (!parsed.success) return "wrong" as const;
  try {
    return await enterDeviceCode(token.parse(linkToken), parsed.data);
  } catch (error) {
    logServerError("submitCode", error);
    return "failed" as const;
  }
}
