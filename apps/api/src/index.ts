import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";
import axios from "axios";

dotenv.config();
const app = express();
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const cookieName = process.env.COOKIE_NAME || "shoescity_token";
const jwtSecret = process.env.JWT_SECRET || "dev_secret";

app.use(helmet());
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }));

function sign(user: any) {
  return jwt.sign(user, jwtSecret, { expiresIn: "7d" });
}

function auth(req: any, res: any, next: any) {
  const token = req.cookies?.[cookieName];
  if (!token) return res.status(401).json({ message: "Authentication required" });
  try {
    req.user = jwt.verify(token, jwtSecret);
    next();
  } catch {
    res.status(401).json({ message: "Invalid session" });
  }
}

function admin(req: any, res: any, next: any) {
  if (req.user?.role !== "admin") return res.status(403).json({ message: "Admin only" });
  next();
}

function estimateFee(payload: any) {
  const t = `${payload.county || ""} ${payload.city || ""} ${payload.areaName || ""}`.toLowerCase();
  if (t.includes("westlands") || t.includes("kilimani") || t.includes("nairobi")) return 100;
  if (t.includes("kiambu") || t.includes("ruiru") || t.includes("kitengela") || t.includes("thika")) return 150;
  if (t.includes("mombasa") || t.includes("kisumu") || t.includes("nakuru") || t.includes("eldoret")) return 200;
  if (t.includes("garissa") || t.includes("mandera") || t.includes("marsabit") || t.includes("lamu")) return 350;
  return 250;
}

function mpesaBase() {
  return process.env.MPESA_ENV === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
}

async function accessToken() {
  const auth = Buffer.from(`${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`).toString("base64");
  const r = await axios.get(`${mpesaBase()}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${auth}` } });
  return r.data.access_token;
}

function timestamp() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0"), String(d.getHours()).padStart(2, "0"), String(d.getMinutes()).padStart(2, "0"), String(d.getSeconds()).padStart(2, "0")].join("");
}

app.get("/health", (_req, res) => res.json({ ok: true }));

app.post("/api/auth/register", async (req, res) => {
  const { fullName, email, password } = req.body;
  const exists = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
  if (exists.rowCount) return res.status(409).json({ message: "Email already in use" });
  const hash = await bcrypt.hash(password, 10);
  const result = await pool.query("INSERT INTO users(full_name,email,password_hash) VALUES ($1,$2,$3) RETURNING id", [fullName, email, hash]);
  const user = { id: result.rows[0].id, fullName, email, role: "customer" };
  res.cookie(cookieName, sign(user), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  res.json({ user });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const result = await pool.query("SELECT id, full_name, email, password_hash, role FROM users WHERE email=$1", [email]);
  if (!result.rowCount) return res.status(401).json({ message: "Invalid credentials" });
  const row = result.rows[0];
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });
  const user = { id: row.id, fullName: row.full_name, email: row.email, role: row.role };
  res.cookie(cookieName, sign(user), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  res.json({ user });
});

app.get("/api/categories", async (_req, res) => {
  const result = await pool.query("SELECT id,name,slug FROM categories ORDER BY name");
  res.json(result.rows);
});

app.get("/api/products", async (req, res) => {
  let sql = `SELECT p.id,p.name,p.slug,p.description,p.price,p.sale_price,c.name AS category_name,c.slug AS category_slug, COALESCE((SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY sort_order LIMIT 1), '/images/product-placeholder.svg') AS image_url FROM products p JOIN categories c ON c.id = p.category_id WHERE p.is_active = true`;
  const params: any[] = [];
  if (req.query.category) { params.push(req.query.category); sql += ` AND c.slug = $${params.length}`; }
  if (req.query.search) { params.push(`%${req.query.search}%`); sql += ` AND (p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`; }
  sql += ` ORDER BY p.featured DESC, p.created_at DESC`;
  const result = await pool.query(sql, params);
  res.json(result.rows);
});

app.get("/api/products/:slug", async (req, res) => {
  const product = await pool.query("SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p JOIN categories c ON c.id=p.category_id WHERE p.slug=$1", [req.params.slug]);
  if (!product.rowCount) return res.status(404).json({ message: "Not found" });
  const images = await pool.query("SELECT image_url, alt_text, sort_order FROM product_images WHERE product_id=$1 ORDER BY sort_order", [product.rows[0].id]);
  const variants = await pool.query("SELECT id,color,size,sku,stock_quantity FROM product_variants WHERE product_id=$1 ORDER BY size", [product.rows[0].id]);
  res.json({ ...product.rows[0], images: images.rows, variants: variants.rows });
});

app.post("/api/delivery/estimate", auth, async (req: any, res) => {
  const fee = estimateFee(req.body);
  const result = await pool.query(`INSERT INTO delivery_quotes(user_id,latitude,longitude,county,city,area_name,formatted_address,estimated_fee) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [req.user.id, req.body.latitude, req.body.longitude, req.body.county || null, req.body.city || null, req.body.areaName || null, req.body.formattedAddress || null, fee]);
  res.json({ quoteId: result.rows[0].id, deliveryFee: fee });
});

app.post("/api/orders", auth, async (req: any, res) => {
  const quote = await pool.query("SELECT * FROM delivery_quotes WHERE id=$1 AND user_id=$2", [req.body.quoteId, req.user.id]);
  if (!quote.rowCount) return res.status(404).json({ message: "Quote not found" });
  let subtotal = 0;
  for (const item of req.body.items) {
    const row = await pool.query("SELECT pv.stock_quantity, p.price, p.sale_price FROM product_variants pv JOIN products p ON p.id=pv.product_id WHERE pv.id=$1 AND p.id=$2", [item.variantId, item.productId]);
    if (!row.rowCount) return res.status(400).json({ message: "Invalid item" });
    if (row.rows[0].stock_quantity < item.quantity) return res.status(400).json({ message: "Insufficient stock" });
    subtotal += Number(row.rows[0].sale_price || row.rows[0].price) * item.quantity;
  }
  const q = quote.rows[0];
  const total = subtotal + Number(q.estimated_fee);
  const order = await pool.query(`INSERT INTO orders(user_id,delivery_quote_id,phone_number,subtotal,delivery_fee,total_amount,formatted_address,county,city,latitude,longitude,customer_note) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`, [req.user.id, req.body.quoteId, req.body.phoneNumber, subtotal, q.estimated_fee, total, q.formatted_address, q.county, q.city, q.latitude, q.longitude, req.body.customerNote || null]);
  for (const item of req.body.items) {
    const priceRow = await pool.query("SELECT price, sale_price FROM products WHERE id=$1", [item.productId]);
    const unitPrice = Number(priceRow.rows[0].sale_price || priceRow.rows[0].price);
    await pool.query("INSERT INTO order_items(order_id,product_id,variant_id,quantity,unit_price,line_total) VALUES ($1,$2,$3,$4,$5,$6)", [order.rows[0].id, item.productId, item.variantId, item.quantity, unitPrice, unitPrice * item.quantity]);
  }
  res.json({ orderId: order.rows[0].id, total });
});

app.post("/api/payments/mpesa/stk", auth, async (req: any, res) => {
  const order = await pool.query("SELECT total_amount FROM orders WHERE id=$1 AND user_id=$2", [req.body.orderId, req.user.id]);
  if (!order.rowCount) return res.status(404).json({ message: "Order not found" });
  try {
    const token = await accessToken();
    const ts = timestamp();
    const password = Buffer.from(`${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${ts}`).toString("base64");
    const response = await axios.post(`${mpesaBase()}/mpesa/stkpush/v1/processrequest`, {
      BusinessShortCode: process.env.MPESA_SHORTCODE,
      Password: password,
      Timestamp: ts,
      TransactionType: "CustomerPayBillOnline",
      Amount: Math.round(Number(order.rows[0].total_amount)),
      PartyA: req.body.phoneNumber,
      PartyB: process.env.MPESA_SHORTCODE,
      PhoneNumber: req.body.phoneNumber,
      CallBackURL: process.env.MPESA_CALLBACK_URL,
      AccountReference: req.body.orderId.slice(0, 10),
      TransactionDesc: "Shoes City order payment"
    }, { headers: { Authorization: `Bearer ${token}` } });
    await pool.query("INSERT INTO payments(order_id,phone_number,amount,merchant_request_id,checkout_request_id,status) VALUES ($1,$2,$3,$4,$5,'pending')", [req.body.orderId, req.body.phoneNumber, order.rows[0].total_amount, response.data.MerchantRequestID || null, response.data.CheckoutRequestID || null]);
    res.json({ ok: true, customerMessage: response.data.CustomerMessage || 'STK push sent' });
  } catch {
    res.status(500).json({ message: "STK push failed" });
  }
});

app.post("/api/payments/mpesa/callback", async (req, res) => {
  const callback = req.body?.Body?.stkCallback;
  const checkoutRequestId = callback?.CheckoutRequestID;
  const resultCode = String(callback?.ResultCode ?? "");
  const resultDesc = callback?.ResultDesc ?? "";
  const items = callback?.CallbackMetadata?.Item ?? [];
  const receipt = items.find((x: any) => x.Name === 'MpesaReceiptNumber')?.Value || null;
  const status = resultCode === '0' ? 'paid' : 'failed';
  const updated = await pool.query("UPDATE payments SET status=$1, result_code=$2, result_desc=$3, mpesa_receipt_number=$4, raw_callback=$5 WHERE checkout_request_id=$6 RETURNING order_id", [status, resultCode, resultDesc, receipt, JSON.stringify(req.body), checkoutRequestId]);
  if (updated.rowCount) {
    const orderId = updated.rows[0].order_id;
    await pool.query("UPDATE orders SET payment_status=$1, order_status=$2 WHERE id=$3", [status, status === 'paid' ? 'paid' : 'pending_payment', orderId]);
    if (status === 'paid') {
      await pool.query(`UPDATE product_variants pv SET stock_quantity = pv.stock_quantity - oi.quantity FROM order_items oi WHERE oi.variant_id = pv.id AND oi.order_id = $1`, [orderId]);
    }
  }
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

app.get("/api/admin/dashboard", auth, admin, async (_req, res) => {
  const orders = await pool.query("SELECT COUNT(*)::int AS count FROM orders");
  const products = await pool.query("SELECT COUNT(*)::int AS count FROM products");
  const paid = await pool.query("SELECT COUNT(*)::int AS count FROM payments WHERE status='paid'");
  res.json({ totalOrders: orders.rows[0].count, totalProducts: products.rows[0].count, paidPayments: paid.rows[0].count });
});

app.get("/api/admin/orders", auth, admin, async (_req, res) => {
  const result = await pool.query(`SELECT o.id, o.phone_number, o.total_amount, o.payment_status, o.order_status, o.formatted_address, o.created_at, u.full_name, u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC`);
  res.json(result.rows);
});

app.listen(Number(process.env.PORT || 4000), () => {
  console.log('Shoes City API running');
});
