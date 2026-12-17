import { Router } from "express";
import { eq, or } from "drizzle-orm";
import { db, refillOrdersTable, supplierCustomersTable } from "@workspace/db";
import { CreateRefillOrderBody, UpdateRefillOrderBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth.js";

const DELIVERY_FEES: Record<string, number> = {
  standard: 0,
  express: 150,
  emergency: 450,
};
// Placeholder rates in rupees. The volumeGallons field now holds KILOGRAMS
// (old name kept so the database does not need changing).
const PRICE_PER_KG = 250;
const INSPECTION_FEE = 50;

import { CYLINDER_SIZES, stockRows } from "../lib/stock.js";
import { notifyUser } from "../lib/notify.js";

const router = Router();
const ACTIVE = ["pending", "dispatched", "en_route"];

router.get("/refill-orders", requireAuth, async (req, res): Promise<void> => {
  const user = (req as any).user;
  const orders = user.role === "supplier"
    ? await db.select().from(refillOrdersTable).where(eq(refillOrdersTable.supplierId, user.id))
    : await db.select().from(refillOrdersTable).where(eq(refillOrdersTable.homeownerId, user.id));
  res.json(orders);
});

router.post("/refill-orders", requireAuth, async (req, res): Promise<void> => {
  const user = (req as any).user;
  const parsed = CreateRefillOrderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  if (user.role !== "homeowner") { res.status(403).json({ error: "Forbidden" }); return; }
  // The server picks the linked supplier; the app cannot choose one.
  const [link] = await db.select().from(supplierCustomersTable).where(eq(supplierCustomersTable.homeownerId, user.id));
  if (!link) { res.status(400).json({ error: "No supplier linked" }); return; }

  const mine = await db.select().from(refillOrdersTable).where(eq(refillOrdersTable.homeownerId, user.id));
  if (mine.some((o) => ACTIVE.includes(o.status))) { res.status(400).json({ error: "You already have an active order" }); return; }
  const kg = parsed.data.volumeGallons;
  if (!CYLINDER_SIZES.includes(kg)) { res.status(400).json({ error: "Choose a 12, 15 or 45 kg cylinder" }); return; }
  // The supplier needs a cylinder that is not already promised to another order.
  const inStock = (await stockRows(link.supplierId, kg)).reduce((n, r) => n + r.quantityAvailable, 0);
  const supplierOrders = await db.select().from(refillOrdersTable).where(eq(refillOrdersTable.supplierId, link.supplierId));
  const reserved = supplierOrders.filter((o) => ACTIVE.includes(o.status) && o.volumeGallons === kg).length;
  if (inStock - reserved < 1) { res.status(400).json({ error: `Your supplier has no ${kg} kg cylinder in stock` }); return; }

  const deliveryFee = DELIVERY_FEES[parsed.data.deliveryType] ?? 0;
  const basePrice = kg * PRICE_PER_KG;
  const totalPrice = basePrice + deliveryFee + INSPECTION_FEE;

  const [order] = await db.insert(refillOrdersTable).values({
    homeownerId: user.id,
    supplierId: link.supplierId,
    deliveryType: parsed.data.deliveryType,
    volumeGallons: parsed.data.volumeGallons,
    totalPrice,
    deliveryFee,
    notes: parsed.data.notes ?? null,
    status: "pending",
  }).returning();

  await notifyUser(link.supplierId, "New refill order", `Order #${order!.id}: ${kg} kg, ${parsed.data.deliveryType} delivery.`);
  res.status(201).json(order);
});

router.get("/refill-orders/:id", requireAuth, async (req, res): Promise<void> => {
  const user = (req as any).user;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [order] = await db.select().from(refillOrdersTable).where(eq(refillOrdersTable.id, id));
  if (!order || (order.homeownerId !== user.id && order.supplierId !== user.id)) { res.status(404).json({ error: "Not found" }); return; }
  res.json(order);
});

router.patch("/refill-orders/:id", requireAuth, async (req, res): Promise<void> => {
  const user = (req as any).user;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const parsed = UpdateRefillOrderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [existing] = await db.select().from(refillOrdersTable).where(eq(refillOrdersTable.id, id));
  if (!existing || (existing.homeownerId !== user.id && existing.supplierId !== user.id)) { res.status(404).json({ error: "Not found" }); return; }

  // Homeowners may only cancel a pending order. Suppliers move an order
  // forward through dispatches; here they may only cancel a pending one.
  const keys = Object.entries(parsed.data).filter(([, v]) => v !== undefined).map(([k]) => k);
  const isCancel = parsed.data.status === "cancelled" && existing.status === "pending" && keys.length === 1;
  const isSupplierNote = existing.supplierId === user.id && keys.every((k) => k === "estimatedArrival" || k === "driverName");
  if (!isCancel && !isSupplierNote) { res.status(403).json({ error: "This change is not allowed" }); return; }

  const updates: Record<string, unknown> = {};
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.supplierId !== undefined) updates.supplierId = parsed.data.supplierId;
  if (parsed.data.estimatedArrival !== undefined) updates.estimatedArrival = parsed.data.estimatedArrival;
  if (parsed.data.driverName !== undefined) updates.driverName = parsed.data.driverName;

  const [order] = await db.update(refillOrdersTable).set(updates).where(eq(refillOrdersTable.id, id)).returning();
  if (!order) { res.status(404).json({ error: "Not found" }); return; }
  if (isCancel && order.supplierId != null) {
    const other = user.id === order.homeownerId ? order.supplierId : order.homeownerId;
    await notifyUser(other, "Order cancelled", `Order #${order.id} was cancelled.`);
  }
  res.json(order);
});

export default router;
