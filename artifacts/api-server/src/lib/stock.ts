import { db, inventoryTable, refillOrdersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export const CYLINDER_SIZES = [12, 15, 45];

// Stock rows of one size for a supplier (cylinder type such as "12 kg").
export async function stockRows(supplierId: number, kg: number) {
  const rows = await db.select().from(inventoryTable).where(eq(inventoryTable.supplierId, supplierId));
  return rows.filter((r) => r.cylinderType.replace(/\s/g, "").toLowerCase() === `${kg}kg`);
}

// Cylinders of each size that are in stock and not promised to an active order.
export async function availableStock(supplierId: number): Promise<Record<number, number>> {
  const orders = await db.select().from(refillOrdersTable).where(eq(refillOrdersTable.supplierId, supplierId));
  const result: Record<number, number> = {};
  for (const kg of CYLINDER_SIZES) {
    const inStock = (await stockRows(supplierId, kg)).reduce((n, r) => n + r.quantityAvailable, 0);
    const reserved = orders.filter((o) => ["pending", "dispatched", "en_route"].includes(o.status) && o.volumeGallons === kg).length;
    result[kg] = Math.max(0, inStock - reserved);
  }
  return result;
}
