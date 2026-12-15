import type { ApiMethods, Opts } from "@grammyjs/types";
import { env } from "./env.ts";

type Method = keyof ApiMethods<never>;

interface ApiResponse<M extends Method> {
  description?: string;
  ok: boolean;
  result: ReturnType<ApiMethods<never>[M]>;
}

export const callTelegram = async <M extends Method>(
  method: M,
  params: Opts<never>[M]
) => {
  const response = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    }
  );
  const body = (await response.json()) as ApiResponse<M>;

  if (!body.ok) {
    throw new Error(body.description);
  }

  return body.result;
};
