/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number; // in BHD
  category: string;
  image: string; // base64 string
  features: string[];
  priceOptions?: { label: string; price: number }[];
}

export interface Coupon {
  id: string;
  code: string;
  discount: number; // percentage, e.g., 30 for 30%
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  products: OrderItem[];
  subtotal: number;
  discountCode: string;
  discountAmount: number;
  total: number;
  paymentMethod: 'BenefitPay';
  iban: string;
  status: 'pending' | 'processing' | 'completed' | 'cancelled'; // 'إنتظار الدفع' | 'قيد المراجعة' | 'مكتمل' | 'ملغي'
  createdAt: string;
  receiptImage?: string; // base64 file upload for payment voucher
}

export interface SalesStat {
  month: string;
  revenue: number;
  ordersCount: number;
}

export interface AdminStats {
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  monthlyStats: SalesStat[];
  yearlyStats: { year: string; revenue: number; ordersCount: number }[];
  recentOrders: Order[];
}
