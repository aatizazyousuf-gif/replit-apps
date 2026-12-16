# Smart Gas Monitor: Final Year Project Documentation

**Student name:** _[fill in]_
**Registration number:** _[fill in]_
**Supervisor:** _[fill in]_
**Department and university:** _[fill in]_
**Session:** _[fill in]_

---

## 1. Abstract

Smart Gas Monitor is an IoT system for monitoring LPG in the home. An ESP32 board reads an MQ-2 gas sensor and, optionally, an MPXV7002DP differential pressure sensor, and sends the readings over Wi-Fi to a cloud backend. Homeowners view the status in a web or Android app and receive alerts for suspected leaks and low gas. Suppliers use the same app to manage customers, refill orders, deliveries and cylinder stock.

## 2. Problem Statement

A gas leak can go unnoticed until it becomes dangerous, and households often discover that a cylinder is empty only when the flame goes out. Ordering a refill is usually manual. This project addresses these problems with remote monitoring, automatic alerts and online refill ordering.

## 3. Objectives

1. Detect the presence of leaked gas using a sensor.
2. Show the amount of gas left in the cylinder.
3. Alert the homeowner and emergency contacts about leaks and low gas.
4. Let homeowners order refills from a linked supplier.
5. Give suppliers tools to manage customers, dispatches and inventory.

## 4. Scope

**Included:** web app, Android app (APK), REST API, cloud database, ESP32 firmware, email and push alerts.

**Not included:** automatic gas valve shut-off, online payment, iOS app and certified safety-grade detection. This is a prototype and does not replace a certified gas detector.

## 5. Users

| Role | Main tasks |
|---|---|
| Homeowner | Set up a device, view gas status, receive alerts, order refills, chat with the supplier |
| Supplier | Link customers, manage dispatches and inventory, view revenue, chat with customers |

## 6. Functional Requirements

| ID | Requirement |
|---|---|
| FR1 | A user can register as a homeowner or supplier, log in and log out. |
| FR2 | A homeowner can register a device and obtain its ID and API key. |
| FR3 | The device can submit sensor readings using its API key. |
| FR4 | A homeowner can enter cylinder capacity, gas weight and alert threshold. |
| FR5 | The system raises an alert on gas detection or low gas level. |
| FR6 | Alerts are sent by push notification and email. |
| FR7 | A homeowner can manage emergency contacts. |
| FR8 | A supplier can link a homeowner by email and unlink them. |
| FR9 | A homeowner can place a refill order with the linked supplier. |
| FR10 | A supplier can create and update dispatches. |
| FR11 | A supplier can manage cylinder inventory and view revenue. |
| FR12 | Homeowners and suppliers can exchange messages. |

## 7. Non-Functional Requirements

These are design goals. They have not been formally measured.

- **Availability:** hosted on cloud services so it can be used from anywhere with internet.
- **Usability:** mobile-first screens with role-based navigation.
- **Timeliness:** the device sends readings every 3 seconds and the dashboard refreshes every 5 seconds.
- **Maintainability:** TypeScript monorepo with shared database and API definitions.
- **Security:** see the limitations in section 17.

## 8. System Architecture

```mermaid
flowchart LR
  S[MQ-2 and pressure sensors] --> E[ESP32]
  E -- HTTPS with device key --> B[Express API on Vercel]
  W[Web app] -- /api --> B
  A[Android app with Capacitor] -- loads --> W
  B --> D[(Neon PostgreSQL)]
  B --> M[Brevo email]
  B --> F[Firebase Cloud Messaging]
  F --> A
```

The website and the API are two separate Vercel projects. The website forwards `/api` requests to the API. The Android app loads the live website, so it needs an internet connection.

## 9. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Radix UI, TanStack Query, Wouter, Recharts |
| Android | Capacitor |
| Backend | Node.js, Express 5, Pino logging |
| Database | PostgreSQL (Neon), Drizzle ORM |
| API definition | OpenAPI, with generated client and Zod validation |
| Alerts | Brevo (email), Firebase Cloud Messaging (push) |
| Hardware | ESP32, MQ-2, MPXV7002DP, optional load cell with HX711 |
| Hosting and build | Vercel, GitHub Actions |

## 10. Repository Structure

```
artifacts/api-server    Backend API
artifacts/gas-monitor   Web and Android app
lib/db                  Database schema
lib/api-spec            OpenAPI specification
lib/api-zod             Request validation
lib/api-client-react    API client used by the app
firmware/               ESP32 code
.github/workflows       APK build
```

## 11. Hardware Design

### 11.1 Components and connections

| Component | Connection | Purpose |
|---|---|---|
| ESP32 | Wi-Fi | Controller |
| MQ-2 | Analog output to GPIO34 | Detects gas in the air |
| MPXV7002DP | Analog output to GPIO35 through a voltage divider | Pressure difference across an orifice plate |
| Load cell and HX711 (future) | DT to GPIO16, SCK to GPIO17 | Cylinder weight |

**Wiring caution:** a 5 V MQ-2 module can output more than 3.3 V, so use a voltage divider on GPIO34 and re-adjust the threshold afterwards. Never connect the pressure sensor directly to the cylinder or regulator output.

### 11.2 Firmware logic

```mermaid
flowchart TD
  A[Start] --> B[Zero the pressure sensor]
  B --> C[Connect to Wi-Fi]
  C --> D[Read MQ-2 and pressure]
  D --> E{Raw MQ-2 value at least 3300?}
  E -- Yes --> F[gasDetected = true]
  E -- No --> G[gasDetected = false]
  F --> H[Send reading to API]
  G --> H
  H --> I[Wait 3 seconds]
  I --> D
```

The leak percentage is calculated as `(raw - 400) / (4095 - 400) x 100`, limited to 0 to 100. It is a relative value, **not** a calibrated gas concentration in ppm. The baseline (400) and threshold (3300) must be tuned for the actual sensor.

The pressure sensor measures a small pressure difference of about +-2 kPa. It does **not** measure how full the cylinder is.

## 12. Database Design

```mermaid
erDiagram
  users ||--o{ devices : owns
  devices ||--o{ sensor_readings : records
  devices ||--o{ alerts : raises
  users ||--o{ alerts : receives
  users ||--o{ emergency_contacts : adds
  users ||--o{ supplier_customers : links
  users ||--o{ refill_orders : places
  refill_orders ||--o{ dispatches : has
  users ||--o{ inventory : stocks
  users ||--o{ messages : sends
```

The diagram shows logical relationships. The schema does not declare foreign key constraints.

| Table | Important fields |
|---|---|
| users | name, email, password_hash, role, push_token |
| devices | user_id, device_serial, api_key, status, tank_capacity_kg, gas_weight_kg, low_level_threshold_percent |
| sensor_readings | device_id, leak_level_percent, gas_level_percent, pressure_pa, gas_detected |
| alerts | device_id, user_id, type, severity, message, resolved_at |
| emergency_contacts | homeowner_id, name, email |
| supplier_customers | supplier_id, homeowner_id |
| refill_orders | homeowner_id, supplier_id, status, delivery_type, volume_gallons, total_price |
| dispatches | supplier_id, order_id, driver_name, truck_number, status |
| inventory | supplier_id, cylinder_type, quantity_available, price_per_unit |
| messages | sender_id, receiver_id, content |

## 13. API Reference

All paths start with `/api`. "User" means a logged-in user.

| Method and path | Access | Purpose |
|---|---|---|
| GET `/healthz` | Public | Health check |
| POST `/auth/register`, `/auth/login`, `/auth/logout` | Public | Accounts |
| GET `/auth/me` | User | Current user |
| GET, POST `/devices` | User | List or add devices |
| GET, PATCH, DELETE `/devices/:id` | User | Manage a device |
| PUT `/devices/:id/tank` | User | Set gas weight and threshold |
| POST `/devices/:deviceId/readings` | Device key | Submit a reading |
| GET `/devices/:deviceId/readings`, `.../latest` | Owner | Read data |
| GET `/alerts`, PATCH `/alerts/:id/resolve` | User | Alerts |
| POST `/users/push-token` | User | Register phone for push |
| GET, POST `/homeowner/emergency-contacts`, DELETE `.../:id` | Homeowner | Contacts |
| GET `/homeowner/summary`, `/homeowner/supplier`, `/homeowner/analytics/usage` | Homeowner | Dashboard and analytics |
| GET, POST `/refill-orders`, GET, PATCH `/refill-orders/:id` | User | Orders |
| GET, POST `/supplier/customers`, DELETE `.../:id` | Supplier | Customers |
| GET, POST `/supplier/inventory`, PATCH `.../:id` | Supplier | Stock |
| GET, POST `/supplier/dispatches`, PATCH `.../:id` | Supplier | Deliveries |
| GET `/supplier/summary`, `/supplier/analytics/revenue` | Supplier | Reports |
| GET, POST `/messages`, GET `/messages/conversations` | User | Chat |

## 14. Main Workflows

### 14.1 Leak alert

```mermaid
sequenceDiagram
  ESP32->>API: Reading with gasDetected = true
  API->>Database: Save reading
  API->>Database: Check for an open alert from the last 10 minutes
  API->>Database: Create alert
  API->>Firebase: Push to homeowner and linked supplier
  API->>Brevo: Email homeowner and emergency contacts
```

### 14.2 Low gas

The level is `gas weight / capacity x 100`. When it falls below the threshold (default 20%), one alert is raised. It is closed automatically when the level rises to the threshold or above.

### 14.3 Refill order

`pending` -> `dispatched` -> `en_route` -> `delivered`

Price = gallons x 2.80 + delivery fee (standard 0, express 15, emergency 45) + 5 inspection fee.

## 15. User Guide

_Add a screenshot under each step._

**Homeowner**
1. Register and choose **Homeowner**.
2. Open **Setup** and register the device. Copy the Device ID and API key.
3. Open **Gas Weight** and enter capacity, current gas weight and alert level.
4. Add emergency contacts in **Settings**.
5. View the dashboard and allow notifications on Android.
6. Once a supplier has linked you, order a refill or start a chat.

**Supplier**
1. Register and choose **Supplier**.
2. In **Customers**, add a homeowner by email.
3. Add stock in **Inventory**.
4. Create a dispatch for an order and update its status.
5. View revenue in **Analytics** and reply in **Chat**.

**Device:** in the Arduino code, fill in Wi-Fi name and password, `SERVER_URL` (the backend address), `DEVICE_ID` and `DEVICE_API_KEY`, then upload. Do not commit real values to GitHub.

The Wi-Fi and calibration screens in the app's setup wizard are a guided demonstration. They do not configure or calibrate the ESP32; that is done in the firmware.

## 16. Installation and Deployment

| Part | Settings |
|---|---|
| Database | Create a Neon database and apply the Drizzle schema from `lib/db` |
| Backend (Vercel) | Root `artifacts/api-server`; variables `DATABASE_URL`, `BREVO_API_KEY`, `EMAIL_FROM`, `FIREBASE_SERVICE_ACCOUNT_JSON` |
| Website (Vercel) | Root `artifacts/gas-monitor`; output `dist/public`; variables `PORT=3000`, `BASE_PATH=/` |
| Android | GitHub -> Actions -> Build Android APK -> Run workflow |

## 17. Limitations

- Login tokens are not signed and can be forged.
- Passwords use a fast hash with one fixed salt.
- A supplier can link a homeowner without the homeowner's approval.
- A homeowner can change the status of their own order.
- No local buzzer: leak alerts depend on power, Wi-Fi and the server.
- No notification when a device goes offline.
- The MQ-2 is not calibrated and can react to other gases or smoke.
- "Days left" assumes 1.2% use per day.
- Usage analytics needs tank level data from a load cell, and it reads only the latest 168 readings (about 8 minutes at one reading every 3 seconds).
- Readings are stored every 3 seconds with no clean-up, so the database grows quickly.
- Orders use gallons and dollars, while the cylinder is measured in kilograms.
- No automated tests.

## 18. Testing

Record the actual result of each test. Leave a test as "Not tested" if you have not run it.

| ID | Test | Expected result | Actual result | Status |
|---|---|---|---|---|
| T1 | Register and log in | Dashboard opens | | |
| T2 | Log in with a wrong password | Error shown | | |
| T3 | Register a device | ID and key shown | | |
| T4 | Device sends a reading | API returns 201 | | |
| T5 | Gas detected (supervised test) | One alert created | | |
| T6 | Set gas weight below threshold | Low-gas alert | | |
| T7 | Email alert | Email received | | |
| T8 | Push alert on Android | Notification received | | |
| T9 | Device switched off for over 2 minutes | Dashboard shows offline | | |
| T10 | Supplier links a customer | Customer listed | | |
| T11 | Order and dispatch | Status updates | | |
| T12 | Chat | Message appears for the other user | | |

## 19. Future Work

1. Signed login tokens and stronger password hashing.
2. Local buzzer and automatic valve shut-off.
3. Load cell for automatic weight measurement.
4. Homeowner approval for supplier links.
5. Offline device alerts.
6. Usage-based prediction of the empty date.
7. Kilogram and rupee pricing, with online payment.
8. Automated tests and iOS support.

## 20. Conclusion

The project connects gas sensing hardware to a cloud backend and a mobile-friendly app serving both homeowners and suppliers. It demonstrates monitoring, alerting and refill management in one system. The limitations above show what is needed before it could be used as a real safety product.

## 21. References

_Add the references you actually used, in your university's style. Suggested sources: the MQ-2 and MPXV7002DP datasheets, and the official documentation for ESP32, React, Express, Drizzle, Neon, Capacitor, Firebase Cloud Messaging and Brevo._
