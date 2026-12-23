import crypto from "crypto";
import { query } from "../db";
import { getSiteSettings } from "./settings";

function createSignature(orderId: number, action: string, token: string): string {
  return crypto
    .createHmac("sha256", token || "")
    .update(`${orderId}:${action.toLowerCase()}`)
    .digest("hex")
    .toLowerCase()
    .slice(0, 12);
}

function createCallbackData(orderId: number, action: string, token: string): string {
  return `order:${orderId}:${action.toLowerCase()}:${createSignature(orderId, action, token)}`;
}

async function getRecipients(): Promise<{ token: string; chatIds: string[] }> {
  const settings = await getSiteSettings();
  const token = (settings.TelegramBotToken || process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const rawChatIds = settings.TelegramChatIds || process.env.TELEGRAM_CHAT_ID || "";
  const chatIds = Array.from(
    new Set(
      rawChatIds
        .split(/[,;\n\r]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
  return { token, chatIds };
}

async function postTelegram(url: string, payload: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function sendTelegramOrderNotification(
  photoUrl: string | null,
  caption: string,
  orderId: number
): Promise<void> {
  const { token, chatIds } = await getRecipients();
  if (!token || chatIds.length === 0) return;

  const keyboard = {
    inline_keyboard: [
      [
        { text: "✅ Confirm order", callback_data: createCallbackData(orderId, "confirm", token) },
        { text: "❌ Cancel order", callback_data: createCallbackData(orderId, "cancel", token) },
      ],
    ],
  };

  for (const chatId of chatIds) {
    let isPhoto = Boolean(photoUrl && photoUrl.trim().startsWith("http"));
    let res = isPhoto
      ? await postTelegram(`https://api.telegram.org/bot${token}/sendPhoto`, {
          chat_id: chatId,
          photo: photoUrl,
          caption,
          parse_mode: "HTML",
          reply_markup: keyboard,
        })
      : await postTelegram(`https://api.telegram.org/bot${token}/sendMessage`, {
          chat_id: chatId,
          text: caption,
          parse_mode: "HTML",
          reply_markup: keyboard,
        });

    if (!res.ok && isPhoto) {
      isPhoto = false;
      res = await postTelegram(`https://api.telegram.org/bot${token}/sendMessage`, {
        chat_id: chatId,
        text: caption,
        parse_mode: "HTML",
        reply_markup: keyboard,
      });
    }

    if (!res.ok) continue;
    try {
      const data = await res.json();
      const messageId = data?.result?.message_id;
      if (typeof messageId === "number") {
        await query(
          `INSERT INTO "TelegramOrderMessages" ("OrderId", "ChatId", "MessageId", "IsPhoto")
           VALUES ($1, $2, $3, $4)`,
          [orderId, chatId, messageId, isPhoto]
        );
      }
    } catch {
      // Ignore parse error
    }
  }
}

export async function enableTelegramOrderActions(webhookUrl: string): Promise<{ success: boolean; message: string }> {
  const { token } = await getRecipients();
  if (!token) return { success: false, message: "Save the Telegram bot token first." };
  const res = await postTelegram(`https://api.telegram.org/bot${token}/setWebhook`, {
    url: webhookUrl,
    allowed_updates: ["callback_query"],
  });
  if (res.ok) return { success: true, message: "Telegram order buttons are active." };
  return {
    success: false,
    message: "Telegram could not enable the webhook. Make sure this site has a public HTTPS URL.",
  };
}

export async function validateTelegramCallback(
  callbackData?: string | null
): Promise<{ valid: boolean; orderId: number; action: string }> {
  const parts = callbackData?.split(":");
  if (!parts || parts.length !== 4 || parts[0] !== "order") {
    return { valid: false, orderId: 0, action: "" };
  }
  const orderId = Number(parts[1]);
  if (isNaN(orderId) || orderId <= 0) return { valid: false, orderId: 0, action: "" };
  const action = parts[2].toLowerCase();
  if (!["confirm", "ship", "deliver", "cancel"].includes(action)) {
    return { valid: false, orderId: 0, action: "" };
  }
  const { token } = await getRecipients();
  const expected = createSignature(orderId, action, token);
  const aBuf = Buffer.from(parts[3]);
  const bBuf = Buffer.from(expected);
  const valid = aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
  return { valid, orderId, action };
}

export async function createTelegramShipKeyboard(orderId: number): Promise<unknown> {
  const { token } = await getRecipients();
  return {
    inline_keyboard: [
      [
        { text: "🚚 Mark as Shipped", callback_data: createCallbackData(orderId, "ship", token) },
        { text: "❌ Cancel order", callback_data: createCallbackData(orderId, "cancel", token) },
      ],
    ],
  };
}

export async function createTelegramDeliverKeyboard(orderId: number): Promise<unknown> {
  const { token } = await getRecipients();
  return {
    inline_keyboard: [
      [{ text: "📦 Mark as Delivered", callback_data: createCallbackData(orderId, "deliver", token) }],
    ],
  };
}

export async function completeTelegramCallback(callbackQueryId: string, message: string): Promise<void> {
  const { token } = await getRecipients();
  if (!token) return;
  await postTelegram(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    callback_query_id: callbackQueryId,
    text: message,
    show_alert: false,
  });
}

export async function updateTelegramOrderActionMessages(
  orderId: number,
  statusText: string,
  replyMarkup?: unknown
): Promise<void> {
  const { token } = await getRecipients();
  if (!token) return;
  const res = await query<{ ChatId: string; MessageId: number; IsPhoto: boolean }>(
    `SELECT "ChatId", "MessageId", "IsPhoto" FROM "TelegramOrderMessages" WHERE "OrderId" = $1`,
    [orderId]
  );

  const markup = replyMarkup ?? { inline_keyboard: [] };
  for (const m of res.rows) {
    const method = m.IsPhoto ? "editMessageCaption" : "editMessageText";
    const textField = m.IsPhoto ? "caption" : "text";
    await postTelegram(`https://api.telegram.org/bot${token}/${method}`, {
      chat_id: m.ChatId,
      message_id: m.MessageId,
      [textField]: statusText,
      parse_mode: "HTML",
      reply_markup: markup,
    });
  }
}

export async function sendTelegramTest(
  tokenOverride?: string | null,
  chatIdsOverride?: string | null
): Promise<{ success: boolean; message: string }> {
  const saved = await getRecipients();
  const token = tokenOverride?.trim() ? tokenOverride.trim() : saved.token;
  const ids = chatIdsOverride?.trim()
    ? Array.from(
        new Set(
          chatIdsOverride
            .split(/[,;\n\r]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        )
      )
    : saved.chatIds;

  if (!token) return { success: false, message: "Enter the bot token first." };
  if (ids.length === 0) return { success: false, message: "Enter at least one chat ID first." };

  const failures: string[] = [];
  for (const id of ids) {
    try {
      const res = await postTelegram(`https://api.telegram.org/bot${token}/sendMessage`, {
        chat_id: id,
        text: "✅ Test message from your store. Telegram order notifications are working.",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        failures.push(`${id}: ${body?.description || res.statusText}`);
      }
    } catch (e: unknown) {
      failures.push(`${id}: ${e instanceof Error ? e.message : "Failed"}`);
    }
  }

  return failures.length === 0
    ? { success: true, message: `Test message sent to ${ids.length} chat(s).` }
    : { success: false, message: `Failed - ${failures.join("; ")}` };
}
