/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, CheckCircle, CreditCard, Upload, Loader2, ArrowLeft, Send, PhoneCall, Copy, Check } from 'lucide-react';
import { CartItem } from './CartDrawer';
import { StoreUser } from './AuthModal';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  discountCode: string;
  discountPercentage: number;
  total: number;
  currentUser: StoreUser | null;
  onOrderSuccess: () => void;
}

export default function CheckoutModal({
  isOpen,
  onClose,
  cart,
  discountCode,
  discountPercentage,
  total,
  currentUser,
  onOrderSuccess
}: CheckoutModalProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [receipt, setReceipt] = useState<string>('');
  const [receiptName, setReceiptName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderComplete, setOrderComplete] = useState<any>(null);
  const [formError, setFormError] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [isIbanCopied, setIsIbanCopied] = useState(false);

  const handleCopyIban = () => {
    try {
      navigator.clipboard.writeText("BH11ABCO91002015467552");
      setIsIbanCopied(true);
      setTimeout(() => setIsIbanCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const handleCopyOrderId = () => {
    if (!orderComplete || !orderComplete.id) return;
    try {
      navigator.clipboard.writeText(orderComplete.id);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  // Auto-populate from Google Login if present
  useEffect(() => {
    if (currentUser) {
      if (!fullName) setFullName(currentUser.name);
    }
  }, [currentUser]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setFormError('حجم الصورة كبير جداً، يرجى اختيار ملف أقل من 10 ميجابايت');
        return;
      }
      setReceiptName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceipt(reader.result as string);
        setFormError('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!fullName.trim() || !phone.trim()) {
      setFormError('الرجاء إدخال الاسم الثلاثي ورقم الهاتف أولاً');
      return;
    }

    if (!currentUser) {
      setFormError('يرجى تسجيل الدخول بحساب Google لحفظ وتأكيد طلبك وتتبع حالته');
      return;
    }

    setIsSubmitting(true);

    const subtotal = cart.reduce((sum, item) => sum + (item.selectedPrice !== undefined ? item.selectedPrice : item.product.price) * item.quantity, 0);
    const discountAmount = (subtotal * discountPercentage) / 100;

    const orderData = {
      customerEmail: currentUser.email,
      customerName: fullName.trim(),
      customerPhone: phone.trim(),
      products: cart.map(item => ({
        id: item.product.id,
        name: item.selectedOption ? `${item.product.name} (${item.selectedOption})` : item.product.name,
        price: item.selectedPrice !== undefined ? item.selectedPrice : item.product.price,
        quantity: item.quantity,
        selectedOption: item.selectedOption,
        selectedPrice: item.selectedPrice
      })),
      subtotal,
      discountCode,
      discountAmount,
      total,
      receiptImage: receipt
    };

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(orderData)
      });

      if (response.ok) {
        const order = await response.json();
        setOrderComplete(order);
        onOrderSuccess();
      } else {
        const errData = await response.json();
        setFormError(errData.error || 'فشل في إرسال طلب الشراء. يرجى المحاولة مرة أخرى.');
      }
    } catch (err) {
      console.error('Error submitting order', err);
      setFormError('حدث خطأ في الاتصال بالخادم. يرجى التأكد من تشغيل السيرفر وبوابات الدفع.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppNotify = () => {
    if (!orderComplete) return;
    
    const itemsList = orderComplete.products && orderComplete.products.length > 0
      ? orderComplete.products.map((p: any) => `- ${p.name} (العدد: ${p.quantity})`).join('\n')
      : '';
    
    const text = `مرحباً Aloraibi.Store، لقد قمت بإتمام طلب شراء ودفع عبر بنفت باي!
    
تفاصيل الطلب الخاص بي:
- رقم الطلب: ${orderComplete.id}
- الاسم الكامل: ${orderComplete.customerName}
- رقم الهاتف: ${orderComplete.customerPhone}
- البريد الإلكتروني: ${orderComplete.customerEmail}
- الاشتراكات المطلوبة:
${itemsList}
- المجموع الكلي: ${orderComplete.total.toFixed(2)} د.ب

* يرجى تفعيل اشتراكي في أسرع وقت ممكن. شكراً لكم!`;

    const encodedText = encodeURIComponent(text);
    window.open(`https://wa.me/97337944904?text=${encodedText}`, '_blank');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto">
      <div 
        className="relative w-full max-w-lg bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-2xl my-8 text-right text-slate-800 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="text-indigo-600" size={16} />
            <span>بوابة إتمام الدفع (بنفت باي BenefitPay)</span>
          </h3>
          {!orderComplete && (
            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 bg-slate-200/50 hover:bg-slate-200 p-2 rounded-xl transition-all"
              id="btn-checkout-close"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {orderComplete ? (
          /* Success Screen */
          <div className="p-6 md:p-8 text-center space-y-6">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-green-50 text-green-600 rounded-full flex items-center justify-center animate-bounce border border-green-100">
                <CheckCircle size={44} />
              </div>
            </div>
            
            <div className="space-y-4">
              <h4 className="text-lg font-black text-slate-905">تم استلام طلبك ودفعك بنجاح! 🎉</h4>
              
              <div 
                onClick={handleCopyOrderId}
                className="inline-flex items-center gap-2 bg-indigo-50/50 hover:bg-indigo-100/60 border border-indigo-100 rounded-2xl px-4 py-2.5 mx-auto select-all cursor-pointer group transition-all text-xs active:scale-[0.98]"
                title="اضغط لنسخ رقم الطلب"
              >
                <span className="font-bold text-slate-600">رقم طلبك للتتبع:</span>
                <span className="font-mono font-black text-sm text-indigo-700 tracking-wider bg-white px-2 py-0.5 rounded-lg border border-indigo-200">{orderComplete.id}</span>
                {isCopied ? (
                  <Check size={14} className="text-emerald-600" />
                ) : (
                  <Copy size={13} className="text-indigo-500 group-hover:scale-110 transition-transform" />
                )}
                <span className="text-[10px] font-bold text-indigo-600 text-right">
                  {isCopied ? 'تم النسخ!' : 'إضغط للنسخ'}
                </span>
              </div>

              <p className="text-[11px] text-amber-600 font-black">
                ⚠️ برجاء نسخ وحفظ رقم الطلب هذا لمتابعة وتتبع حالة تفعيل اشتراكك في أي وقت!
              </p>

              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                شكراً لتسوقك معنا في <span className="text-slate-900 font-bold">Aloraibi.Store</span>. تم حفظ طلبك وإرسال إشعار فوري إلى فريق الدعم الفني، وسنقوم بتفعيل اشتراكك وتوصيله إليك بأقصر وقت ممكن (عادة خلال دقائق معدودة)!
              </p>
            </div>

            {/* Financial Reciept Info Card */}
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-xs text-slate-600 space-y-2 max-w-sm mx-auto">
              <div className="flex justify-between">
                <span>اسم المشترك:</span>
                <span className="font-bold text-slate-900">{orderComplete.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span>المبلغ الكلي المدفوع:</span>
                <span className="font-bold text-indigo-600 font-mono">{orderComplete.total.toFixed(2)} د.ب</span>
              </div>
              <div className="flex justify-between">
                <span>طريقة الدفع المؤكدة:</span>
                <span className="text-amber-600 font-bold">BenefitPay</span>
              </div>
            </div>

            {/* Quick action buttons */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleWhatsAppNotify}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 shadow-green-100"
                id="btn-whatsapp-order-notify"
              >
                <Send size={14} />
                <span>أرسل تذكرة التفعيل عبر واتساب</span>
              </button>
              
              <button
                onClick={onClose}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 px-4 rounded-xl text-xs transition-all active:scale-95"
                id="btn-checkout-done"
              >
                العودة إلى المتجر
              </button>
            </div>
          </div>
        ) : (
          /* Form payment template screen */
          <form onSubmit={handleSubmitOrder} className="p-6 md:p-8 space-y-5">
            
            {/* Step 1: Account / User Info */}
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4.5 space-y-4">
              <h4 className="text-xs font-bold text-indigo-600 border-b border-slate-200/60 pb-2">1. بيانات المشترك وتوصيل الخدمة</h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-500 block">الاسم الثلاثي الكامل:</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="علي نجيب البستكي"
                    className="w-full bg-white border border-slate-200 focus:border-indigo-600 text-slate-800 rounded-xl py-2 px-3 text-xs outline-none transition-all placeholder-slate-400 font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-500 block">رقم الهاتف التواصل (البحرين):</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="37944904"
                    className="w-full bg-white border border-slate-200 focus:border-indigo-600 text-slate-800 rounded-xl py-2 px-3 text-xs outline-none transition-all font-mono text-left dir-ltr placeholder-slate-400 font-medium"
                  />
                </div>
              </div>

              {!currentUser && (
                <p className="text-[10px] text-red-500 font-bold leading-relaxed mt-1">
                  💡 تنبيه: يرجى تسجيل الدخول بحساب قوقل أولاً (أعلى الصفحة) لربط الفاتور والاشتراكات.
                </p>
              )}
            </div>

            {/* Step 2: Payment details instructions */}
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4.5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <h4 className="text-xs font-bold text-indigo-600">2. بوابة الدفع السريع BenefitPay</h4>
                <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">IBAN Bahrain</span>
              </div>

              <div className="space-y-2 text-right">
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  الرجاء فتح تطبيق <span className="text-red-500 font-bold">بنفت باي (BenefitPay)</span> وإرسال/تحويل المبلغ المستحق يدوياً وتلقائياً لحسابنا البنكي، أو نسخ الآيبان أدناه:
                </p>

                {/* Direct IBAN indicator */}
                <div 
                  onClick={handleCopyIban}
                  className="bg-white border hover:border-indigo-300 border-slate-250/60 rounded-xl p-3 flex flex-col md:flex-row items-center justify-between gap-2 shadow-sm cursor-pointer hover:bg-slate-50/50 transition-all group active:scale-[0.99]"
                  title="اضغط لنسخ رقم الآيبان"
                >
                  <span className="text-[10px] text-slate-500 font-bold flex items-center gap-1">
                    <span>رقم حساب الآيبان (IBAN):</span>
                  </span>
                  <div className="flex items-center gap-2 select-all">
                    <span className="font-mono text-xs text-indigo-600 font-black tracking-wider bg-slate-50 px-2 py-1 rounded-lg border border-slate-100 group-hover:border-indigo-200 transition-colors">
                      BH11ABCO91002015467552
                    </span>
                    <button
                      type="button"
                      className="bg-indigo-50 text-indigo-600 p-1.5 rounded-lg border border-indigo-100 hover:bg-indigo-100 transition-all flex items-center justify-center"
                    >
                      {isIbanCopied ? (
                        <Check size={14} className="text-emerald-600 animate-bounce" />
                      ) : (
                        <Copy size={13} className="text-indigo-500 group-hover:scale-110 transition-transform" />
                      )}
                    </button>
                    <span className="text-[10px] font-bold text-indigo-600 min-w-[55px] text-center">
                      {isIbanCopied ? 'تم النسخ!' : 'إضغط للنسخ'}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center bg-white border border-slate-250/60 rounded-xl px-4 py-2 text-xs shadow-sm">
                  <span className="text-slate-500 font-bold">المبلغ المستحق للدفع:</span>
                  <span className="font-mono font-black text-green-600 text-sm">{total.toFixed(2)} د.ب</span>
                </div>
              </div>

              {/* Upload Screenshot Voucher Section */}
              <div className="space-y-1.5 pt-1.5">
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5 justify-end">
                  <span>إرفاق لقطة شاشة إيصال الدفع (اختياري/مسرع):</span>
                </label>
                <div className="relative border border-dashed border-slate-250 hover:border-indigo-600 rounded-xl p-3.5 bg-white text-center cursor-pointer transition-all shadow-sm">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center justify-center gap-1.5 text-slate-400 pointer-events-none">
                    <Upload size={16} className="text-indigo-600" />
                    <span className="text-[10px] font-bold text-slate-700">
                      {receiptName ? receiptName : 'اضغط لاختيار صورة إيصال التحويل من جهازك'}
                    </span>
                    <span className="text-[8px] text-slate-500">يقبل لقطات الشاشة بجميع الأحجام</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Error notifications */}
            {formError && (
              <p className="text-[11px] text-red-500 font-bold text-center leading-snug">{formError}</p>
            )}

            {/* Footer Buttons */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition-all active:scale-[0.98]"
              >
                تحديث السلة
              </button>
              
              <button
                type="submit"
                disabled={isSubmitting || !currentUser}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all focus:ring-1 focus:ring-indigo-600"
                id="btn-confirm-payment-submit"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>جاري معالجة التحويل...</span>
                  </>
                ) : (
                  <>
                    <span>لقد تم الدفع - إرسال الطلب</span>
                  </>
                )}
              </button>
            </div>
            
            <p className="text-[9px] text-indigo-600 text-center select-none font-bold">🛡️ معاملات دفع آمنة مشفرة بالكامل 100% لخوادم البحرين الوطنية.</p>
          </form>
        )}
      </div>
    </div>
  );
}
