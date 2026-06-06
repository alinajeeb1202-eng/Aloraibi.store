/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Package,
  Ticket,
  Users,
  TrendingUp,
  FileText,
  Plus,
  Trash2,
  Edit,
  Save,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
  Eye,
  Settings,
  Upload,
  Lock,
  ArrowRight,
  Info,
  Layers
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { Product, Coupon, Order, AdminStats } from '../types';

interface AdminPanelProps {
  onClose: () => void;
}

export default function AdminPanel({ onClose }: AdminPanelProps) {
  const [password, setPassword] = useState('');
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authError, setAuthError] = useState('');
  const [adminToken, setAdminToken] = useState('');

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<'dashboard' | 'products' | 'orders' | 'coupons' | 'users' | 'categories'>('dashboard');

  const [registeredUsers, setRegisteredUsers] = useState<any[]>([]);

  // Server state data
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  // Form states - Categories
  const [newCatName, setNewCatName] = useState('');
  const [editingCategory, setEditingCategory] = useState<any | null>(null);

  // Form states - Products
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newProduct, setNewProduct] = useState({
    name: '',
    description: '',
    price: '',
    category: 'ترفيه',
    image: '',
    featuresText: ''
  });

  // Form states - Coupons
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discount: ''
  });

  // Receipt image popup state
  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);

  // Authenticate Admin
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const response = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setIsAuthorized(true);
        setAdminToken(data.token);
        localStorage.setItem('aloraibi_admin_token', data.token);
        fetchAdminData(data.token);
      } else {
        setAuthError(data.error || 'رمز المرور المدخل غير صحيح!');
      }
    } catch (err) {
      setAuthError('فشل الاتصال بالخادم للتحقق من هوية المسؤول');
    }
  };

  // Check login on load
  useEffect(() => {
    const savedToken = localStorage.getItem('aloraibi_admin_token');
    if (savedToken === '37944904') {
      setIsAuthorized(true);
      setAdminToken(savedToken);
      fetchAdminData(savedToken);
    }
  }, []);

  const fetchAdminData = async (token = adminToken) => {
    setIsLoading(true);
    const headers = { 'x-admin-secret': token };
    try {
      // 1. Fetch Stats
      const statsRes = await fetch('/api/admin/stats', { headers });
      const statsData = await statsRes.json();
      setStats(statsData);

      // 2. Fetch Products
      const prodRes = await fetch('/api/products');
      const prodData = await prodRes.json();
      setProducts(prodData);

      // 3. Fetch Coupons
      const coupRes = await fetch('/api/coupons', { headers });
      const coupData = await coupRes.json();
      setCoupons(coupData);

      // 4. Fetch Orders
      const ordRes = await fetch('/api/orders', { headers });
      const ordData = await ordRes.json();
      setOrders(ordData);

      // 5. Fetch Registered Users
      const usersRes = await fetch('/api/admin/users', { headers });
      const usersData = await usersRes.json();
      setRegisteredUsers(usersData);

      // 5.5 Fetch Categories
      const catRes = await fetch('/api/categories');
      if (catRes.ok) {
        const catData = await catRes.json();
        setCategories(catData);
        if (catData && catData.length > 0) {
          setNewProduct(prev => ({ ...prev, category: catData[0].name }));
        } else {
          setNewProduct(prev => ({ ...prev, category: 'عام' }));
        }
      }
    } catch (err) {
      console.error('Error fetching admin workspace data', err);
    } finally {
      setIsLoading(false);
    }
  };

  // File Upload image base64 conversions
  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isEditing = false) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (isEditing && editingProduct) {
          setEditingProduct({ ...editingProduct, image: reader.result as string });
        } else {
          setNewProduct({ ...newProduct, image: reader.result as string });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Add Product
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.name || !newProduct.price) return;

    try {
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminToken
        },
        body: JSON.stringify({
          name: newProduct.name,
          description: newProduct.description,
          price: Number(newProduct.price),
          category: newProduct.category,
          image: newProduct.image,
          features: newProduct.featuresText.split('\n').filter(f => f.trim() !== '')
        })
      });

      if (response.ok) {
        setNewProduct({
          name: '',
          description: '',
          price: '',
          category: categories[0]?.name || 'عام',
          image: '',
          featuresText: ''
        });
        fetchAdminData();
      }
    } catch (err) {
      console.error('Failed to publish subscription', err);
    }
  };

  // Update Product
  const handleUpdateProduct = async () => {
    if (!editingProduct) return;

    // Filter empty lines from features before sending
    const cleanedFeatures = editingProduct.features
      ? editingProduct.features.map((f: string) => f.trim()).filter((f: string) => f !== '')
      : [];

    const updatedProduct = {
      ...editingProduct,
      features: cleanedFeatures
    };

    try {
      const response = await fetch(`/api/products/${editingProduct.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminToken
        },
        body: JSON.stringify(updatedProduct)
      });

      if (response.ok) {
        setEditingProduct(null);
        fetchAdminData();
      }
    } catch (err) {
      console.error('Failed to save changes to subscription', err);
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id: string, bypassConfirm = false) => {
    if (!bypassConfirm) {
      let proceed = false;
      try {
        proceed = window.confirm('هل أنت متأكد من رغبتك في حذف هذا الاشتراك الرقمي من المتجر؟');
      } catch (e) {
        // Fallback for sandboxed iframe where confirm dialogue is blocked by browser security rules
        setConfirmDeleteProductId(id);
        return;
      }
      if (!proceed) return;
    }

    const token = adminToken || localStorage.getItem('aloraibi_admin_token') || '37944904';
    try {
      const response = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-secret': token }
      });
      if (response.ok) {
        await response.json().catch(() => ({}));
        setConfirmDeleteProductId(null);
        fetchAdminData(token);
      } else {
        let errorMessage = 'فشل حذف الاشتراك الرقمي';
        try {
          const data = await response.json();
          errorMessage = data.error || errorMessage;
        } catch (parseErr) {
          errorMessage = `خطأ في الخادم (الحالة: ${response.status})`;
        }
        try { alert(errorMessage); } catch (e) { console.error(errorMessage); }
      }
    } catch (err) {
      console.error('Failed to remove subscription', err);
      try { alert('فشل الاتصال بالخادم لحذف الاشتراك الفني'); } catch (e) { console.error(err); }
    }
  };

  // Delete Order
  const handleDeleteOrder = async (id: string, bypassConfirm = false) => {
    if (!bypassConfirm) {
      let proceed = false;
      try {
        proceed = window.confirm('هل أنت متأكد من رغبتك في حذف هذا الطلب نهائياً من سجلات المتجر؟');
      } catch (e) {
        // Fallback for sandboxed iframe where confirm dialogue is blocked by browser security rules
        setConfirmDeleteOrderId(id);
        return;
      }
      if (!proceed) return;
    }

    const token = adminToken || localStorage.getItem('aloraibi_admin_token') || '37944904';
    try {
      const response = await fetch(`/api/orders/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-secret': token }
      });
      if (response.ok) {
        await response.json().catch(() => ({}));
        setConfirmDeleteOrderId(null);
        fetchAdminData(token);
      } else {
        let errorMessage = 'فشل حذف الطلب';
        try {
          const data = await response.json();
          errorMessage = data.error || errorMessage;
        } catch (parseErr) {
          errorMessage = `خطأ في الخادم (الحالة: ${response.status})`;
        }
        try { alert(errorMessage); } catch (e) { console.error(errorMessage); }
      }
    } catch (err) {
      console.error('Failed to remove order', err);
      try { alert('فشل الاتصال بالخادم لحذف الطلب من السجلات'); } catch (e) { console.error(err); }
    }
  };

  // Add Coupon
  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCoupon.code || !newCoupon.discount) return;

    try {
      const response = await fetch('/api/coupons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminToken
        },
        body: JSON.stringify({
          code: newCoupon.code,
          discount: Number(newCoupon.discount)
        })
      });

      if (response.ok) {
        setNewCoupon({ code: '', discount: '' });
        fetchAdminData();
      } else {
        const data = await response.json();
        alert(data.error || 'حدث خطأ في إضافة الكوبون');
      }
    } catch (err) {
      console.error('Failed to post coupon', err);
    }
  };

  // Delete Coupon
  const handleDeleteCoupon = async (id: string) => {
    try {
      const response = await fetch(`/api/coupons/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-secret': adminToken }
      });
      if (response.ok) {
        fetchAdminData();
      }
    } catch (err) {
      console.error('Failed to remove coupon', err);
    }
  };

  // 3.5 Categories Handlers
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    try {
      const response = await fetch('/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminToken
        },
        body: JSON.stringify({ name: newCatName })
      });

      if (response.ok) {
        setNewCatName('');
        fetchAdminData();
      } else {
        const data = await response.json();
        alert(data.error || 'حدث خطأ في إضافة القسم');
      }
    } catch (err) {
      console.error('Failed to post category', err);
    }
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editingCategory.name.trim()) return;

    try {
      const response = await fetch(`/api/categories/${editingCategory.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminToken
        },
        body: JSON.stringify({ name: editingCategory.name })
      });

      if (response.ok) {
        setEditingCategory(null);
        fetchAdminData();
      } else {
        const data = await response.json();
        alert(data.error || 'حدث خطأ في تعديل القسم');
      }
    } catch (err) {
      console.error('Failed to update category', err);
    }
  };

  const handleDeleteCategory = async (id: string, bypassConfirm = false) => {
    if (!bypassConfirm) {
      let proceed = false;
      try {
        proceed = window.confirm('هل أنت متأكد من رغبتك في حذف هذا القسم نهائياً؟ سيتم تحويل جميع الاشتراكات التابعة له مباشرة للتصنيف "عام".');
      } catch (e) {
        // Fallback for iframe confirm sandbox restriction
        setConfirmDeleteCategoryId(id);
        return;
      }
      if (!proceed) return;
    }

    try {
      const response = await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
        headers: { 'x-admin-secret': adminToken }
      });
      if (response.ok) {
        setConfirmDeleteCategoryId(null);
        fetchAdminData();
      } else {
        const data = await response.json();
        alert(data.error || 'فشل حذف القسم');
      }
    } catch (err) {
      console.error('Failed to remove category', err);
    }
  };

  // Update Order Status
  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    try {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': adminToken
        },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        fetchAdminData();
      }
    } catch (err) {
      console.error('Failed to change order status', err);
    }
  };

  const logoutAdmin = () => {
    localStorage.removeItem('aloraibi_admin_token');
    setIsAuthorized(false);
    onClose();
  };

  if (!isAuthorized) {
    /* Code verification template */
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
        <div className="w-full max-w-sm bg-[#0f1424] border border-[#1d2745] rounded-3xl p-6 md:p-8 text-center space-y-6 shadow-2xl relative">
          <div className="absolute top-4 left-4">
            <button 
              onClick={onClose}
              className="text-gray-500 hover:text-white text-xs bg-[#1d2745] px-2.5 py-1 rounded-lg transition-all"
            >
              رجوع للموقع
            </button>
          </div>

          <div className="flex flex-col items-center">
            <div className="w-12 h-12 bg-red-950/40 text-red-400 border border-red-800/40 rounded-full flex items-center justify-center mb-3">
              <Lock size={20} />
            </div>
            <h3 className="text-md font-bold text-white">لوحة تحكم Aloraibi.Store</h3>
            <p className="text-[11px] text-gray-400 mt-1">يرجى إدخال رمز المرور السري للمسؤول للترقية</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 text-right">
            <div>
              <label className="text-[10px] font-bold text-gray-400 block mb-1">رمز المرور السري (Password):</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-3 px-4 text-center font-mono tracking-widest text-sm outline-none transition-all"
              />
            </div>

            {authError && <p className="text-[11px] text-red-400 text-center font-bold">{authError}</p>}

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-red-600 to-amber-500 hover:brightness-110 text-white font-bold py-2.5 rounded-xl text-xs transition-all"
              id="btn-admin-verify-submit"
            >
              فتح لوحة المسؤول
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Active Admin Panel View
  return (
    <div className="fixed inset-0 z-50 bg-[#070a13] text-gray-100 flex flex-col overflow-hidden animate-fade-in text-right">
      {/* Admin Panel Header */}
      <header className="px-6 py-4 bg-[#0f1424] border-b border-[#1d2745] flex flex-col md:flex-row items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-r from-red-600 to-amber-500 p-2.5 rounded-2xl text-white">
            <Settings size={22} className="animate-spin-slow" />
          </div>
          <div>
            <h2 className="text-md font-bold text-white flex items-center gap-1.5">
              <span>لوحة التحكم الإدارية</span>
              <span className="text-[10px] bg-red-950 text-red-400 border border-red-800/40 px-2 py-0.5 rounded-md font-mono">ROOT</span>
            </h2>
            <p className="text-[10px] text-gray-400">إدارة الاشتراكات، فحص بوابات الدفع، الكوبونات وإحصائيات المبيعات والأرباح</p>
          </div>
        </div>

        {/* Navigation Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'dashboard' ? 'bg-[#06b6d4] text-white' : 'bg-[#151c2e] text-gray-400 hover:text-white'
            }`}
          >
            <LayoutDashboard size={13} />
            <span>الإحصائيات</span>
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'products' ? 'bg-[#06b6d4] text-white' : 'bg-[#151c2e] text-gray-400 hover:text-white'
            }`}
          >
            <Package size={13} />
            <span>الاشتراكات ({products.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'orders' ? 'bg-[#06b6d4] text-white' : 'bg-[#151c2e] text-gray-400 hover:text-white'
            }`}
          >
            <FileText size={13} />
            <span>الطلبات ({orders.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('coupons')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'coupons' ? 'bg-[#06b6d4] text-white' : 'bg-[#151c2e] text-gray-400 hover:text-white'
            }`}
          >
            <Ticket size={13} />
            <span>أكواد الخصم ({coupons.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('categories')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'categories' ? 'bg-[#06b6d4] text-white' : 'bg-[#151c2e] text-gray-400 hover:text-white'
            }`}
          >
            <Layers size={13} />
            <span>أقسام المتجر ({categories.length || 3})</span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'users' ? 'bg-[#06b6d4] text-white' : 'bg-[#151c2e] text-gray-400 hover:text-white'
            }`}
          >
            <Users size={13} />
            <span>المستخدمين ({registeredUsers.length})</span>
          </button>

          <div className="w-px h-5 bg-[#1d2745] mx-1 hidden sm:block"></div>

          <button
            onClick={fetchAdminData}
            className="p-1.5 bg-[#151c2e] hover:bg-[#1d2745] text-gray-400 hover:text-white rounded-xl transition-all"
            title="تحديث البيانات"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
          </button>

          <button
            onClick={logoutAdmin}
            className="px-3 py-1.5 bg-red-950/40 hover:bg-red-900 border border-red-800/40 hover:border-red-600 text-red-400 hover:text-white rounded-xl text-xs font-bold transition-all"
          >
            إغلاق وتسجيل خروج
          </button>
        </div>
      </header>

      {/* Main Panel Content (Scrollable Container) */}
      <main className="flex-1 overflow-y-auto p-6 space-y-6">
        
        {/* VIEW 1: Dashboard Analytics */}
        {activeTab === 'dashboard' && stats && (
          <div className="space-y-6 animate-fade-in text-right">
            {/* Cards row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-[#0f1424] border border-[#1d2745] rounded-2xl p-4 md:p-5 flex flex-col justify-between">
                <span className="text-[10px] md:text-xs font-bold text-gray-400">إجمالي المبيعات المؤكدة</span>
                <p className="text-xl md:text-2xl font-bold font-mono text-[#84cc16] mt-2">{stats.totalRevenue.toFixed(2)} د.ب</p>
                <div className="flex items-center gap-1 text-[10px] text-gray-500 mt-2">
                  <TrendingUp size={11} className="text-[#84cc16]" />
                  <span>دخل المتجر الكلي</span>
                </div>
              </div>

              <div className="bg-[#0f1424] border border-[#1d2745] rounded-2xl p-4 md:p-5 flex flex-col justify-between">
                <span className="text-[10px] md:text-xs font-bold text-gray-400">عدد الطلبات الكلي</span>
                <p className="text-xl md:text-2xl font-bold font-mono text-[#06b6d4] mt-2">{stats.totalOrders} طلب</p>
                <span className="text-[10px] text-gray-500 mt-1">متضمن الطلبات قيد المراجعة</span>
              </div>

              <div className="bg-[#0f1424] border border-[#1d2745] rounded-2xl p-4 md:p-5 flex flex-col justify-between">
                <span className="text-[10px] md:text-xs font-bold text-gray-400">الاشتراكات المعروضة</span>
                <p className="text-xl md:text-2xl font-bold font-mono text-cyan-400 mt-2">{stats.totalProducts} منتج</p>
                <span className="text-[10px] text-gray-500 mt-1">تطبيقات ومنصات بث مباشر</span>
              </div>

              <div className="bg-[#0f1424] border border-[#1d2745] rounded-2xl p-4 md:p-5 flex flex-col justify-between">
                <span className="text-[10px] md:text-xs font-bold text-gray-400">معدل الدفع النشط</span>
                <p className="text-xl md:text-2xl font-bold font-mono text-purple-400 mt-2">100%</p>
                <span className="text-[10px] text-gray-500 mt-1">عبر BenefitPay البحرين</span>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Interactive bar chart of sales */}
              <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 lg:col-span-2 space-y-4">
                <h3 className="text-xs font-bold text-white flex items-center gap-2">
                  <TrendingUp className="text-[#06b6d4]" size={13} />
                  <span>منحنى مداخيل المتجر الشهرية (دينار بحريني)</span>
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.monthlyStats}
                      margin={{ top: 10, right: 0, left: -25, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1d2745" />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#151c2e', borderColor: '#1d2745', borderRadius: '12px', textAlign: 'right' }}
                        labelStyle={{ color: '#06b6d4', fontWeight: 'bold', fontSize: '11px' }}
                        itemStyle={{ color: '#fff', fontSize: '11px' }}
                      />
                      <Bar dataKey="revenue" fill="#06b6d4" radius={[6, 6, 0, 0]} name="قيمة المبيعات الكلية" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Quick Info panel with Gmail instructions */}
              <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 space-y-4">
                <h3 className="text-xs font-bold text-white">معلومات الدعم الفني والربط</h3>
                
                <div className="space-y-4 text-xs text-gray-300">
                  <div className="bg-[#151c2e] p-3 rounded-xl border border-[#1d2745]">
                    <p className="font-bold text-[#06b6d4]">حساب الآيبان (IBAN):</p>
                    <p className="font-mono text-white mt-1 text-[11px] select-all">BH11ABCO91002015467552</p>
                  </div>
                  <div className="bg-[#151c2e] p-3 rounded-xl border border-[#1d2745]">
                    <p className="font-bold text-[#06b6d4]">رقم واتساب البحرين لتلقي طلبات الدعم:</p>
                    <p className="text-white mt-1">37944904 (البحرين)</p>
                  </div>
                  <div className="bg-[#151c2e] p-3 rounded-xl border border-[#1d2745]">
                    <p className="font-bold text-[#06b6d4]">بريد تلقي إشعارات الطلبات:</p>
                    <p className="text-white mt-1 font-mono">ali.najeeb1202@gmail.com</p>
                  </div>
                  <div className="bg-[#082f49] p-3 rounded-xl border border-sky-900/60 text-sky-200">
                    <p className="font-bold text-[#06b6d4] flex items-center gap-1 text-[11px]">
                      ⚡ تفعيل نظام إشعارات Gmail الآلي:
                    </p>
                    <p className="mt-1 text-[10px] leading-relaxed text-gray-300">
                      لتلقي رسائل تفاصيل كل طلب فورياً على بريدك، يرجى تزويد البيانات التالية في لوحة <b>Settings & Secrets</b> بموقع AI Studio:
                    </p>
                    <div className="bg-[#0c4a6e]/50 p-2 rounded-lg font-mono text-[9px] mt-1.5 space-y-1 text-sky-100 select-all border border-sky-800/30">
                      <p><b>GMAIL_USER</b> = ali.najeeb1202@gmail.com</p>
                      <p><b>GMAIL_APP_PASS</b> = "رمز التطبيقات من قوقل"</p>
                    </div>
                    <p className="mt-1 text-[9px] text-gray-400 leading-normal">
                      * للاستخراج: ادخل على حساب Google الخاص بك &gt; الأمان &gt; التحقق بخطوتين &gt; كلمات مرور التطبيقات (App Passwords) وقم بتوليد كلمة مرور جديدة للتطبيقات المكونة من 16 حرفاً.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Orders Overview */}
            <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 space-y-3.5">
              <h3 className="text-xs font-bold text-white">آخر نشاط للطلبات الواردة</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="border-b border-[#1d2745] text-gray-400 text-[11px]">
                      <th className="pb-2.5">رقم الطلب</th>
                      <th className="pb-2.5">اسم العميل</th>
                      <th className="pb-2.5">رقم الهاتف</th>
                      <th className="pb-2.5">المنتجات (العدد)</th>
                      <th className="pb-2.5">السعر الكلي</th>
                      <th className="pb-2.5">الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-6 text-gray-500">لا توجد طلبات واردة حالياً بالمتجر</td>
                      </tr>
                    ) : (
                      stats.recentOrders.map(order => (
                        <tr key={order.id} className="border-b border-[#1d2745]/60 hover:bg-[#151c2e]/40">
                          <td className="py-2.5 font-bold font-mono text-[#06b6d4]">{order.id}</td>
                          <td className="py-2.5 font-semibold text-white">{order.customerName}</td>
                          <td className="py-2.5 font-mono text-gray-300">{order.customerPhone}</td>
                          <td className="py-2.5 font-mono text-xs text-gray-400">
                            {order.products.map(p => `${p.name} (x${p.quantity})`).join('، ')}
                          </td>
                          <td className="py-2.5 font-bold font-mono text-[#84cc16]">{order.total.toFixed(2)} د.ب</td>
                          <td className="py-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              order.status === 'completed' ? 'bg-[#84cc16]/10 text-[#84cc16]' :
                              order.status === 'processing' ? 'bg-amber-950 text-amber-400 border border-amber-800/30' :
                              'bg-red-950 text-red-400 border border-red-800/30'
                            }`}>
                              {order.status === 'completed' ? 'مكتمل' : order.status === 'processing' ? 'قيد المعالجة' : 'ملغي'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: Subscriptions Management */}
        {activeTab === 'products' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in text-right">
            {/* Create subscription panel */}
            <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 space-y-4 h-fit">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-[#1d2745] pb-2.5">
                <Plus className="text-[#06b6d4]" size={15} />
                <span>نشر اشتراك رقمي جديد</span>
              </h3>

              <form onSubmit={handleAddProduct} className="space-y-3.5 text-xs text-right">
                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block">اسم الاشتراك الرقمي:</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: يوتيوب بريميوم رسمي"
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                    className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-2 px-3 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block">سعر الاشتراك (دينار بحريني):</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="مثال: 1.50"
                    value={newProduct.price}
                    onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                    className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-2 px-3 outline-none font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block">تصنيف المنتج:</label>
                  <select
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                    className="w-full bg-[#070a13] border border-[#1d2745] text-white rounded-xl py-2 px-3 outline-none cursor-pointer font-sans"
                  >
                    {categories.map((c: any) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    {categories.length === 0 && (
                      <>
                        <option value="ترفيه">بث ترفيهي وترفيه</option>
                        <option value="تصميم وإنتاجية">تصميم وإنتاجية</option>
                        <option value="أدوات ذكاء اصطناعي">أدوات ذكاء اصطناعي</option>
                        <option value="برامج غيمنغ وألعاب">برامج غيمنغ وألعاب</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Local Device Image File Upload (Accepts big files, stored as base64) */}
                <div className="space-y-1">
                  <label className="font-bold text-gray-300 block">رفع صورة أيقونة التطبيق من جهازك الخاص:</label>
                  <div className="relative border border-dashed border-[#1d2745] bg-[#070a13] rounded-xl p-3 text-center cursor-pointer hover:border-[#06b6d4] transition-all">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleProductImageUpload(e, false)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="flex flex-col items-center justify-center gap-1 text-gray-400 pointer-events-none">
                      <Upload size={14} className="text-[#06b6d4]" />
                      <span className="text-[10px]">اضغط لاختيار صورة شعار التطبيق</span>
                      {newProduct.image && <span className="text-[9px] text-[#84cc16]">✓ تم تحميل الصورة بنجاح وتجهيز التخزين</span>}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block">الوصف البسيط والتفاصيل:</label>
                  <textarea
                    placeholder="تفاصيل الاشتراك، الضمان، شروط الاستخدام..."
                    rows={2}
                    value={newProduct.description}
                    onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                    className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-2 px-3 outline-none resize-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block">افصل بسطر لكل ميزه:</label>
                  <textarea
                    placeholder="أضف ميزة في كل سطر&#10;شاشة خاصة بالكامل&#10;دقة UHD 4K ممتازة&#10;ضمان طوال فترة الاشتراك"
                    rows={3}
                    value={newProduct.featuresText}
                    onChange={(e) => setNewProduct({ ...newProduct, featuresText: e.target.value })}
                    className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-2 px-3 outline-none resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-blue-600 to-[#06b6d4] hover:brightness-110 text-white font-bold py-2.5 rounded-xl transition-all"
                  id="btn-add-product-submit"
                >
                  نشر الاشتراك بالمتجر فوراً
                </button>
              </form>
            </div>

            {/* List and edit products */}
            <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 lg:col-span-2 space-y-4">
              <h3 className="text-xs font-bold text-white pb-2 border-b border-[#1d2745]">الاشتراكات النشطة المعروضة بالمتجر ({products.length})</h3>
              
              <div className="space-y-3.5 max-h-[500px] overflow-y-auto">
                {products.map(product => (
                  <div
                    key={product.id}
                    className="bg-[#151c2e] border border-[#1d2745] p-3.5 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-xs"
                  >
                    {editingProduct && editingProduct.id === product.id ? (
                      /* Active inline edit mode */
                      <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editingProduct.name}
                            onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                            className="w-full bg-[#070a13] border border-[#1d2745] text-white rounded-lg p-2 font-bold"
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={editingProduct.price}
                            onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                            className="w-full bg-[#070a13] border border-[#1d2745] text-white rounded-lg p-2 font-mono"
                          />
                          <textarea
                            value={editingProduct.description}
                            onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                            className="w-full bg-[#070a13] border border-[#1d2745] text-white rounded-lg p-2 text-xs h-16 resize-none"
                          />
                          <div className="space-y-1">
                            <label className="text-[10px] text-gray-400 block font-bold">افصل بسطر لكل ميزه:</label>
                            <textarea
                              value={editingProduct.features ? editingProduct.features.join('\n') : ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, features: e.target.value.split('\n') })}
                              placeholder={`مثال:\nشاشة خاصة بالكامل\nدقة UHD 4K`}
                              className="w-full bg-[#070a13] border border-[#1d2745] text-white rounded-lg p-2 text-xs h-24 resize-none font-sans"
                            />
                          </div>
                        </div>
                        <div className="space-y-2 flex flex-col justify-between">
                          <div className="space-y-1">
                            <label className="text-[10px] text-gray-400">تحديث الشعار بالسريرة:</label>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleProductImageUpload(e, true)}
                              className="w-full bg-[#070a13] border border-[#1d2745] text-white rounded-lg p-1 text-[10px]"
                            />
                          </div>

                          <div className="space-y-1 text-right">
                            <label className="text-[10px] text-gray-400 block font-bold">تصنيف الاشتراك السريع:</label>
                            <select
                              value={editingProduct.category}
                              onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                              className="w-full bg-[#070a13] border border-[#1d2745] text-white rounded-lg p-2 text-xs outline-none cursor-pointer font-sans"
                            >
                              {categories.map((c: any) => (
                                <option key={c.id} value={c.name}>{c.name}</option>
                              ))}
                              {categories.length === 0 && (
                                <>
                                  <option value="ترفيه">بث ترفيهي وترفيه</option>
                                  <option value="تصميم وإنتاجية">تصميم وإنتاجية</option>
                                  <option value="أدوات ذكاء اصطناعي">أدوات ذكاء اصطناعي</option>
                                  <option value="برامج غيمنغ وألعاب">برامج غيمنغ وألعاب</option>
                                </>
                              )}
                            </select>
                          </div>
                          
                          <div className="flex gap-2">
                            <button
                              onClick={handleUpdateProduct}
                              className="flex-1 bg-[#84cc16] hover:bg-[#84cc16]/80 text-white font-bold py-2 rounded-lg flex items-center justify-center gap-1"
                            >
                              <Save size={13} />
                              <span>حفظ</span>
                            </button>
                            <button
                              onClick={() => setEditingProduct(null)}
                              className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 py-2 rounded-lg"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Read-only layout mode */
                      <>
                        <div className="flex gap-3.5">
                          <div className="w-12 h-12 rounded-xl bg-[#070a13] border border-[#1d2745] overflow-hidden flex items-center justify-center shrink-0">
                            {product.image ? (
                              <img src={product.image} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="font-bold text-[#06b6d4] uppercase font-mono text-xs">{product.name.slice(0, 2)}</span>
                            )}
                          </div>
                          <div className="space-y-0.5">
                            <h4 className="font-bold text-white text-xs">{product.name}</h4>
                            <p className="text-[10px] text-[#06b6d4] font-bold font-mono">{product.price.toFixed(2)} د.ب</p>
                            <p className="text-[10px] text-gray-400 max-w-sm truncate leading-relaxed">{product.description}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                          <button
                            onClick={() => setEditingProduct(product)}
                            className="bg-[#1d2745] hover:bg-[#1d2745]/70 text-gray-300 p-2 rounded-xl hover:text-white transition-colors flex items-center gap-1"
                            title="تعديل هذا المنتج"
                          >
                            <Edit size={12} />
                            <span>تعديل</span>
                          </button>
                          {confirmDeleteProductId === product.id ? (
                            <div className="flex items-center gap-1.5 animate-pulse">
                              <button
                                onClick={() => handleDeleteProduct(product.id, true)}
                                className="bg-red-600 hover:bg-red-700 text-white font-bold p-2 rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                                title="تأكيد الحذف"
                              >
                                <Trash2 size={12} />
                                <span>تأكيد؟</span>
                              </button>
                              <button
                                onClick={() => setConfirmDeleteProductId(null)}
                                className="bg-gray-800 hover:bg-gray-700 text-gray-300 p-2 rounded-xl text-[11px] transition-colors cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleDeleteProduct(product.id)}
                              className="bg-red-950/40 hover:bg-red-900 text-red-400 p-2 rounded-xl border border-red-800/20 hover:border-red-600 transition-colors flex items-center gap-1"
                              title="حذف هذا المنتج"
                            >
                              <Trash2 size={12} />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: Orders List & Auditing */}
        {activeTab === 'orders' && (
          <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 space-y-4 animate-fade-in text-right">
            <div className="flex flex-col sm:flex-row items-center justify-between border-b border-[#1d2745] pb-3 gap-3">
              <div>
                <h3 className="text-xs font-bold text-white">إدارة وتدقيق طلبات العملاء والاشتراكات الواردة</h3>
                <p className="text-[10px] text-gray-400 mt-0.5">بإمكانك مراجعة التحويلات المالية عبر BenefitPay البحرين وتفعيل الحسابات سريعاً برقم واتساب</p>
              </div>
              <span className="text-[10px] bg-[#1d2745] text-cyan-400 px-3 py-1 rounded-full font-bold font-mono">
                {orders.length} طلبات كلياً
              </span>
            </div>

            <div className="space-y-4 max-h-[600px] overflow-y-auto">
              {orders.length === 0 ? (
                <div className="text-center py-12 text-gray-500 text-xs">لا توجد طلبات شراء مسجلة في المتجر حتى الآن.</div>
              ) : (
                orders.map(order => (
                  <div
                    key={order.id}
                    className="bg-[#151c2e] border border-[#1d2745] rounded-2xl p-4.5 space-y-4 text-xs"
                  >
                    {/* Header info */}
                    <div className="flex flex-col md:flex-row justify-between md:items-center gap-3 border-b border-[#1d2745] pb-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#06b6d4] font-mono text-sm leading-none">{order.id}</span>
                          <span className="text-[10px] text-gray-500">
                            {new Date(order.createdAt).toLocaleString('ar-BH', { timeZone: 'Asia/Bahrain' })}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-300">
                          العميل: <span className="font-bold text-white">{order.customerName}</span> |
                          تلفون: <span className="font-bold font-mono text-gray-100 select-all">{order.customerPhone}</span> |
                          إيميل قوقل: <span className="font-mono text-gray-300 select-all">{order.customerEmail}</span>
                        </div>
                      </div>

                      {/* Status selectors */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-[10px] text-gray-400 font-bold">تعديل حالة المبيعات:</span>
                        <select
                          value={order.status}
                          onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                          className={`bg-[#070a13] border rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer outline-none ${
                            order.status === 'completed' ? 'text-[#84cc16] border-[#84cc16]/40' :
                            order.status === 'processing' ? 'text-amber-400 border-amber-800/40' :
                            'text-red-400 border-red-800/40'
                          }`}
                        >
                          <option value="pending">إنتظار الدفع</option>
                          <option value="processing">جاري مراجعة التحويل</option>
                          <option value="completed">تم التوصيل والتفعيل ✓</option>
                          <option value="cancelled">ملغي / تم الرفض</option>
                        </select>
                        
                        {/* Direct WhatsApp chat button */}
                        <a
                          href={`https://wa.me/973${order.customerPhone}`}
                          target="_blank"
                          rel="noreferrer"
                          className="bg-green-600 hover:bg-green-500 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] transition-colors flex items-center gap-1"
                        >
                          <span>واتساب العميل</span>
                        </a>

                        {/* Delete Order Action button */}
                        {confirmDeleteOrderId === order.id ? (
                          <div className="flex items-center gap-1.5 animate-pulse">
                            <button
                              onClick={() => handleDeleteOrder(order.id, true)}
                              className="bg-red-600 hover:bg-red-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] transition-colors flex items-center gap-1 cursor-pointer"
                              title="تأكيد حذف الطلب نهائياً"
                            >
                              <Trash2 size={12} />
                              <span>تأكيد الحذف؟</span>
                            </button>
                            <button
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2.5 py-1 rounded-lg text-[10px] transition-colors cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleDeleteOrder(order.id)}
                            className="bg-red-950/50 hover:bg-red-900 border border-red-800/25 hover:border-red-650 text-red-400 hover:text-white px-2.5 py-1 rounded-lg text-[10px] transition-colors flex items-center gap-1 cursor-pointer"
                            title="حذف الطلب نهائياً من سجلات المتجر"
                          >
                            <Trash2 size={12} />
                            <span>حذف الطلب</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Products details */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="md:col-span-2 space-y-2">
                        <label className="text-[10px] text-gray-400 font-bold">المنتجات والاشتراكات المطلوبة:</label>
                        <div className="bg-[#070a13] rounded-xl p-3 border border-[#1d2745] space-y-2">
                          {order.products.map((p, idx) => (
                            <div key={idx} className="flex justify-between items-center text-xs border-b border-[#1d2745]/40 pb-1.5 last:border-0 last:pb-0">
                              <span className="text-white font-semibold">{p.name} <span className="text-gray-400 text-[10px]">(x{p.quantity})</span></span>
                              <span className="font-mono text-gray-300">{(p.price * p.quantity).toFixed(2)} د.ب</span>
                            </div>
                          ))}
                        </div>

                        {/* Reciept pricing details */}
                        <div className="flex flex-wrap gap-4 text-[11px] text-gray-400">
                          {order.discountCode && (
                            <div>
                              <span>كوبون: </span>
                              <span className="font-mono text-[#84cc16] font-bold">{order.discountCode} (-{order.discountAmount.toFixed(2)} د.ب)</span>
                            </div>
                          )}
                          <div className="mr-auto text-xs">
                            <span className="text-gray-300">المجموع الكلي: </span>
                            <span className="font-mono text-[#06b6d4] font-bold text-sm">{order.total.toFixed(2)} د.ب</span>
                          </div>
                        </div>
                      </div>

                      {/* Receipt Verification Section */}
                      <div className="space-y-2">
                        <label className="text-[10px] text-gray-400 font-bold block">إيصال تحويل BenefitPay:</label>
                        {order.receiptImage ? (
                          <div className="relative group border border-[#1d2745] bg-[#070a13] rounded-xl overflow-hidden h-24 flex items-center justify-center cursor-zoom-in">
                            <img src={order.receiptImage} alt="Voucher" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <button
                                onClick={() => setViewingReceipt(order.receiptImage || null)}
                                className="bg-[#06b6d4] text-white rounded-lg px-2.5 py-1 text-[10px] font-bold"
                              >
                                معاينة كاملة
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="border border-[#1d2745]/65 bg-[#070a13]/55 rounded-xl h-24 flex flex-col items-center justify-center text-center text-gray-500">
                            <Info size={14} className="mb-1" />
                            <span className="text-[10px]">لم يتم إرفاق إيصال</span>
                            <span className="text-[8px]">العميل معتمد على تأكيد الدفع</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* VIEW 4: Coupons Code CRUD */}
        {activeTab === 'coupons' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in text-right">
            {/* Create Coupons Panel */}
            <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 space-y-4 h-fit">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-[#1d2745] pb-2.5">
                <Ticket className="text-[#06b6d4]" size={15} />
                <span>إضافة كود خصم جديد</span>
              </h3>

              <form onSubmit={handleAddCoupon} className="space-y-3.5 text-xs text-right">
                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block font-sans">اسم رمز الكوبون (Code):</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: OFFER30"
                    value={newCoupon.code}
                    onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
                    className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-2 px-3 outline-none font-mono text-left dir-ltr"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block font-sans">نسبة الخصم المئوية (%):</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    placeholder="مثال: 30"
                    value={newCoupon.discount}
                    onChange={(e) => setNewCoupon({ ...newCoupon, discount: e.target.value })}
                    className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-2 px-3 outline-none font-mono"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-500 hover:brightness-110 text-white font-bold py-2.5 rounded-xl transition-all"
                  id="btn-add-coupon-submit"
                >
                  حفظ ونشر الكوبون بالمتجر
                </button>
              </form>
            </div>

            {/* List Coupons panel */}
            <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 lg:col-span-2 space-y-4 flex flex-col">
              <h3 className="text-xs font-bold text-white pb-2 border-b border-[#1d2745]">الكوبونات والأكواد النشطة بالخلفية</h3>

              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {coupons.map(coupon => (
                  <div
                    key={coupon.id}
                    className="bg-[#151c2e] border border-[#1d2745] p-3 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="bg-[#1d2745] border border-cyan-800/50 text-[#06b6d4] px-2.5 py-1 rounded-lg font-mono font-bold uppercase text-xs">
                        {coupon.code}
                      </span>
                      <span className="text-gray-300 font-bold mr-4">خصم {coupon.discount}% من المجموع الكلي للدفع</span>
                    </div>

                    <button
                      onClick={() => handleDeleteCoupon(coupon.id)}
                      className="bg-red-950/40 hover:bg-red-900 border border-red-800/20 hover:border-red-600 text-red-400 p-2 rounded-xl transition-colors"
                      title="حذف هذا الكوبون"
                      id={`btn-coupon-delete-${coupon.id}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}

                {coupons.length === 0 && (
                  <div className="text-center py-8 text-gray-500">العارضة خالية من الكوبونات، أضف كوداً جديداً لتخفيض أسعار المشتركين</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4.5: Categories CRUD */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in text-right">
            {/* Create / Edit Category Panel */}
            <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 space-y-4 h-fit">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-[#1d2745] pb-2.5">
                <Layers className="text-[#06b6d4]" size={15} />
                <span>{editingCategory ? 'تعديل قسم قائم' : 'إضافة قسم جديد للمتجر'}</span>
              </h3>

              <form 
                onSubmit={editingCategory ? handleUpdateCategory : handleAddCategory} 
                className="space-y-3.5 text-xs text-right"
              >
                <div className="space-y-1">
                  <label className="font-bold text-gray-400 block font-sans">اسم القسم (العربية):</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: اشتراكات رياضية"
                    value={editingCategory ? editingCategory.name : newCatName}
                    onChange={(e) => {
                      if (editingCategory) {
                        setEditingCategory({ ...editingCategory, name: e.target.value });
                      } else {
                        setNewCatName(e.target.value);
                      }
                    }}
                    className="w-full bg-[#070a13] border border-[#1d2745] focus:border-[#06b6d4] text-white rounded-xl py-2 px-3 outline-none font-medium"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 bg-gradient-to-r from-green-600 to-emerald-500 hover:brightness-110 text-white font-bold py-2.5 rounded-xl transition-all cursor-pointer"
                  >
                    {editingCategory ? 'حفظ التعديلات' : 'إضافة هذا القسم'}
                  </button>
                  {editingCategory && (
                    <button
                      type="button"
                      onClick={() => setEditingCategory(null)}
                      className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* List Categories Panel */}
            <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 lg:col-span-2 space-y-4 flex flex-col">
              <h3 className="text-xs font-bold text-white pb-2 border-b border-[#1d2745]">أقسام المتجر المتاحة حالياً</h3>

              <div className="space-y-3 max-h-[450px] overflow-y-auto">
                {categories.map((category: any) => {
                  const productCount = products.filter(p => p.category === category.name).length;
                  return (
                    <div
                      key={category.id}
                      className="bg-[#151c2e] border border-[#1d2745] p-3.5 rounded-xl flex items-center justify-between text-xs hover:border-[#212f5a] transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <span className="bg-[#1d2745] border border-cyan-800/40 text-[#06b6d4] px-2.5 py-1 rounded-lg font-bold font-sans">
                          {category.name}
                        </span>
                        <span className="text-[10px] text-gray-400 font-bold bg-[#070a13] px-2 py-0.5 rounded-md border border-[#1d2745]/50">
                          {productCount} منتجات تابعة
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setEditingCategory({ id: category.id, name: category.name })}
                          className="bg-blue-950/40 hover:bg-blue-900 border border-blue-800/20 hover:border-blue-600 text-blue-400 p-2 rounded-xl transition-all cursor-pointer"
                          title="تعديل اسم القسم"
                        >
                          <Edit size={13} />
                        </button>

                        {confirmDeleteCategoryId === category.id ? (
                          <div className="flex items-center gap-1.5 animate-pulse">
                            <button
                              onClick={() => handleDeleteCategory(category.id, true)}
                              className="bg-red-600 hover:bg-red-700 text-white font-bold px-2 py-1.5 rounded-lg text-[10px] transition-colors flex items-center gap-1 cursor-pointer"
                              title="تأكيد حذف القسم"
                            >
                              <Trash2 size={12} />
                              <span>تأكيد الحذف؟</span>
                            </button>
                            <button
                              onClick={() => setConfirmDeleteCategoryId(null)}
                              className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1.5 rounded-lg text-[10px] transition-colors cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleDeleteCategory(category.id)}
                            className="bg-red-950/40 hover:bg-red-900 border border-red-800/20 hover:border-red-600 text-red-400 p-2 rounded-xl transition-all cursor-pointer"
                            title="حذف هذا القسم"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {categories.length === 0 && (
                  <div className="text-center py-8 text-gray-500">لا يوجد أي أقسام مسجلة بالداتا بيز، أضف قسماً لترتيب اشتراك المتجر</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 5: Registered Customers / Users list */}
        {activeTab === 'users' && (
          <div className="bg-[#0f1424] border border-[#1d2745] rounded-3xl p-5 space-y-4 animate-fade-in text-right">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-[#1d2745] pb-2.5">
              <Users className="text-[#06b6d4]" size={15} />
              <span>قائمة حسابات العملاء المسجلة بالمتجر ({registeredUsers.length})</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-slate-300 text-right">
                <thead>
                  <tr className="border-b border-[#1d2745] text-gray-400">
                    <th className="pb-3 pt-1">رقم</th>
                    <th className="pb-3 pt-1">اسم العميل</th>
                    <th className="pb-3 pt-1">البريد الإلكتروني</th>
                    <th className="pb-3 pt-1">تاريخ الإنشاء</th>
                    <th className="pb-3 pt-1">حالة السلة المفتوحة</th>
                    <th className="pb-3 pt-1 pl-2">متى آخر دخول</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1d2745]/30">
                  {registeredUsers.map((user, index) => (
                    <tr key={index} className="hover:bg-[#151c2e]/40">
                      <td className="py-3 font-mono text-gray-500">{index + 1}</td>
                      <td className="py-3 font-bold text-white">{user.name}</td>
                      <td className="py-3 font-mono text-cyan-400">{user.email}</td>
                      <td className="py-3 text-gray-400">
                        {user.createdAt ? new Date(user.createdAt).toLocaleString('ar-BH', { timeZone: 'Asia/Bahrain', day: 'numeric', month: 'short', year: 'numeric' }) : 'غير محدد'}
                      </td>
                      <td className="py-3 text-gray-300">
                        {user.cartCount > 0 ? (
                          <span className="bg-amber-950/40 text-amber-500 border border-amber-800/40 px-2 py-0.5 rounded-lg text-[10px] font-bold">
                            نشطة ({user.cartCount} عناصر)
                          </span>
                        ) : (
                          <span className="text-gray-500">فارغة</span>
                        )}
                      </td>
                      <td className="py-3 text-green-400 font-semibold font-mono pl-2">
                        {user.lastLogin ? new Date(user.lastLogin).toLocaleString('ar-BH', { timeZone: 'Asia/Bahrain', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) : 'أول دخول'}
                      </td>
                    </tr>
                  ))}
                  {registeredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-gray-550">لا يوجد حسابات عملاء مسجلة بالموقع حالياً</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Reciept Preview Popup Modal */}
      {viewingReceipt && (
        <div 
          className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4"
          onClick={() => setViewingReceipt(null)}
        >
          <div className="relative max-w-lg max-h-[85vh] overflow-hidden rounded-2xl bg-[#0f1424] border border-[#1d2745]">
            <img src={viewingReceipt} alt="Full voucher proof" className="max-w-full max-h-[75vh] object-contain block" />
            <div className="p-3 bg-[#151c2e] border-t border-[#1d2745] text-center">
              <button
                onClick={() => setViewingReceipt(null)}
                className="bg-red-600 hover:bg-red-700 text-white rounded-xl px-5 py-2 text-xs font-bold transition-all"
              >
                إغلاق المعاينة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
