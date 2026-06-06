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

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Increase request size limits to accept large uploaded images (base64)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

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
const PRESET_CATEGORIES: any[] = [];

// Preset products
const PRESET_PRODUCTS = [
  {
    id: "prod-netflix",
    name: "نتفليكس بريميوم 4K (شاشة خاصة)",
    description: "حساب نتفليكس شاشة خاصة فائقة الوضوح UHD 4K جاهز للمشاهدة مع إمكانية قفل الشاشة برمز سري خاص بك والتصفح بدعم كامل للترجمة والمميزات.",
    price: 4.5,
    category: "ترفيه",
    image: "", // empty so client can use pre-packaged premium SVGs / icons if empty
    features: ["شاشة خاصة بك بالكامل", "دقة Ultra HD 4K فائقة الوضوح", "مقاوم للفصل والتعطيل والتبنيد", "يدعم الترجمة واللغة العربية بالكامل", "ضمان ذهبي طوال فترة الاشتراك"]
  },
  {
    id: "prod-canva",
    name: "كانفا برو (Canva Pro) رسمي على إيميلك",
    description: "اشتراك رسمي ببرنامج كانفا للتصميم الشهير، يتيح لك الوصول لجميع الأدوات والقوالب المدفوعة وتصميم لوحاتك بكل سهولة وسرعة.",
    price: 2.0,
    category: "تصميم وإنتاجية",
    image: "",
    features: ["الوصول لـ 100+ مليون صورة وعنصر وتصميم", "ميزة إزالة خلفية الصور بضغطة زر واحدة", "تنزيل التصميمات بجودة عالية وملفات شفافة", "مساحة تخزين سحابية 1TB رسمية للبرنامج", "تضمين آمن وفعال على إيميلك الشخصي"]
  },
  {
    id: "prod-youtube",
    name: "يوتيوب بريميوم (YouTube Premium) رسمي",
    description: "اشتراك يوتيوب بريميوم رسمي وحصري على إيميلك الخاص بدون إعلانات، يدعم التشغيل بالخلفية وتنزيل الفيديو ويوتيوب موسيقى (YT Music) مجاناً.",
    price: 1.5,
    category: "ترفيه",
    image: "",
    features: ["مشاهدة الفيديوهات بدون أي إعلانات نهائياً", "تشغيل الفيديوهات في الخلفية أثناء تصفح التطبيقات", "الوصول لتطبيق يوتيوب موسيقى (YouTube Music) بريميوم", "تنزيل الفيديوهات ومتابعتها بدون توفر اتصال بالإنترنت", "اشتراك نظامي وآمن 100%"]
  },
  {
    id: "prod-spotify",
    name: "سبوتيفاي بريميوم (Spotify Premium)",
    description: "اشتراك سبوتيفاي العائلي الرسمي لتشغيل الموسيقى بأعلى جودة للاستمتاع بأغانيك المفضلة والبودكاست بدون انقطاع وبأرخص سعر بالبحرين.",
    price: 1.2,
    category: "ترفيه",
    image: "",
    features: ["تشغيل الموسيقى والبودكاست بدون إعلانات", "تحميل الأغاني والتشغيل أوفلاين بدون إنترنت", "تخطي الأغاني بشكل غير محدود ونقاوة صوت عالية", "اشتراك بريميوم رسمي مع عائلتك الخاصة", "دعم كامل لجميع الأجهزة والمنصات"]
  },
  {
    id: "prod-chatgpt",
    name: "اشتراك شات جي بي تي (ChatGPT Plus) مشترك",
    description: "اشتراك الذكاء الاصطناعي الأقوى ChatGPT Plus (GPT-4o) في حساب مشترك يتيح لك الاستفادة من كافة مميزات التحليل والتوالد المتقدم للصور والنصوص.",
    price: 5.5,
    category: "أدوات ذكاء اصطناعي",
    image: "",
    features: ["الوصول الفوري والأقوى لموديل GPT-4o وتدريبه المتقدم", "تحليل وتوليد الصور مع DALL-E 3 بدقة ممتازة", "سرعة استجابة فائقة وتحليل متكامل للملفات والبرمجة", "القدرة على تصفح الويب والإجابات الأكثر دقة", "ضمان كامل والمبيعات مستمرة طوال المدة"]
  }
];

// Preset coupons
const PRESET_COUPONS = [
  { id: "coup-1", code: "ALORAIBI", discount: 20 },
  { id: "coup-2", code: "WELCOME", discount: 10 },
  { id: "coup-3", code: "PROMO30", discount: 30 }
];

// Helper to load db
function loadDB(): DBStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const initialDB: DBStore = {
        products: PRESET_PRODUCTS,
        coupons: PRESET_COUPONS,
        orders: [],
        users: [],
        categories: PRESET_CATEGORIES
      };
      fs.writeFileSync(STORE_FILE, JSON.stringify(initialDB, null, 2), "utf8");
      return initialDB;
    }
    const content = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(content);
    // Ensure all fields exist
    return {
      products: parsed.products || PRESET_PRODUCTS,
      coupons: parsed.coupons || PRESET_COUPONS,
      orders: parsed.orders || [],
      users: parsed.users || [],
      categories: parsed.categories || PRESET_CATEGORIES
    };
  } catch (error) {
    console.error("Failed to load DB store. Returning presets.", error);
    return {
      products: PRESET_PRODUCTS,
      coupons: PRESET_COUPONS,
      orders: [],
      users: [],
      categories: PRESET_CATEGORIES
    };
  }
}

// Helper to save db
function saveDB(data: DBStore) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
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

// 0. Custom Email/Password Auth System
app.post("/api/auth/register", (req, res) => {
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
  saveDB(db);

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

app.post("/api/auth/login", (req, res) => {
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
  saveDB(db);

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

app.post("/api/auth/sync-cart", (req, res) => {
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
    saveDB(db);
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

app.post("/api/products", verifyAdmin, (req, res) => {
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
  saveDB(db);
  res.status(201).json(newProduct);
});

app.put("/api/products/:id", verifyAdmin, (req, res) => {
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

  saveDB(db);
  res.json(db.products[index]);
});

app.delete("/api/products/:id", verifyAdmin, (req, res) => {
  const db = loadDB();
  const { id } = req.params;

  const initialLength = db.products.length;
  db.products = db.products.filter(p => p.id !== id);
  
  if (db.products.length === initialLength) {
    return res.status(404).json({ error: "المنتج غير موجود" });
  }

  saveDB(db);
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

app.post("/api/coupons", verifyAdmin, (req, res) => {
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
  saveDB(db);
  res.status(201).json(newCoupon);
});

app.delete("/api/coupons/:id", verifyAdmin, (req, res) => {
  const db = loadDB();
  const { id } = req.params;

  db.coupons = db.coupons.filter(c => c.id !== id);
  saveDB(db);
  res.json({ success: true, message: "تم حذف كوبون الخصم بنجاح" });
});

// 3.5 Categories CRUD
app.get("/api/categories", (req, res) => {
  const db = loadDB();
  res.json(db.categories || PRESET_CATEGORIES);
});

app.post("/api/categories", verifyAdmin, (req, res) => {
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
  saveDB(db);
  res.status(201).json(newCategory);
});

app.put("/api/categories/:id", verifyAdmin, (req, res) => {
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
  saveDB(db);
  res.json(cats[index]);
});

app.delete("/api/categories/:id", verifyAdmin, (req, res) => {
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

  saveDB(db);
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
  saveDB(db);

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
app.delete("/api/orders/:id", verifyAdmin, (req, res) => {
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

    saveDB(db);
    return res.json({ success: true, message: "تم حذف الطلب بنجاح نهائياً" });
  } catch (error: any) {
    console.error("Error deleting order:", error);
    return res.status(500).json({ error: "حدث خطأ غير متوقع أثناء محاولة حذف الطلب من السيرفر" });
  }
});

// Update order status (Admin only)
app.post("/api/orders/:id/status", verifyAdmin, (req, res) => {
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
  saveDB(db);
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
