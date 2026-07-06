/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import cors from "cors";

dotenv.config();

const app = express();
const PORT = 3000;

// Enable Cross-Origin Resource Sharing (CORS) so external frontends (e.g., Netlify) can interact with this back-end
app.use(cors());

// Increase request size limits to accept large uploaded images (base64)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Serve src/assets as static assets so generated images can be loaded directly from DB
app.use("/src/assets", express.static(path.join(process.cwd(), "src/assets")));

// Path to JSON data store
const DATA_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

// Define basic database interface
interface DBStore {
  products: any[];
  coupons: any[];
  orders: any[];
  users?: any[];
  categories?: any[];
}

// Preset categories
const PRESET_CATEGORIES: any[] = [
  { id: "cat-1", name: "ادوات الذكاء الاصطناعي" },
  { id: "cat-2", name: "المونتاج" },
  { id: "cat-3", name: "التصميم" },
  { id: "cat-4", name: "الترفيه الرقمي" }
];

// Preset products - empty by default so user can add custom products without interference
const PRESET_PRODUCTS: any[] = [];

// Preset coupons
const PRESET_COUPONS = [
  { id: "coup-1", code: "ALORAIBI", discount: 20 },
  { id: "coup-2", code: "WELCOME", discount: 10 },
  { id: "coup-3", code: "PROMO30", discount: 30 }
];

// Ensure that database arrays exist without forcing legacy preset products back in
function ensureRequiredItems(db: DBStore): DBStore {
  if (!db) db = { products: [], coupons: [], orders: [], users: [], categories: [] };
  if (!db.products) db.products = [];
  if (!db.categories) db.categories = [];
  if (!db.coupons) db.coupons = PRESET_COUPONS;
  if (!db.orders) db.orders = [];
  if (!db.users) db.users = [];

  // Strip out any of the old default/preset product IDs so they vanish permanently as commanded by user
  const LEGACY_PRESET_IDS = [
    "prod-chatgpt-plus",
    "prod-adobe-creative-cloud",
    "prod-canva-pro",
    "prod-capcut",
    "prod-photoroom",
    "prod-iptv",
    "prod-youtube",
    "prod-gemini"
  ];
  db.products = db.products.filter(p => !LEGACY_PRESET_IDS.includes(p.id));

  const hasAICategory = db.categories.some(c => c.name === "ادوات الذكاء الاصطناعي" || c.id === "cat-1");
  if (!hasAICategory) {
    db.categories.push(PRESET_CATEGORIES[0]);
  }

  const hasMontageCategory = db.categories.some(c => c.name === "المونتاج" || c.id === "cat-2");
  if (!hasMontageCategory) {
    db.categories.push(PRESET_CATEGORIES[1]);
  }

  const hasDesignCategory = db.categories.some(c => c.name === "التصميم" || c.id === "cat-3");
  if (!hasDesignCategory) {
    db.categories.push(PRESET_CATEGORIES[2]);
  }

  const hasEntertainmentCategory = db.categories.some(c => c.name === "الترفيه الرقمي" || c.id === "cat-4");
  if (!hasEntertainmentCategory) {
    db.categories.push(PRESET_CATEGORIES[3]);
  }

  // Double-verify category exists with the exact name so filter works
  const hasExactCategory = db.categories.some(c => c.name === "ادوات الذكاء الاصطناعي");
  if (!hasExactCategory) {
    db.categories.push({ id: "cat-1", name: "ادوات الذكاء الاصطناعي" });
  }

  const hasExactMontageCategory = db.categories.some(c => c.name === "المونتاج");
  if (!hasExactMontageCategory) {
    db.categories.push({ id: "cat-2", name: "المونتاج" });
  }

  const hasExactDesignCategory = db.categories.some(c => c.name === "التصميم");
  if (!hasExactDesignCategory) {
    db.categories.push({ id: "cat-3", name: "التصميم" });
  }

  const hasExactEntertainmentCategory = db.categories.some(c => c.name === "الترفيه الرقمي");
  if (!hasExactEntertainmentCategory) {
    db.categories.push({ id: "cat-4", name: "الترفيه الرقمي" });
  }

  return db;
}

// Firebase Cloud Storage resilience helper (sync store.json dynamically with Firestore)
let cachedBackupDB: any = null;
let lastFetchTime: number = 0;
const CACHE_TTL_MS = 2000; // 2 seconds Cache TTL to minimize API overhead while ensuring dynamic real-time sync

async function syncToCloudFirestore(data: DBStore) {
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return;
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const { projectId, apiKey } = config;
    if (!projectId || !apiKey) return;

    // Direct background update using Firestore REST API
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/store/main?updateMask.fieldPaths=data&key=${apiKey}`;
    const payload = {
      name: `projects/${projectId}/databases/(default)/documents/store/main`,
      fields: {
        data: {
          stringValue: JSON.stringify(data)
        }
      }
    };

    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      console.log("[Firebase Cloud Sync] Successfully backed up database store.json to Cloud Firestore!");
    } else {
      const errText = await res.text();
      console.warn("[Firebase Cloud Sync] Failed to back up database store.json:", errText);
    }
  } catch (err) {
    console.warn("[Firebase Cloud Sync] Firestore connection / writing error:", err);
  }
}

async function loadFromCloudFirestore(forceRefresh: boolean = false): Promise<any | null> {
  const now = Date.now();
  if (!forceRefresh && cachedBackupDB && (now - lastFetchTime < CACHE_TTL_MS)) {
    return cachedBackupDB;
  }
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return null;
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const { projectId, apiKey } = config;
    if (!projectId || !apiKey) return null;

    console.log(`[Firebase Cloud Sync] Loading persistent database backup from Cloud Firestore (Force: ${forceRefresh})...`);
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/store/main?key=${apiKey}`;
    const res = await fetch(url);
    if (res.ok) {
      const doc = await res.json();
      const rawData = doc?.fields?.data?.stringValue;
      if (rawData) {
        const parsed = JSON.parse(rawData);
        console.log("[Firebase Cloud Sync] Successfully loaded persistent database backup from Cloud Firestore!");
        cachedBackupDB = parsed;
        lastFetchTime = Date.now();
        return parsed;
      }
    }
  } catch (err) {
    console.warn("[Firebase Cloud Sync] Error fetching cloud backup:", err);
  }
  return null;
}

// Helper to load db
function loadDB(): DBStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const initialDB = ensureRequiredItems({
        products: [],
        coupons: PRESET_COUPONS,
        orders: [],
        users: [],
        categories: PRESET_CATEGORIES
      });
      fs.writeFileSync(STORE_FILE, JSON.stringify(initialDB, null, 2), "utf8");
      return initialDB;
    }
    const content = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(content);
    // Ensure all fields exist and merge/repair any missing presets
    return ensureRequiredItems({
      products: Array.isArray(parsed.products) ? parsed.products : [],
      coupons: parsed.coupons || PRESET_COUPONS,
      orders: parsed.orders || [],
      users: parsed.users || [],
      categories: parsed.categories || PRESET_CATEGORIES
    });
  } catch (error) {
    console.error("Failed to load DB store. Returning presets.", error);
    return ensureRequiredItems({
      products: [],
      coupons: PRESET_COUPONS,
      orders: [],
      users: [],
      categories: PRESET_CATEGORIES
    });
  }
}

// Helper to save db
async function saveDB(data: DBStore) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
    // Update local cache and timestamp immediately to keep read operations hot
    cachedBackupDB = data;
    lastFetchTime = Date.now();
    // Sync to Cloud Firestore (awaits to ensure remote consistency)
    await syncToCloudFirestore(data);
  } catch (error) {
    console.error("Failed to save DB store.", error);
  }
}

// Admin authorization middleware simple verification
const ADMIN_PASSWORD = "37944904";
function verifyAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const adminSecret = req.headers["x-admin-secret"] || req.query.adminSecret;
  if (adminSecret === ADMIN_PASSWORD) {
    next();
  } else {
    res.status(401).json({ error: "غير مصرح لك بالدخول، يرجى تزويد رمز المرور الصحيح" });
  }
}

// ----------------------
// API ROUTES
// ----------------------

// Middleware to live-sync our local STORE_FILE with Firestore before handling API routes
app.use("/api", async (req, res, next) => {
  try {
    // Avoid caching for modifications to guarantee immediate update consistency across instances
    const isMutation = ["POST", "PUT", "DELETE", "PATCH"].includes(req.method);
    const cloudData = await loadFromCloudFirestore(isMutation);
    if (cloudData) {
      const securedDB = ensureRequiredItems(cloudData);
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_FILE, JSON.stringify(securedDB, null, 2), "utf8");
    }
  } catch (err) {
    console.warn("[Firebase Cloud Sync Middleware] Warning sync prefetch failed:", err);
  }
  next();
});

// 0. Custom Email/Password Auth System
app.post("/api/auth/register", async (req, res) => {
  const db = loadDB();
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: "الرجاء إدخال جميع الحقول المطلوبة (الاسم، البريد الإلكتروني، وكلمة المرور)" });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  
  if (!normalizedEmail.includes("@") || !normalizedEmail.includes(".")) {
    return res.status(400).json({ error: "الرجاء إدخال بريد إلكتروني صحيح وصالح" });
  }

  // Ensure db.users exists
  if (!db.users) db.users = [];

  const userExists = db.users.some(u => u.email === normalizedEmail);
  if (userExists) {
    return res.status(400).json({ error: "هذا البريد الإلكتروني مسجل بالفعل مسبقاً، يرجى تسجيل الدخول" });
  }

  const newUser = {
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password).trim(),
    cart: [],
    lastLogin: new Date().toISOString(),
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  await saveDB(db);

  res.status(201).json({
    success: true,
    user: {
      name: newUser.name,
      email: newUser.email,
      lastLogin: newUser.lastLogin,
      cart: newUser.cart,
      imageUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(newUser.email)}`
    }
  });
});

app.post("/api/auth/login", async (req, res) => {
  const db = loadDB();
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "الرجاء إدخال البريد الإلكتروني وكلمة المرور" });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  
  if (!db.users) db.users = [];

  const user = db.users.find(u => u.email === normalizedEmail);
  if (!user) {
    return res.status(401).json({ error: "هذا البريد الإلكتروني غير مسجل بعد! الرجاء إنشاء حساب جديد" });
  }

  if (user.password !== String(password).trim()) {
    return res.status(401).json({ error: "كلمة المرور المدخلة غير صحيحة، يرجى الإعادة" });
  }

  // Update last login
  user.lastLogin = new Date().toISOString();
  await saveDB(db);

  res.json({
    success: true,
    user: {
      name: user.name,
      email: user.email,
      lastLogin: user.lastLogin,
      cart: user.cart || [],
      imageUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.email)}`
    }
  });
});

app.post("/api/auth/sync-cart", async (req, res) => {
  const db = loadDB();
  const { email, cart } = req.body;

  if (!email) {
    return res.status(400).json({ error: "البريد الإلكتروني مطلوب لمزامنة السلة" });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  
  if (!db.users) db.users = [];

  const userIndex = db.users.findIndex(u => u.email === normalizedEmail);
  if (userIndex !== -1) {
    db.users[userIndex].cart = Array.isArray(cart) ? cart : [];
    await saveDB(db);
    return res.json({ success: true, message: "تم مزامنة السلة بنجاح" });
  }

  res.status(404).json({ error: "المستخدم غير موجود لمزامنة السلة" });
});

// Admin view all users
app.get("/api/admin/users", verifyAdmin, (req, res) => {
  const db = loadDB();
  const usersList = db.users || [];
  const sanitizedUsers = usersList.map(u => ({
    name: u.name,
    email: u.email,
    cartCount: Array.isArray(u.cart) ? u.cart.length : 0,
    cartItems: u.cart || [],
    lastLogin: u.lastLogin,
    createdAt: u.createdAt || u.lastLogin
  }));
  res.json(sanitizedUsers);
});

// 1. Password Verification
app.post("/api/admin/verify", (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    res.json({ success: true, token: ADMIN_PASSWORD });
  } else {
    res.status(401).json({ success: false, error: "رمز المرور غير صحيح" });
  }
});

// 2. Products CRUD (Public GET, Protected POST/PUT/DELETE)
app.get("/api/products", (req, res) => {
  const db = loadDB();
  res.json(db.products);
});

app.post("/api/products", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { name, description, price, category, image, features } = req.body;
  
  if (!name || !price) {
    return res.status(400).json({ error: "اسم الاشتراك والسعر مطلوبان" });
  }

  const newProduct = {
    id: `prod-${Date.now()}`,
    name,
    description: description || "",
    price: Number(price),
    category: category || "عام",
    image: image || "",
    features: Array.isArray(features) ? features : []
  };

  db.products.unshift(newProduct);
  await saveDB(db);
  res.status(201).json(newProduct);
});

app.put("/api/products/:id", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { id } = req.params;
  const { name, description, price, category, image, features } = req.body;

  const index = db.products.findIndex(p => p.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "المنتج غير موجود" });
  }

  db.products[index] = {
    ...db.products[index],
    name: name !== undefined ? name : db.products[index].name,
    description: description !== undefined ? description : db.products[index].description,
    price: price !== undefined ? Number(price) : db.products[index].price,
    category: category !== undefined ? category : db.products[index].category,
    image: image !== undefined ? image : db.products[index].image,
    features: Array.isArray(features) ? features : db.products[index].features
  };

  await saveDB(db);
  res.json(db.products[index]);
});

app.delete("/api/products/:id", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { id } = req.params;

  const initialLength = db.products.length;
  db.products = db.products.filter(p => p.id !== id);
  
  if (db.products.length === initialLength) {
    return res.status(404).json({ error: "المنتج غير موجود" });
  }

  await saveDB(db);
  res.json({ success: true, message: "تم حذف المنتج بنجاح" });
});

// 3. Coupons CRUD (Public validation, Protected list/create/delete)
app.get("/api/coupons/validate", (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.status(400).json({ error: "الرجاء كود الكوبون المراد فحصه" });
  }

  const db = loadDB();
  const coupon = db.coupons.find(c => c.code.toUpperCase() === String(code).trim().toUpperCase());

  if (coupon) {
    res.json({ valid: true, discount: coupon.discount, code: coupon.code });
  } else {
    res.json({ valid: false, discount: 0, error: "كوبون الخصم المدخل غير صالح أو انتهت صلاحيته" });
  }
});

app.get("/api/coupons", verifyAdmin, (req, res) => {
  const db = loadDB();
  res.json(db.coupons);
});

app.post("/api/coupons", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { code, discount } = req.body;

  if (!code || isNaN(Number(discount))) {
    return res.status(400).json({ error: "رمز الكوبون ونسبة الخصم مطلوبة بشكل صحيح" });
  }

  const cleanedCode = String(code).trim().toUpperCase();
  if (db.coupons.some(c => c.code === cleanedCode)) {
    return res.status(400).json({ error: "هذا الكوبون مضاف بالفعل مسبقاً" });
  }

  const newCoupon = {
    id: `coup-${Date.now()}`,
    code: cleanedCode,
    discount: Number(discount)
  };

  db.coupons.push(newCoupon);
  await saveDB(db);
  res.status(201).json(newCoupon);
});

app.delete("/api/coupons/:id", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { id } = req.params;

  db.coupons = db.coupons.filter(c => c.id !== id);
  await saveDB(db);
  res.json({ success: true, message: "تم حذف كوبون الخصم بنجاح" });
});

// 3.5 Categories CRUD
app.get("/api/categories", (req, res) => {
  const db = loadDB();
  res.json(db.categories || PRESET_CATEGORIES);
});

app.post("/api/categories", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { name } = req.body;
  
  if (!name || name.trim() === "") {
    return res.status(400).json({ error: "اسم القسم مطلوب بشكل صحيح" });
  }

  const cleanedName = name.trim();
  const cats = db.categories || PRESET_CATEGORIES;
  if (cats.some(c => c.name === cleanedName)) {
    return res.status(400).json({ error: "هذا القسم مضاف بالفعل مسبقاً" });
  }

  const newCategory = {
    id: `cat-${Date.now()}`,
    name: cleanedName
  };

  db.categories = [...cats, newCategory];
  await saveDB(db);
  res.status(201).json(newCategory);
});

app.put("/api/categories/:id", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { id } = req.params;
  const { name } = req.body;

  if (!name || name.trim() === "") {
    return res.status(400).json({ error: "اسم القسم مطلوب لتعديله" });
  }

  const cats = db.categories || PRESET_CATEGORIES;
  const index = cats.findIndex(c => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "القسم المطلوب غير موجود" });
  }

  const oldName = cats[index].name;
  const newName = name.trim();
  cats[index].name = newName;

  // Update all products belonging to the old category name so that they maintain consistency
  db.products = db.products.map(p => {
    if (p.category === oldName) {
      return { ...p, category: newName };
    }
    return p;
  });

  db.categories = cats;
  await saveDB(db);
  res.json(cats[index]);
});

app.delete("/api/categories/:id", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { id } = req.params;

  const cats = db.categories || PRESET_CATEGORIES;
  const index = cats.findIndex(c => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "القسم المطلوب غير موجود" });
  }

  const categoryName = cats[index].name;

  // Let's filter out the category
  db.categories = cats.filter(c => c.id !== id);

  // If there are products with this category, update them to "عام" or general
  db.products = db.products.map(p => {
    if (p.category === categoryName) {
      return { ...p, category: "عام" };
    }
    return p;
  });

  await saveDB(db);
  res.json({ success: true, message: "تم حذف القسم وتحديث المنتجات التابعة له بنجاح" });
});

// 4. Orders CRUD (Create Public, List user-specific or Admin All)
app.post("/api/orders", async (req, res) => {
  const db = loadDB();
  const {
    customerEmail,
    customerName,
    customerPhone,
    products,
    subtotal,
    discountCode,
    discountAmount,
    total,
    receiptImage
  } = req.body;

  if (!customerEmail || !customerName || !customerPhone || !products || !products.length) {
    return res.status(400).json({ error: "البيانات الأساسية لإنشاء الطلب ناقصة" });
  }

  const newOrder = {
    id: `ORB-${Math.floor(100000 + Math.random() * 900000)}`,
    customerEmail,
    customerName,
    customerPhone,
    products,
    subtotal: Number(subtotal),
    discountCode: discountCode || "",
    discountAmount: Number(discountAmount || 0),
    total: Number(total),
    paymentMethod: "BenefitPay",
    iban: "BH11ABCO91002015467552",
    status: "processing", // Processing instantly since receipt is uploaded / payment simulated
    createdAt: new Date().toISOString(),
    receiptImage: receiptImage || ""
  };

  db.orders.unshift(newOrder);
  await saveDB(db);

  // Send Email Notification to Owner (ali.najeeb1202@gmail.com)
  const formattedProducts = products.map((p: any) => `- ${p.name} (عدد: ${p.quantity}) - السعر: ${p.price} د.ب`).join("\n");
  const emailSubject = `طلب جديد في Aloraibi.Store [${newOrder.id}] بقيمة ${newOrder.total.toFixed(2)} د.ب`;
  
  const emailText = `مرحباً علي البستكي، لدّيك طلب شراء جديد على Aloraibi.Store!
  
تفاصيل الطلب:
-----------------------------
رقم الطلب: ${newOrder.id}
اسم العميل: ${newOrder.customerName}
رقم الهاتف: ${newOrder.customerPhone}
بريد العميل: ${newOrder.customerEmail}
تاريخ الطلب: ${new Date(newOrder.createdAt).toLocaleString("ar-BH", { timeZone: "Asia/Bahrain" })}

المنتجات المطلوبة:
${formattedProducts}

الحساب المالي:
-----------------------------
المجموع الفرعي: ${newOrder.subtotal.toFixed(2)} د.ب
كوبون الخصم: ${newOrder.discountCode || "لا يوجد"}
قيمة الخصم: ${newOrder.discountAmount.toFixed(2)} د.ب
توتال الطلب الكلي: ${newOrder.total.toFixed(2)} د.ب
طريقة الدفع: بنفت باي BenefitPay (محول إلى الآيبان المحدد)

* يرجى التواصل مع العميل سريعاً على رقم هاتفه ${newOrder.customerPhone} لتسليمه الاشتراكات المطلوبة وتفعيل الخدمة.
متجر Aloraibi.Store - ذكاء تقني.`;

  console.log("==========================================");
  console.log("إشعار البريد الإلكتروني للمسؤول (Simulated Log):");
  console.log(`إلى: ali.najeeb1202@gmail.com`);
  console.log(`الموضوع: ${emailSubject}`);
  console.log(`المحتوى:\n${emailText}`);
  console.log("==========================================");

  // Attempt real sending if Gmail or generic SMTP credentials are defined in env
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, GMAIL_USER, GMAIL_APP_PASS } = process.env;
  let transporter = null;

  if (GMAIL_USER && GMAIL_APP_PASS) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: GMAIL_USER,
        pass: GMAIL_APP_PASS
      }
    });
  } else if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT || 587),
      secure: Number(SMTP_PORT) === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS
      }
    });
  }

  if (transporter) {
    try {
      await transporter.sendMail({
        from: GMAIL_USER || SMTP_FROM || `"Aloraibi.Store" <${SMTP_USER || GMAIL_USER}>`,
        to: "ali.najeeb1202@gmail.com",
        subject: emailSubject,
        text: emailText
      });
      console.log("Email notification sent successfully via configured transport.");
    } catch (mailError: any) {
      console.error("Nodemailer failed to send email notification:", mailError.message);
    }
  } else {
    console.log("Neither SMTP nor Gmail credentials are configured. Sent in local terminal log successfully.");
  }

  res.status(201).json(newOrder);
});

// User-specific orders lookup by email (Requires google user auth email in query)
app.get("/api/orders", (req, res) => {
  const email = req.query.email;
  const adminSecret = req.headers["x-admin-secret"];
  const db = loadDB();

  if (adminSecret === ADMIN_PASSWORD) {
    res.json(db.orders);
  } else if (email) {
    const userOrders = db.orders.filter(o => o.customerEmail.toLowerCase().trim() === String(email).toLowerCase().trim());
    res.json(userOrders);
  } else {
    res.json([]);
  }
});

// Track a single order by ID (Public guest lookup)
app.get("/api/orders/track/:id", (req, res) => {
  const { id } = req.params;
  const db = loadDB();
  const order = db.orders.find(o => o.id.toUpperCase().trim() === id.toUpperCase().trim());
  if (order) {
    res.json({
      success: true,
      order: {
        id: order.id,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        products: order.products,
        subtotal: order.subtotal,
        discountCode: order.discountCode,
        discountAmount: order.discountAmount,
        total: order.total,
        status: order.status,
        createdAt: order.createdAt
      }
    });
  } else {
    res.status(404).json({ success: false, error: "لم يتم العثور على طلب بهذا الرقم. يرجى التأكد من الرقم وإعادة المحاولة." });
  }
});

// Delete an order (Admin only)
app.delete("/api/orders/:id", verifyAdmin, async (req, res) => {
  try {
    const db = loadDB();
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: "رقم الطلب مطلوب لإتمام الحذف" });
    }

    const initialLength = db.orders.length;
    db.orders = db.orders.filter(o => {
      if (!o || !o.id) return true;
      return o.id.toString().trim().toUpperCase() !== id.toString().trim().toUpperCase();
    });

    if (db.orders.length === initialLength) {
      return res.status(404).json({ error: "الطلب المطلوب حذفه غير موجود في قاعدة سجلات المتجر" });
    }

    await saveDB(db);
    return res.json({ success: true, message: "تم حذف الطلب بنجاح نهائياً" });
  } catch (error: any) {
    console.error("Error deleting order:", error);
    return res.status(500).json({ error: "حدث خطأ غير متوقع أثناء محاولة حذف الطلب من السيرفر" });
  }
});

// Update order status (Admin only)
app.post("/api/orders/:id/status", verifyAdmin, async (req, res) => {
  const db = loadDB();
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ["pending", "processing", "completed", "cancelled"];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: "حالة طلب غير صالحة" });
  }

  const orderIndex = db.orders.findIndex(o => o.id === id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: "الطلب غير موجود" });
  }

  db.orders[orderIndex].status = status;
  await saveDB(db);
  res.json(db.orders[orderIndex]);
});

// 5. Admin Dashboard Statistics API (Admin only)
app.get("/api/admin/stats", verifyAdmin, (req, res) => {
  const db = loadDB();
  const orders = db.orders || [];
  
  // Calculate revenue
  const totalRevenue = orders
    .filter(o => o.status !== "cancelled")
    .reduce((acc, o) => acc + o.total, 0);

  // Group by months (e.g. June 2026)
  const monthlyStatsMap: Record<string, { revenue: number; ordersCount: number }> = {};
  
  // Populate last 6 months list dynamically to ensure we always have 6 points on chart
  const monthsInArabic = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const currentDate = new Date();
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
    const key = `${monthsInArabic[d.getMonth()]} ${d.getFullYear()}`;
    monthlyStatsMap[key] = { revenue: 0, ordersCount: 0 };
  }

  orders.filter(o => o.status !== "cancelled").forEach(order => {
    const d = new Date(order.createdAt);
    if (isNaN(d.getTime())) return;
    const monthKey = `${monthsInArabic[d.getMonth()]} ${d.getFullYear()}`;
    
    if (monthlyStatsMap[monthKey]) {
      monthlyStatsMap[monthKey].revenue += order.total;
      monthlyStatsMap[monthKey].ordersCount += 1;
    } else {
      // If outside the 6-month window but valid
      monthlyStatsMap[monthKey] = {
        revenue: order.total,
        ordersCount: 1
      };
    }
  });

  const monthlyStats = Object.keys(monthlyStatsMap).map(month => ({
    month,
    revenue: Number(monthlyStatsMap[month].revenue.toFixed(2)),
    ordersCount: monthlyStatsMap[month].ordersCount
  }));

  // Yearly stats
  const curYear = currentDate.getFullYear().toString();
  const yearlyStats = [{
    year: curYear,
    revenue: Number(orders.filter(o => o.status !== "cancelled" && new Date(o.createdAt).getFullYear().toString() === curYear).reduce((sum, o) => sum + o.total, 0).toFixed(2)),
    ordersCount: orders.filter(o => o.status !== "cancelled" && new Date(o.createdAt).getFullYear().toString() === curYear).length
  }];

  res.json({
    totalRevenue: Number(totalRevenue.toFixed(2)),
    totalOrders: orders.length,
    totalProducts: db.products.length,
    monthlyStats,
    yearlyStats,
    recentOrders: orders.slice(0, 10)
  });
});

// ----------------------
// VITE DEV SERVER & STATIC ASSETS
// ----------------------
async function startServer() {
  // Sync local store.json with Cloud Firestore backup on container startup to prevent dynamic data loss
  try {
    let cloudData = await loadFromCloudFirestore();
    const securedDB = ensureRequiredItems(cloudData || loadDB());
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(securedDB, null, 2), "utf8");
    await syncToCloudFirestore(securedDB);
    console.log("[Firebase Cloud Sync] Successfully verified, stored and synchronized local store.json with Cloud Firestore on startup.");
  } catch (err) {
    console.error("[Firebase Cloud Sync] Failed to restore cloud database on startup:", err);
  }

  if (process.env.NODE_ENV !== "production") {
    console.log("Booting Vite in development / middleware mode...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    console.log("Serving static production assets from /dist...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`-----------------------------------------------`);
    console.log(` Aloraibi.Store Server Running Successfully!`);
    console.log(` URL: http://localhost:${PORT}`);
    console.log(` Port: ${PORT} (Ingress Route ready)`);
    console.log(` Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(` Admin Control Panel Secret: ${ADMIN_PASSWORD}`);
    console.log(` Direct Bahrain whatsapp link: https://wa.me/97337944904`);
    console.log(`-----------------------------------------------`);
  });
}

startServer();
