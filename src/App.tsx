/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Search,
  ShoppingBag,
  Instagram,
  Plus,
  Minus,
  ShieldCheck,
  Settings,
  HelpCircle,
  Phone,
  Grid,
  Heart,
  Share2,
  Bookmark,
  Sparkles,
  ArrowUpRight,
  Info,
  Compass
} from 'lucide-react';

import Logo from './components/Logo';
import AuthModal, { StoreUser } from './components/AuthModal';
import CartDrawer, { CartItem } from './components/CartDrawer';
import CheckoutModal from './components/CheckoutModal';
import AdminPanel from './components/AdminPanel';
import OrderTrackerModal from './components/OrderTrackerModal';
import { Product } from './types';

export default function App() {
  // Global States
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('الكل');

  // Multi-user & Auth state
  const [currentUser, setCurrentUser] = useState<StoreUser | null>(null);

  // Overlays Controllers
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);

  // Tracks selected option index per product (e.g. for IPTV duration prices)
  const [selectedProductOptions, setSelectedProductOptions] = useState<Record<string, number>>({});

  // Hidden 5x click trigger to access Admin Control Panel
  const [logoClicks, setLogoClicks] = useState(0);

  const handleLogoClick = () => {
    setLogoClicks((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        setAdminOpen(true);
        return 0;
      }
      return next;
    });
  };

  // BenefitPay Checkout Math Hook Parameters
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [discountPct, setDiscountPct] = useState(0);

  // Load products from server on boot
  const [dbCategories, setDbCategories] = useState<{ id: string; name: string }[]>([]);

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/categories');
      if (response.ok) {
        const data = await response.json();
        setDbCategories(data);
      }
    } catch (e) {
      console.error('Failed to load categories', e);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/products');
      if (response.ok) {
        const data = await response.json();
        setProducts(data);
      }
    } catch (e) {
      console.error('Failed to load products from server backend', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    // Fetch cart cache from localstorage if not empty
    const savedCart = localStorage.getItem('aloraibi_cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (err) {
        console.error('Failed to parse cached cart', err);
      }
    }

    // Enter administrative panel dynamically via URL link parameter '?admin' or '?control'
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.has('admin') || searchParams.has('control')) {
        setAdminOpen(true);
      }
    }
  }, []);

  // Sync shopping cart to server
  const syncCartToServer = async (email: string, currentCart: CartItem[]) => {
    try {
      await fetch('/api/auth/sync-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, cart: currentCart })
      });
    } catch (e) {
      console.error('Failed to sync shopping cart to user account on server', e);
    }
  };

  // Sync cart adjustments to local storage
  const updateCartStateAndCache = (newCart: CartItem[]) => {
    setCart(newCart);
    localStorage.setItem('aloraibi_cart', JSON.stringify(newCart));
    if (currentUser) {
      syncCartToServer(currentUser.email, newCart);
    }
  };

  const handleLoginSuccess = (user: StoreUser, loadedCart?: any[]) => {
    setCurrentUser(user);
    if (loadedCart && loadedCart.length > 0) {
      setCart(loadedCart);
      localStorage.setItem('aloraibi_cart', JSON.stringify(loadedCart));
    } else if (cart.length > 0) {
      syncCartToServer(user.email, cart);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCart([]);
    localStorage.removeItem('aloraibi_cart');
  };

  // Add Item to cart
  const handleAddToCart = (product: Product, selectedOption?: string, selectedPrice?: number) => {
    const existingIdx = cart.findIndex(item => 
      item.product.id === product.id && item.selectedOption === selectedOption
    );
    let updated: CartItem[];
    if (existingIdx !== -1) {
      updated = cart.map((item, idx) =>
        idx === existingIdx
          ? { ...item, quantity: item.quantity + 1 }
          : item
      );
    } else {
      updated = [...cart, { product, quantity: 1, selectedOption, selectedPrice }];
    }
    updateCartStateAndCache(updated);
    
    // Quick glow or automatic sidebar opening for visual user confirmation
    setCartOpen(true);
  };

  // Update item quantity
  const handleUpdateQuantity = (productId: string, action: 'add' | 'sub', selectedOption?: string) => {
    const existingIdx = cart.findIndex(item => 
      item.product.id === productId && item.selectedOption === selectedOption
    );
    if (existingIdx === -1) return;

    let updated: CartItem[];
    const existing = cart[existingIdx];
    if (action === 'sub' && existing.quantity === 1) {
      updated = cart.filter((_, idx) => idx !== existingIdx);
    } else {
      updated = cart.map((item, idx) =>
        idx === existingIdx
          ? { ...item, quantity: item.quantity + (action === 'add' ? 1 : -1) }
          : item
      );
    }
    updateCartStateAndCache(updated);
  };

  // Delete/Remove from cart
  const handleRemoveFromCart = (productId: string, selectedOption?: string) => {
    const updated = cart.filter(item => 
      !(item.product.id === productId && item.selectedOption === selectedOption)
    );
    updateCartStateAndCache(updated);
  };

  // Open BenefitPay checkout
  const handleCheckoutTrigger = (code: string, percent: number) => {
    setAppliedCoupon(code);
    setDiscountPct(percent);
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  // Clear cart upon successful payment receipt confirmation
  const handleOrderSuccess = () => {
    updateCartStateAndCache([]);
    setAppliedCoupon('');
    setDiscountPct(0);
    // Modal remains open on its success layout, calling onClose clears it.
  };

  // Categories list based on backend dynamic categories
  const categories = ['الكل', ...dbCategories.map(c => c.name)];

  // Filtering subscription list
  const filteredProducts = products.filter(product => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.category.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      activeCategory === 'الكل' || product.category === activeCategory;

    return matchesSearch && matchesCategory;
  });

  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + (item.selectedPrice !== undefined ? item.selectedPrice : item.product.price) * item.quantity, 0);
  const cartTotal = cartSubtotal - (cartSubtotal * discountPct) / 100;

  return (
    <div className="min-h-screen text-slate-700 bg-[#f8fafc] flex flex-col justify-between text-right font-sans relative select-none selection:bg-indigo-600 selection:text-white">
      
      {/* GLOWING AMBIENT INTUITION BLOBS */}

      {/* STICKY MAIN HEADER & NAVIGATION */}
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-slate-100 py-4.5 px-4 md:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Logo Brand Title */}
          <div className="flex items-center justify-between w-full md:w-auto">
            <Logo size={46} theme="light" />
            
            {/* Small-screen Cart & Menu items Toggle row */}
            <div className="flex items-center gap-2 md:hidden">
              <button
                onClick={() => setTrackerOpen(true)}
                className="bg-indigo-50 hover:bg-indigo-100 border border-indigo-100/50 text-indigo-700 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                title="تتبع مسار طلبك واشتراكك"
                id="btn-track-order-mobile"
              >
                <Compass size={14} className="text-indigo-600 animate-spin-slow" />
                <span>تتبع طلبك</span>
              </button>

              <button
                onClick={() => setCartOpen(true)}
                className="relative bg-slate-50 hover:bg-slate-100 border border-slate-200/60 text-slate-755 p-2.5 rounded-xl transition-all"
                id="btn-cart-nav-mobile"
              >
                <ShoppingBag size={18} />
                {cartItemsCount > 0 && (
                  <span className="absolute -top-1.5 -left-1.5 bg-indigo-600 text-white font-bold font-mono text-[9px] w-4.5 h-4.5 rounded-full flex items-center justify-center ring-2 ring-white">
                    {cartItemsCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Search Box */}
          <div className="w-full md:max-w-md relative">
            <Search className="absolute right-3.5 top-3.5 text-slate-400 font-medium" size={16} />
            <input
              type="text"
              placeholder="ابحث عن اسم تطبيق اشتراك تريد شراءه (مثال: نتفليكس، كانفا)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200/60 hover:border-slate-300 focus:border-indigo-600 focus:bg-white text-slate-800 rounded-full py-3 pr-11 pl-5 text-xs outline-none transition-all text-right placeholder-slate-400 font-medium"
              id="input-nav-search"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute left-4 top-3 text-slate-400 hover:text-slate-600 text-xs bg-slate-200/70 w-5 h-5 rounded-full flex items-center justify-center text-center"
              >
                ✕
              </button>
            )}
          </div>

          {/* Action Row - Auth and Shopping Cart */}
          <div className="hidden md:flex items-center gap-4.5">
            {/* Order Tracking Desktop Portal trigger */}
            <button
              onClick={() => setTrackerOpen(true)}
              className="bg-indigo-50 hover:bg-indigo-100 border border-indigo-100/50 text-indigo-700 font-bold px-4.5 py-2.5 rounded-full shadow-sm hover:shadow transition-all flex items-center gap-1.5 cursor-pointer text-xs"
              id="btn-track-order-desktop"
            >
              <Compass size={14} className="text-indigo-600 animate-spin-slow" />
              <span>تتبع طلبك</span>
            </button>

            {/* Custom Email/Password Authentication */}
            <AuthModal
              currentUser={currentUser}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
            />

            {/* Shopping Cart button trigger */}
            <button
              onClick={() => setCartOpen(true)}
              className="relative bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-indigo-600 font-bold px-4.5 py-2.5 rounded-full shadow-sm hover:shadow transition-all flex items-center gap-2"
              id="btn-cart-nav-desktop"
            >
              <div className="p-1 bg-indigo-50 rounded-lg text-indigo-600">
                <ShoppingBag size={14} />
              </div>
              <span className="text-xs">سلة الشراء</span>
              {cartItemsCount > 0 && (
                <span className="bg-indigo-600 text-white text-[10px] font-bold font-mono px-2 py-0.5 rounded-full">
                  {cartItemsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Small screens row showing login */}
        <div className="flex md:hidden items-center justify-center gap-3 mt-3 w-full border-t border-slate-100 pt-3">
          <AuthModal
            currentUser={currentUser}
            onLoginSuccess={handleLoginSuccess}
            onLogout={handleLogout}
          />
        </div>
      </header>

      {/* METAMORPHIC HERO COMPONENT SECTION */}
      <section className="px-4 py-6 md:px-8 max-w-7xl mx-auto w-full relative">
        <div className="bg-white border border-slate-100 rounded-3xl p-6 relative overflow-hidden flex items-center justify-center shadow-sm">
          <div className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-100/50 px-3.5 py-1.5 rounded-full text-indigo-700 text-[10px] md:text-xs font-bold">
            <ShieldCheck size={12} strokeWidth={2.5} />
            <span>اشتراكات رقمية آمنة بضمان معتمد 100% طوال فترة الاستخدام</span>
          </div>
        </div>
      </section>

      {/* FILTER TABS & SEARCH RESULTS BILLBOARD */}
      <section id="all-subscriptions" className="px-4 py-4 md:px-8 max-w-7xl mx-auto w-full space-y-6">
        <div className="flex flex-col sm:flex-row items-center justify-between border-b border-slate-100 pb-4 gap-4">
          
          {/* Section banner titles */}
          <div className="text-right w-full sm:w-auto">
            <h3 className="text-md sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Grid className="text-indigo-600 shrink-0" size={16} />
              <span>الاشتراكات وخدمات البث المتوفرة للمشاهدة</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">اختر اشتراكك الرقمي وسيصلك فوراً على إيميلك بضمان طوال المدة</p>
          </div>

          {/* Filtering buttons */}
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-semibold select-none transition-all ${
                  activeCategory === cat
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
                    : 'bg-white hover:bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800'
                }`}
                id={`btn-category-tab-${cat}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* LOADING PLACEHOLDER */}
        {loading ? (
          <div className="py-24 text-center space-y-4">
            <div className="inline-block w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs text-slate-500 font-bold">جاري تحميل كتالوج الاشتراكات والمنتجات النشطة من السيرفر الأصلي...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          /* Empty Catalog design */
          <div className="py-16 text-center border border-slate-100 bg-white rounded-3xl space-y-3 shadow-sm">
            <div className="text-slate-400 font-mono text-3xl">📭</div>
            <h4 className="text-sm font-bold text-slate-800">عذراً، لم نجد أي اشتراك يطابق بحثك!</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              تصفح الاشتراكات الأخرى، أو بإمكانك طلب الاشتراك مباشرة بتواصل سريع مع خدمة عملاء العريبي عبر الواتساب على رقم 37944904.
            </p>
          </div>
        ) : (
          /* Subscription App Cards Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6.5">
            {filteredProducts.map((product) => {
              const hasOptions = product.priceOptions && product.priceOptions.length > 0;
              const currentOptionIdx = selectedProductOptions[product.id] || 0;
              const currentPrice = hasOptions ? product.priceOptions![currentOptionIdx].price : product.price;
              const currentOption = hasOptions ? product.priceOptions![currentOptionIdx] : null;

              return (
                <div
                  key={product.id}
                  className="group relative bg-white border border-slate-100 hover:border-indigo-200 rounded-3xl overflow-hidden hover:shadow-md transition-all p-5.5 flex flex-col justify-between animate-fade-in"
                >
                  <div>
                    {/* Category badging */}
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-[10px] font-bold bg-indigo-50 border border-indigo-100/50 text-[#4f46e5] px-2.5 py-1 rounded-full">
                        {product.category}
                      </span>
                      <span className="text-[10px] text-green-600 font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-green-600 rounded-full animate-ping"></span>
                        <span>متوفر تفعيل فوري</span>
                      </span>
                    </div>

                    {/* App icon avatar and titles */}
                    <div className="flex gap-4 mb-4">
                      <div className="w-14 h-14 bg-indigo-50/70 border border-indigo-100/40 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                          />
                        ) : (
                          <div className="text-center font-bold font-mono text-sm text-indigo-600 uppercase">
                            {product.name.slice(0, 2)}
                          </div>
                        )}
                      </div>

                      <div className="space-y-0.5">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight">
                          {product.name}
                        </h4>
                        <p className="font-mono text-xs text-indigo-600 font-bold mt-1">
                          السعر: <span className="text-sm font-black">{currentPrice.toFixed(2)} د.ب</span>
                        </p>
                      </div>
                    </div>

                    {/* Dynamic Price Options Picker */}
                    {hasOptions && (
                      <div className="mb-4 text-right bg-indigo-50/20 p-2.5 rounded-2xl border border-indigo-100/30">
                        <label className="text-[9px] font-bold text-[#4f46e5] block mb-2 uppercase tracking-wider">اختر الباقة / المدة:</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {product.priceOptions!.map((opt, idx) => (
                            <button
                              key={idx}
                              onClick={() => setSelectedProductOptions(prev => ({ ...prev, [product.id]: idx }))}
                              className={`py-1.5 px-1 rounded-xl text-[10px] font-bold transition-all border leading-tight ${
                                currentOptionIdx === idx
                                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-100'
                                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700'
                              }`}
                            >
                              <span className="block">{opt.label}</span>
                              <span className="block mt-0.5 text-[8px] opacity-90">{opt.price} د.ب</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-slate-500 font-medium leading-relaxed mb-4 text-right">
                      {product.description}
                    </p>

                  </div>

                  {/* Footer adding card checkout details */}
                  <div className="border-t border-slate-100 pt-4 flex gap-2 w-full mt-auto">
                    <button
                      onClick={() => handleAddToCart(product, currentOption?.label, currentPrice)}
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.97] text-white font-bold py-2.5 rounded-xl transition-all text-xs flex items-center justify-center gap-2 shadow-sm shadow-indigo-100"
                      id={`btn-add-to-cart-${product.id}`}
                    >
                      <Plus size={13} />
                      <span>أضف للسلة</span>
                    </button>
                    
                    <a
                      href={`https://wa.me/97337944904?text=${encodeURIComponent(`مرحباً Aloraibi.Store، أرغب في شراء اشتراك "${product.name}${currentOption ? ` (${currentOption.label})` : ''}" مباشرة عبر واتساب!`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 p-2.5 rounded-xl transition-all flex items-center justify-center"
                      title="الطلب السريع عبر واتساب"
                    >
                      <Phone size={13} className="text-green-600" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* DETAILED FEATURES BILLBOARD */}
      <section className="px-4 py-12 md:px-8 max-w-7xl mx-auto w-full border-t border-slate-100">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-right">
          <div className="bg-white border border-slate-100 p-6 rounded-3xl space-y-2 shadow-sm">
            <div className="text-indigo-600 text-lg">⚡</div>
            <h4 className="text-xs font-bold text-slate-900">توصيل سريع للغاية بالخلفية</h4>
            <p className="text-[11px] text-slate-500 leading-relaxed">بمجرد التحويل عبر تطبيق بنفت باي BenefitPay، نقوم بمراجعة إيصالك وتفعيل حساب واشتراكك فوراً خلال دقائق معدودة.</p>
          </div>
          <div className="bg-white border border-slate-100 p-6 rounded-3xl space-y-2 shadow-sm">
            <div className="text-green-600 text-lg">🛡️</div>
            <h4 className="text-xs font-bold text-slate-900">الضمان الكامل للمشترك الفردي</h4>
            <p className="text-[11px] text-slate-500 leading-relaxed">جميع اشتراكات برامج نتفليكس وكانفا ويوتيوب ويوروتراك مضمونة طوال فترة الاشتراك وفي حال حدوث خلل يتم التعويض في الحال.</p>
          </div>
        </div>
      </section>

      {/* INSTAGRAM ACCOUNT EMBED SECTION BELOW CATALOG */}
      <section className="px-4 py-8 bg-slate-50 border-t border-slate-100 text-center space-y-4">
        <div className="max-w-2xl mx-auto space-y-2">
          <div className="flex justify-center">
            <Instagram className="text-indigo-600" size={28} />
          </div>
          <h4 className="text-xs font-bold text-slate-900">تابع حسابنا الرسمي على إنستغرام</h4>
          <p className="text-[11px] text-slate-500">تابع عروضنا اليومية والاشتراكات الحصرية وأحدث الأخبار التقنية عبر صفحتنا الرسمية</p>
          <div className="pt-2">
            <a
              href="https://www.instagram.com/aloraibi.store?igsh=cm90NzZkNTczd28="
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-650 to-pink-500 hover:brightness-110 text-white font-bold text-xs px-6 py-2.5 rounded-full transition-all active:scale-95 shadow-md shadow-pink-100/50"
              id="btn-instagram-redirect"
            >
              <span>زيارة حساب Aloraibi.Store على Instagram</span>
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      </section>

      {/* CORE FOOTER BRAND BANNER */}
      <footer className="bg-slate-950 border-t border-slate-900 px-6 py-8 text-center text-xs text-slate-400 space-y-3 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          <div 
            onClick={handleLogoClick} 
            className="cursor-pointer hover:opacity-80 active:scale-95 transition-all duration-150 transform select-none"
            title="انقر 5 مرات ممتالية لفتح لوحة التحكم"
          >
            <Logo size={52} theme="dark" />
          </div>
        </div>

        <div className="border-t border-slate-900/40 pt-4 text-[10px] select-none text-slate-400">
          <p>
            © {new Date().getFullYear()} <span className="underline decoration-indigo-650 tracking-wider">Aloraibi.Store</span>. جميع الحقوق محفوظة لمتجر العريبي للاشتراكات الرقمية - البحرين 🇧🇭
          </p>
          <p className="text-slate-600 mt-1">تطوير وتفعيل ذكي وآمن بالاتصالات والدفع المحلي المباشر.</p>
        </div>
      </footer>

      {/* SYSTEM DRILL INTERFACES (OVERLAYS) */}
      
      {/* 1. Shopping Cart Tray */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveFromCart={handleRemoveFromCart}
        onCheckout={handleCheckoutTrigger}
      />

      {/* 2. BenefitPay Checkout Portal Modal */}
      <CheckoutModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        cart={cart}
        discountCode={appliedCoupon}
        discountPercentage={discountPct}
        total={cartTotal}
        currentUser={currentUser}
        onOrderSuccess={handleOrderSuccess}
      />

      {/* 3. Executive Password Protected Admin Panel Dashboard */}
      {adminOpen && (
        <AdminPanel
          onClose={() => {
            setAdminOpen(false);
            fetchProducts(); // Refresh products on closing just in case additions happened
            fetchCategories(); // Refresh categories on closing as well!
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.searchParams.delete('admin');
              url.searchParams.delete('control');
              window.history.replaceState({}, '', url.pathname + url.search);
            }
          }}
        />
      )}

      {/* 4. Real-time Digital Subscription Order Tracker Portal */}
      <OrderTrackerModal
        isOpen={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        currentUser={currentUser}
      />
    </div>
  );
}
