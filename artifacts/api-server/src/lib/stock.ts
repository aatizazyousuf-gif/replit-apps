import { db, inventoryTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export const CYLINDER_SIZES = [12, 15, 45];

// Stock rows of one size for a supplier (cylinder type such as "12 kg").
export async function stockRows(supplierId: number, kg: number) {
  const rows = await db.select().from(inventoryTable).where(eq(inventoryTable.supplierId, supplierId));
  return rows.filter((r) => r.cylinderType.replace(/\s/g, "").toLowerCase() === `${kg}kg`);
}
