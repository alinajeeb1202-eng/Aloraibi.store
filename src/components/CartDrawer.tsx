/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShoppingBag, X, Trash2, Plus, Minus, Tag, ArrowLeft, Loader2, PartyPopper } from 'lucide-react';
import { Product } from '../types';

export interface CartItem {
  product: Product;
  quantity: number;
  selectedOption?: string;
  selectedPrice?: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (productId: string, action: 'add' | 'sub', selectedOption?: string) => void;
  onRemoveFromCart: (productId: string, selectedOption?: string) => void;
  onCheckout: (discountCode: string, discountPercentage: number) => void;
}

export default function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQuantity,
  onRemoveFromCart,
  onCheckout
}: CartDrawerProps) {
  const [couponCode, setCouponCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [appliedCode, setAppliedCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [isValidating, setIsValidating] = useState(false);

  const subtotal = cart.reduce((acc, item) => acc + (item.selectedPrice !== undefined ? item.selectedPrice : item.product.price) * item.quantity, 0);
  const discountAmount = (subtotal * discountPercent) / 100;
  const total = subtotal - discountAmount;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;

    setIsValidating(true);
    setCouponError('');
    try {
      const response = await fetch(`/api/coupons/validate?code=${encodeURIComponent(couponCode.trim())}`);
      const data = await response.json();

      if (data.valid) {
        setDiscountPercent(data.discount);
        setAppliedCode(data.code);
        setCouponError('');
      } else {
        setCouponError(data.error || 'الكوبون غير صالح');
        setDiscountPercent(0);
        setAppliedCode('');
      }
    } catch (err) {
      console.error('Failed to validate coupon', err);
      setCouponError('حدث خطأ أثناء فحص الكوبون. يرجى المحاولة لاحقاً.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponCode('');
    setDiscountPercent(0);
    setAppliedCode('');
    setCouponError('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 overflow-hidden text-slate-800">
      {/* Backdrop overlay */}
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="absolute inset-y-0 left-0 max-w-full flex">
        <div className="w-full sm:w-[448px] bg-white border-r border-slate-100 flex flex-col shadow-2xl h-full animate-slide-in">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2.5">
              <div className="bg-indigo-50 p-2 rounded-xl text-indigo-600">
                <ShoppingBag size={20} />
              </div>
              <div>
                <h2 className="text-md font-bold text-slate-900">سلة المشتريات</h2>
                <p className="text-xs text-slate-400 font-mono leading-none mt-0.5">
                  ({cart.reduce((sum, item) => sum + item.quantity, 0)} تطبيقات اشتراك)
                </p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 bg-slate-200/50 hover:bg-slate-250/60 p-2 rounded-xl transition-all"
              id="btn-cart-close"
            >
              <X size={18} />
            </button>
          </div>

          {/* Cart item list */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4 animate-pulse">
                  <ShoppingBag size={36} />
                </div>
                <h3 className="text-sm font-bold text-slate-800">السلة فارغة تماماً</h3>
                <p className="text-xs text-slate-500 max-w-[240px] mt-2 leading-relaxed">
                  تصفح الاشتراكات الرقمية المتوفرة وأضف أفضل التطبيقات التي ترغب في شرائها.
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div 
                  key={`${item.product.id}-${item.selectedOption || ''}`}
                  className="flex gap-3 bg-white border border-slate-105 hover:border-indigo-200 p-3 rounded-2xl transition-all shadow-sm"
                >
                  {/* Subscription App Icon Display */}
                  <div className="w-14 h-14 bg-indigo-50 border border-indigo-100/50 rounded-xl flex items-center justify-center shrink-0 overflow-hidden">
                    {item.product.image ? (
                      <img 
                        src={item.product.image} 
                        alt={item.product.name} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center font-bold font-mono text-[10px] text-indigo-600 uppercase">
                        {item.product.name.slice(0, 2)}
                      </div>
                    )}
                  </div>

                  {/* Subscription details */}
                  <div className="grow min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center flex-wrap gap-1">
                      <span>{item.product.name}</span>
                      {item.selectedOption && (
                        <span className="text-[9px] font-black bg-indigo-100/60 text-[#4f46e5] px-1.5 py-0.5 rounded">
                          {item.selectedOption}
                        </span>
                      )}
                    </h4>
                    <p className="text-[10px] text-slate-400 mt-0.5">{item.product.category}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-bold text-indigo-600 font-mono">
                        {((item.selectedPrice !== undefined ? item.selectedPrice : item.product.price) * item.quantity).toFixed(2)} د.ب
                      </span>
                      {/* Quantity Controls */}
                      <div className="flex items-center bg-slate-50 border border-slate-200/60 rounded-lg text-xs">
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, 'sub', item.selectedOption)}
                          className="px-2 py-1 text-slate-500 hover:text-slate-850 transition-colors"
                          id={`btn-qty-dec-${item.product.id}`}
                        >
                          <Minus size={11} />
                        </button>
                        <span className="px-2 py-1 text-slate-800 text-xs font-bold font-mono border-x border-slate-250/60">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, 'add', item.selectedOption)}
                          className="px-2 py-1 text-slate-500 hover:text-indigo-600 transition-colors"
                          id={`btn-qty-inc-${item.product.id}`}
                        >
                          <Plus size={11} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Delete Button */}
                  <div className="flex items-start">
                    <button
                      onClick={() => onRemoveFromCart(item.product.id, item.selectedOption)}
                      className="text-slate-400 hover:text-red-500 p-1 bg-slate-50 border border-slate-200/60 rounded-lg transition-colors inline-block"
                      title="احذف من السلة"
                      id={`btn-cart-remove-${item.product.id}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pricing Calculations and Checkout Footer */}
          {cart.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50 p-6 space-y-4">
              {/* Coupon inputs */}
              {appliedCode ? (
                <div className="bg-green-50 border border-green-200/70 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-green-700 font-semibold">
                    <PartyPopper size={14} className="animate-bounce" />
                    <span>تم تطبيق الكود ({appliedCode}) بنجاح! خصم {discountPercent}%</span>
                  </div>
                  <button
                    onClick={handleRemoveCoupon}
                    className="text-slate-400 hover:text-red-500 font-semibold"
                    id="btn-remove-coupon"
                  >
                    حذف
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <div className="relative grow">
                    <Tag className="absolute right-3.5 top-3 text-slate-400" size={13} />
                    <input
                      type="text"
                      placeholder="كود كوبون خصم (مثال: PROMO30)"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="w-full bg-white border border-slate-200 focus:border-indigo-600 focus:bg-white text-slate-800 rounded-xl py-2 px-3 pr-10 text-xs outline-none transition-all font-mono placeholder-slate-400 font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isValidating || !couponCode.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 hover:text-white text-white font-bold px-4 py-2 text-xs rounded-xl transition-all flex items-center gap-1.5 focus:ring-1 focus:ring-indigo-600"
                    id="btn-apply-coupon"
                  >
                    {isValidating ? <Loader2 size={12} className="animate-spin" /> : <span>تطبيق</span>}
                  </button>
                </form>
              )}

              {couponError && (
                <p className="text-[11px] text-red-500 text-right font-medium pr-1">{couponError}</p>
              )}

              {/* Price Details */}
              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex justify-between font-medium">
                  <span>المجموع الفرعي:</span>
                  <span className="font-mono text-slate-800 font-bold">{subtotal.toFixed(2)} د.ب</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-green-600 font-bold">
                    <span>خصم الكوبون ({discountPercent}%):</span>
                    <span className="font-mono animate-pulse">-{discountAmount.toFixed(2)} د.ب</span>
                  </div>
                )}
                <div className="border-t border-slate-200/60 pt-2.5 flex justify-between text-sm font-bold text-slate-900">
                  <span>المجموع الكلي النهائي:</span>
                  <span className="text-indigo-600 font-mono text-base font-black">{total.toFixed(2)} د.ب</span>
                </div>
              </div>

              {/* Checkout CTA */}
              <button
                onClick={() => onCheckout(appliedCode, discountPercent)}
                className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white font-bold py-3.5 rounded-2xl transition-all text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-150 mt-2"
                id="btn-checkout-trigger"
              >
                <span>الذهاب لإتمام الدفع</span>
                <ArrowLeft size={14} className="rtl:rotate-0 ltr:rotate-180" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
