/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Search, Compass, Clock, Check, XCircle, Phone, ArrowLeft, RefreshCw, FileText } from 'lucide-react';
import { StoreUser } from './AuthModal';

interface OrderTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: StoreUser | null;
}

interface TrackedOrder {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  products: Array<{ name: string; price: number; quantity: number }>;
  subtotal: number;
  discountCode: string;
  discountAmount: number;
  total: number;
  status: 'pending' | 'processing' | 'completed' | 'cancelled';
  createdAt: string;
}

export default function OrderTrackerModal({ isOpen, onClose, currentUser }: OrderTrackerModalProps) {
  // Search parameters state, defaulting to show email logs if logged-in
  const [activeSearchType, setActiveSearchType] = useState<'id' | 'email'>(currentUser ? 'email' : 'id');
  const [orderIdInput, setOrderIdInput] = useState('');
  const [emailInput, setEmailInput] = useState(currentUser?.email || '');
  
  // Results states
  const [singleOrderResult, setSingleOrderResult] = useState<TrackedOrder | null>(null);
  const [emailOrdersResult, setEmailOrdersResult] = useState<TrackedOrder[]>([]);
  
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [searched, setSearched] = useState(false);

  // Auto-fetch is email is authenticated
  useEffect(() => {
    if (isOpen && currentUser?.email) {
      handleEmailSearch(currentUser.email);
    }
  }, [isOpen, currentUser]);

  const handleIdSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!orderIdInput.trim()) return;

    setIsLoading(true);
    setErrorMessage('');
    setSingleOrderResult(null);
    setSearched(true);

    try {
      const response = await fetch(`/api/orders/track/${orderIdInput.trim().toUpperCase()}`);
      const data = await response.json();

      if (response.ok && data.success) {
        setSingleOrderResult(data.order);
      } else {
        setErrorMessage(data.error || 'لم يتم العثور على أي طلب برقم المدخل، يرجى التأكد وإعادة الإدخال');
      }
    } catch (err) {
      setErrorMessage('فشل الاتصال بالخادم للبحث وتتبع حالة الطلب');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSearch = async (targetEmail = emailInput, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!targetEmail.trim()) return;

    setIsLoading(true);
    setErrorMessage('');
    setEmailOrdersResult([]);
    setSearched(true);

    try {
      const response = await fetch(`/api/orders?email=${encodeURIComponent(targetEmail.trim().toLowerCase())}`);
      if (response.ok) {
        const data = await response.json();
        setEmailOrdersResult(data);
        if (data.length === 0) {
          setErrorMessage('لا توجد أي طلبات مسجلة تحت هذا البريد الإلكتروني بالوقت الحالي.');
        }
      } else {
        setErrorMessage('فشل جلب وتأكيد الطلبات من قاعدة البيانات');
      }
    } catch (err) {
      setErrorMessage('فشل الاتصال بالخادم للبحث وتتبع الطلبات الخاصة بك');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  // Convert Gregorian ISO dates into elegant Arabian Local formatting
  const formatArabicDate = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      return date.toLocaleString('ar-BH', {
        timeZone: 'Asia/Bahrain',
        hour: '2-digit', 
        minute: '2-digit', 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric'
      });
    } catch {
      return isoString;
    }
  };

  // Convert strict status elements into custom visual Arabic representation
  const renderStatusBadge = (status: TrackedOrder['status']) => {
    switch (status) {
      case 'completed':
        return (
          <span className="bg-emerald-50 text-emerald-600 border border-emerald-200 px-3 py-1 rounded-full text-[11px] font-bold">
            مكتمل ومفعّل ✓
          </span>
        );
      case 'processing':
        return (
          <span className="bg-amber-50 text-amber-600 border border-amber-200 px-3 py-1 rounded-full text-[11px] font-bold">
            جاري مراجعة الدفع والتفعيل
          </span>
        );
      case 'pending':
        return (
          <span className="bg-blue-50 text-blue-600 border border-blue-200 px-3 py-1 rounded-full text-[11px] font-bold">
            بانتظار التحويل المالي
          </span>
        );
      case 'cancelled':
        return (
          <span className="bg-red-50 text-red-600 border border-red-200 px-3 py-1 rounded-full text-[11px] font-bold">
            ملغي / تم الرفض
          </span>
        );
      default:
        return null;
    }
  };

  // Stepper representation of current order progression
  const renderVisualStepper = (status: TrackedOrder['status']) => {
    if (status === 'cancelled') {
      return (
        <div className="bg-red-50/50 border border-red-100 rounded-2xl p-4 text-center text-red-700 space-y-2">
          <p className="font-bold text-xs">⚠️ تم إلغاء هذا الطلب أو رفض صورة إيصال التحويل المرفقة</p>
          <p className="text-[10px] text-gray-500">
            يرجى مراجعة الدعم الفني لمتجر العريبي عبر زر الواتساب بالأسفل لمساعدتك في التفعيل فوراً.
          </p>
        </div>
      );
    }

    const steps = [
      { id: 1, label: 'تلقي الطلب', desc: 'تم استلام بيانات طلبك بنجاح', completed: true },
      { 
        id: 2, 
        label: 'مراجعة التحويل', 
        desc: 'جاري مطابقة بنفت باي وتجهيز كود التفعيل', 
        completed: status === 'processing' || status === 'completed',
        active: status === 'processing'
      },
      { 
        id: 3, 
        label: 'اكتمال وتوصيل المنتج', 
        desc: 'تم إرسال كود/رابط الاشتراك الرسمي لإيميلك', 
        completed: status === 'completed',
        active: status === 'completed'
      }
    ];

    return (
      <div className="space-y-4">
        <p className="text-[10px] text-gray-400 font-bold block mb-1">شريط تتبع مسار العمل الفعلي للطلب:</p>
        <div className="grid grid-cols-3 gap-2 relative">
          {steps.map((step, idx) => (
            <div key={step.id} className="text-center relative flex flex-col items-center">
              {/* Stepper Dot */}
              <div 
                className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold font-mono transition-all z-10 ${
                  step.active 
                    ? 'bg-indigo-600 text-white border-indigo-600 ring-4 ring-indigo-100' 
                    : step.completed 
                      ? 'bg-green-500 text-white border-green-500' 
                      : 'bg-white text-gray-300 border-gray-200'
                }`}
              >
                {step.completed && !step.active ? (
                  <Check size={12} strokeWidth={3} />
                ) : (
                  step.id
                )}
              </div>
              <p className={`text-[10.5px] font-black mt-2 ${step.active ? 'text-indigo-600' : step.completed ? 'text-slate-800' : 'text-gray-400'}`}>
                {step.label}
              </p>
              <p className="text-[8.5px] text-gray-400 leading-tight mt-0.5 max-w-[85px] hidden sm:block">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in text-slate-800">
      <div 
        className="relative w-full max-w-2xl bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-2xl flex flex-col text-right animate-slide-up max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header section */}
        <header className="px-6 py-5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-full transition-all flex items-center gap-1.5"
          >
            <ArrowLeft size={13} />
            <span>رجوع للمتجر</span>
          </button>
          
          <div className="flex items-center gap-2">
            <div className="bg-indigo-50 p-2 rounded-xl text-indigo-600">
              <Compass size={18} className="animate-spin-slow" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-none">تتبع حالة طلباتك واشتراكاتك</h3>
              <p className="text-[10px] text-gray-400 mt-1">تأكد من حالة تسليم وتفعيل اشتراكك وتتبع عمليات الدفع المسجلة</p>
            </div>
          </div>
        </header>

        {/* Dynamic Search options Tabs */}
        <div className="px-6 pt-4 shrink-0">
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1">
            <button
              onClick={() => {
                setActiveSearchType('id');
                setSearched(false);
                setErrorMessage('');
              }}
              className={`py-2 text-xs font-bold rounded-lg text-center transition-all ${
                activeSearchType === 'id' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              البحث برقم الطلب (ORB-XXXXXX)
            </button>
            <button
              onClick={() => {
                setActiveSearchType('email');
                setSearched(false);
                setErrorMessage('');
              }}
              className={`py-2 text-xs font-bold rounded-lg text-center transition-all ${
                activeSearchType === 'email' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              عرض وتتبع طلباتي بالبريد الإلكتروني
            </button>
          </div>
        </div>

        {/* Tracking Actions and Results (Scrollable Content) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Form Actions */}
          {activeSearchType === 'id' ? (
            <form onSubmit={handleIdSearch} className="flex gap-2">
              <input
                type="text"
                required
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                placeholder="أدخل رقم الطلب كاملاً، مثال: ORB-281946"
                className="flex-1 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white text-slate-800 rounded-xl py-3 px-4 text-xs outline-none transition-all placeholder-slate-400 font-mono tracking-wider text-right"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 rounded-xl transition-all text-xs flex items-center gap-1.5 hover:shadow cursor-pointer shrink-0"
              >
                {isLoading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                ) : (
                  <>
                    <Search size={14} />
                    <span>تتبع الطلب</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={() => handleEmailSearch()} className="flex gap-2">
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="example@gmail.com"
                className="flex-1 bg-slate-50 border border-slate-200 focus:border-indigo-600 focus:bg-white text-slate-800 rounded-xl py-3 px-4 text-xs outline-none transition-all placeholder-slate-400 font-sans text-left dir-ltr"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 rounded-xl transition-all text-xs flex items-center gap-1.5 hover:shadow cursor-pointer shrink-0"
              >
                {isLoading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                ) : (
                  <>
                    <Search size={14} />
                    <span>ابحث بريدي</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Loading loader */}
          {isLoading && !searched && (
            <div className="py-12 text-center space-y-2">
              <div className="inline-block w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-[11px] text-gray-500">جاري قراءة ومزامنة تاريخ تتبع الطلبات من السيرفر الفعلي...</p>
            </div>
          )}

          {/* Errors Indicator */}
          {errorMessage && (
            <div className="bg-red-50 border border-red-100 text-red-650 text-xs font-bold rounded-2xl p-4 text-center leading-relaxed">
              ⚠️ {errorMessage}
            </div>
          )}

          {/* Result 1: Showing track a single order */}
          {searched && !isLoading && activeSearchType === 'id' && singleOrderResult && (
            <div className="bg-slate-55/40 border border-slate-100 rounded-2xl p-5 space-y-4 text-xs animate-fade-in">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
                <div className="space-y-0.5">
                  <p className="text-[10px] text-gray-400 font-bold">رقم الطلب الخاص بالمشتري:</p>
                  <p className="font-bold text-slate-900 font-mono text-sm leading-none">{singleOrderResult.id}</p>
                </div>
                <div>
                  {renderStatusBadge(singleOrderResult.status)}
                </div>
              </div>

              {/* Order Status Stepper */}
              {renderVisualStepper(singleOrderResult.status)}

              {/* Info details */}
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <p><span className="text-gray-400 font-bold">تاريخ الطلب:</span> <span className="font-semibold text-slate-800">{formatArabicDate(singleOrderResult.createdAt)}</span></p>
                  <p dir="ltr" className="text-right"><span dir="rtl" className="text-gray-400 font-bold">اسم المشتري:</span> <span className="font-semibold text-slate-800">{singleOrderResult.customerName}</span></p>
                  <p><span className="text-gray-400 font-bold">رقم تواصل العميل:</span> <span className="font-semibold font-mono text-slate-800">{singleOrderResult.customerPhone}</span></p>
                  <p><span className="text-gray-400 font-bold">المجموع الإجمالي:</span> <span className="font-semibold font-mono text-indigo-600 font-black">{singleOrderResult.total.toFixed(2)} د.ب</span></p>
                </div>

                {/* Products list detail */}
                <div className="bg-[#f8fafc] rounded-xl p-3 border border-slate-200/50 space-y-2 mt-2">
                  <p className="text-[10px] text-slate-400 font-bold">محتوى الاشتراك المطلوب:</p>
                  {singleOrderResult.products.map((p, idx) => (
                    <div key={idx} className="flex justify-between items-center text-[11px] font-semibold">
                      <span className="text-slate-800">{p.name} <span className="text-gray-400 text-[10px]">(x{p.quantity})</span></span>
                      <span className="font-mono text-slate-600">{(p.price * p.quantity).toFixed(2)} د.ب</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* WhatsApp direct help for verification */}
              <div className="border-t border-slate-100 pt-4 text-center">
                <p className="text-[10px] text-gray-400 font-bold mb-2">هل تريد تسريع التوصيل الآن أو لديك استفسار؟</p>
                <a
                  href={`https://wa.me/97337944904?text=${encodeURIComponent(`مرحباً متجر العريبي، أرغب في الاستفسار عن حالة طلبي ذو الرقم: ${singleOrderResult.id} وتأكيد تفعيله.`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-500 text-white font-bold py-2 px-5 rounded-full text-[11px] transition-all hover:shadow-lg"
                >
                  <Phone size={13} className="fill-white stroke-none" />
                  <span>تواصل تأكيد عبر الواتساب (37944904)</span>
                </a>
              </div>
            </div>
          )}

          {/* Result 2: Showing track list orders from email */}
          {searched && !isLoading && activeSearchType === 'email' && emailOrdersResult.length > 0 && (
            <div className="space-y-4 animate-fade-in">
              <p className="text-[10px] text-gray-400 font-bold">تم العثور على ({emailOrdersResult.length}) طلبات شراء مسجلة لبريدك الإلكتروني:</p>
              
              <div className="space-y-3 max-h-[350px] overflow-y-auto">
                {emailOrdersResult.map(order => (
                  <div key={order.id} className="bg-[#f8fafc] border border-slate-200/60 rounded-2xl p-4 space-y-3.5 text-xs">
                    <div className="flex justify-between items-center border-b border-slate-200/50 pb-2">
                      <div className="space-y-0.5">
                        <span className="text-[9px] text-gray-400 font-bold block">رقم وتاريخ الطلب:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 font-mono text-[11px]">{order.id}</span>
                          <span className="text-[10px] text-gray-400">{formatArabicDate(order.createdAt).split('في')[0]}</span>
                        </div>
                      </div>
                      <div>
                        {renderStatusBadge(order.status)}
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-[11px]">
                      <div>
                        <span className="text-gray-400">الاشتراكات المطلوب تفعيلها: </span>
                        <span className="font-bold text-slate-800">
                          {order.products.map(p => `${p.name} (${p.quantity}x)`).join('، ')}
                        </span>
                      </div>
                      <div className="text-left font-mono font-bold text-indigo-600">
                        {order.total.toFixed(2)} د.ب
                      </div>
                    </div>

                    {/* Simple stepper inline or check details trigger */}
                    {order.status === 'processing' && (
                      <p className="text-[9.5px] bg-amber-50 border border-amber-100 text-amber-600 p-2 rounded-xl text-center font-bold">
                        ⏳ جاري مطابقة كود التحويل المالي واستخراج حسابك الرقمي الجديد...
                      </p>
                    )}

                    {order.status === 'completed' && (
                      <p className="text-[9.5px] bg-green-50 border border-green-100 text-green-600 p-2 rounded-xl text-center font-bold">
                        ✓ تم استكمال الدفع والتوصيل بنجاح! راجع بريدك وقنوات التواصل لتفعيل حسابك.
                      </p>
                    )}

                    {/* Track single request helper */}
                    <div className="flex items-center justify-end gap-2 text-[10px]">
                      <button
                        onClick={() => {
                          setOrderIdInput(order.id);
                          setActiveSearchType('id');
                          setSingleOrderResult(order);
                          setSearched(true);
                          setErrorMessage('');
                        }}
                        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black px-3 py-1.5 rounded-lg transition-all"
                      >
                        عرض تفاصيل كود التفعيل ومسار التتبع
                      </button>
                      
                      <a
                        href={`https://wa.me/97337944904?text=${encodeURIComponent(`أهلاً متجر العريبي، استفسر عن تفعيل طلبي ذو الرقم: ${order.id}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-slate-200/60 hover:bg-slate-200 text-gray-650 p-1.5 rounded-lg transition-all"
                        title="تواصل سريع بخصوص هذا الطلب"
                      >
                        <Phone size={12} className="text-green-600" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Helpful Support text inside modal */}
          <div className="bg-indigo-50/40 border border-indigo-100/50 rounded-2xl p-4.5 text-xs text-indigo-850 flex items-start gap-2 leading-relaxed">
            <span className="text-indigo-600 text-lg">💡</span>
            <div>
              <p className="font-bold">ملاحظات تفعيل الاشتراكات الرقمية:</p>
              <p className="text-[10px] text-gray-500 mt-1">
                تستغرق المراجعة اليدوية والآلية للحسابات ما يقرب من 5 إلى 15 دقيقة بعد إرسال طلب الشراء وإيصال التحويل عبر BenefitPay البحرين. ستتلقى تفاصيل حسابات التفعيل وباسورد الفولدرات على الإيميل المدخل أو عبر رقم هاتفك مباشرة.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
