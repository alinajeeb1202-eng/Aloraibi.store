/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { LogIn, LogOut, User, Mail, Lock, Eye, EyeOff, Sparkles, Clock, Check } from 'lucide-react';

export interface StoreUser {
  email: string;
  name: string;
  lastLogin?: string;
  imageUrl?: string;
}

interface AuthModalProps {
  onLoginSuccess: (user: StoreUser, loadedCart?: any[]) => void;
  onLogout: () => void;
  currentUser: StoreUser | null;
}

export default function AuthModal({ onLoginSuccess, onLogout, currentUser }: AuthModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  
  // Form input states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  
  // Visual states
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Load user from localStorage on initial screen build
  useEffect(() => {
    const saved = localStorage.getItem('aloraibi_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        onLoginSuccess(parsed);
      } catch (e) {
        console.error('Failed to restore user from storage cache', e);
      }
    }
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    
    if (!email || !password || (activeTab === 'register' && !name)) {
      setError('الرجاء تعبئة كافة الحقول المطلوبة بشكل صحيح.');
      return;
    }

    if (!email.includes('@') || !email.includes('.')) {
      setError('يرجى إدخال عنوان بريد إلكتروني صالح ومقبول.');
      return;
    }

    if (password.length < 4) {
      setError('كلمة المرور يجب أن لا تقل عن 4 خانات.');
      return;
    }

    setLoading(true);
    const endpoint = activeTab === 'register' ? '/api/auth/register' : '/api/auth/login';
    const payload = activeTab === 'register' ? { name, email, password } : { email, password };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'حدث خطأ غير متوقع أثناء معالجة طلبك.');
      }

      setSuccessMsg(activeTab === 'register' ? 'تم تسجيل حسابك بنجاح! مرحباً بك بمتجرنا.' : 'تم تسجيل الدخول بنجاح! أهلاً بك مجدداً.');
      
      const loggedUser = data.user;
      
      // Persist logged user sessions offline
      localStorage.setItem('aloraibi_user', JSON.stringify(loggedUser));
      
      // Delay closing slightly so success message is readable
      setTimeout(() => {
        onLoginSuccess(loggedUser, loggedUser.cart || []);
        setIsOpen(false);
        setError('');
        setSuccessMsg('');
        // Clean inputs
        setPassword('');
        setName('');
      }, 1000);

    } catch (err: any) {
      setError(err.message || 'فشل الاتصال بالخادم، يرجى إعادة المحاولة.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem('aloraibi_user');
    onLogout();
  };

  // Convert Gregorian ISO strings into beautiful Arabic local formats
  const formatArabicDate = (isoString?: string) => {
    if (!isoString) return 'أول دخول لك';
    try {
      const date = new Date(isoString);
      return date.toLocaleString('ar-BH', { 
        timeZone: 'Asia/Bahrain',
        hour: '2-digit', 
        minute: '2-digit', 
        day: 'numeric', 
        month: 'short'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="relative">
      {currentUser ? (
        <div className="flex items-center gap-2 md:gap-3 bg-white border border-slate-200/75 px-3 py-1.5 rounded-full shadow-sm text-slate-800">
          <img
            src={currentUser.imageUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(currentUser.email)}`}
            alt={currentUser.name}
            className="w-7 h-7 md:w-8 md:h-8 rounded-full border border-indigo-600 object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="hidden sm:block text-right">
            <p className="text-xs font-semibold text-slate-900 leading-tight max-w-[130px] truncate">{currentUser.name}</p>
            {currentUser.lastLogin && (
              <p className="text-[9px] text-[#06b6d4] font-semibold flex items-center gap-1 mt-0.5 truncate max-w-[130px]">
                <Clock size={9} />
                <span>آخر دخول: {formatArabicDate(currentUser.lastLogin)}</span>
              </p>
            )}
          </div>
          <button
            onClick={handleSignOut}
            className="text-slate-405 hover:text-red-500 transition-colors p-1 cursor-pointer"
            title="تسجيل الخروج"
            id="btn-signout"
          >
            <LogOut size={15} />
          </button>
        </div>
      ) : (
        <button
          onClick={() => {
            setError('');
            setSuccessMsg('');
            setIsOpen(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold px-4.5 py-2.5 rounded-full transition-all text-xs shadow-md shadow-indigo-100 cursor-pointer"
          id="btn-login-trigger"
        >
          <LogIn size={14} />
          <span>سجل دخولك / حساب جديد</span>
        </button>
      )}

      {/* REGISTRATION & LOGIN MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in text-slate-800">
          <div 
            className="relative w-full max-w-md bg-white border border-slate-100 rounded-3xl overflow-hidden p-6 md:p-8 shadow-2xl text-right animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Title */}
            <div className="text-center pb-5 border-b border-slate-100">
              <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Sparkles className="text-indigo-600 animate-pulse" size={24} />
              </div>
              <h3 className="text-base md:text-lg font-black text-slate-900">حساب كاستمر Aloraibi.Store</h3>
              <p className="text-[11px] text-slate-400 mt-1">تتبع مشترياتك، واحفظ محتويات سلتك من أي جهاز بكل سهولة</p>
            </div>

            {/* Tab Controllers */}
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl my-5 gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('login');
                  setError('');
                }}
                className={`py-2 text-xs font-bold rounded-lg text-center transition-all cursor-pointer ${
                  activeTab === 'login' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('register');
                  setError('');
                }}
                className={`py-2 text-xs font-bold rounded-lg text-center transition-all cursor-pointer ${
                  activeTab === 'register' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {activeTab === 'register' && (
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">الاسم الثلاثي بالكامل:</label>
                  <div className="relative">
                    <User className="absolute right-3.5 top-3 text-slate-400" size={14} />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: علي محمد البستكي"
                      className="w-full bg-white border border-slate-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 text-slate-800 rounded-xl py-2.5 pr-10 pl-4 text-xs transition-all outline-none placeholder-slate-400 font-medium text-right"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">البريد الإلكتروني للعميل:</label>
                <div className="relative">
                  <Mail className="absolute right-3.5 top-3 text-slate-400" size={14} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full bg-white border border-slate-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 text-slate-800 rounded-xl py-2.5 pr-10 pl-4 text-xs transition-all outline-none font-sans text-left dir-ltr placeholder-slate-400 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">كلمة المرور السرية للمغادرة والدخول:</label>
                <div className="relative">
                  <Lock className="absolute right-3.5 top-3 text-slate-400" size={14} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-white border border-slate-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 text-slate-800 rounded-xl py-2.5 pr-10 pl-11 text-xs transition-all outline-none font-mono text-left dir-ltr placeholder-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3.5 top-3 text-slate-400 hover:text-indigo-600 transition-colors"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {/* Status and Error indicators */}
              {error && (
                <div className="bg-red-50 border border-red-100 text-red-650 text-xs font-bold rounded-xl p-3 text-center leading-relaxed">
                  ⚠️ {error}
                </div>
              )}

              {successMsg && (
                <div className="bg-emerald-50 border border-emerald-100 text-emerald-600 text-xs font-bold rounded-xl p-3 text-center flex items-center justify-center gap-1.5 leading-relaxed">
                  <Check size={14} className="stroke-[3]" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] disabled:bg-indigo-400 text-white font-bold py-3 rounded-xl transition-all text-xs cursor-pointer shadow-md shadow-indigo-100 flex items-center justify-center gap-2"
                id="btn-auth-submit"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                ) : activeTab === 'register' ? (
                  'تسجيل الحساب وتأسيس الدخول'
                ) : (
                  'تسجيل الدخول الفوري'
                )}
              </button>
            </form>

            {/* Close button */}
            <button
              onClick={() => setIsOpen(false)}
              className="absolute top-4 left-4 text-slate-400 hover:text-slate-600 text-xs bg-slate-100 hover:bg-slate-200 w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer"
              id="btn-login-close"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
