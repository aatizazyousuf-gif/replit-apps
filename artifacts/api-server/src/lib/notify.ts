import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { sendPushToUser } from "./push.js";
import { sendEmail } from "./email.js";

// Push and email for order updates. Never fails the request that triggered it.
export async function notifyUser(userId: number, title: string, message: string): Promise<void> {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user) return;
    await Promise.all([
      sendPushToUser(userId, title, message, { type: "order" }),
      sendEmail(user.email, title, message),
    ]);
  } catch (err) {
    console.error("Order notification failed:", err);
  }
}
