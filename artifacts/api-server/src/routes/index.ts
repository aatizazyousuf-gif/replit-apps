import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import devicesRouter from "./devices.js";
import readingsRouter from "./readings.js";
import alertsRouter from "./alerts.js";
import refillOrdersRouter from "./refill_orders.js";
import messagesRouter from "./messages.js";
import supplierRouter from "./supplier.js";
import homeownerRouter from "./homeowner.js";
import usersRouter from "./users.js";
import emergencyContactsRouter from "./emergency_contacts.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(devicesRouter);
router.use(readingsRouter);
router.use(alertsRouter);
router.use(refillOrdersRouter);
router.use(messagesRouter);
router.use(supplierRouter);
router.use(homeownerRouter);
router.use(usersRouter);
router.use(emergencyContactsRouter);

export default router;
