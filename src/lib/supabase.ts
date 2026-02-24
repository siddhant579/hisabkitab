import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  products: {
    id: string;
    user_id: string;
    product_name: string;
    sku: string;
    stock_quantity: number;
    purchase_price: number;
    sale_price: number;
    gst_percentage: number;
    created_at: string;
    updated_at: string;
  };
  customers: {
    id: string;
    user_id: string;
    customer_name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    created_at: string;
  };
  invoices: {
    id: string;
    user_id: string;
    customer_id: string | null;
    invoice_number: string;
    invoice_date: string;
    subtotal: number;
    gst_amount: number;
    total_amount: number;
    payment_status: string;
    created_at: string;
  };
  invoice_items: {
    id: string;
    invoice_id: string;
    product_id: string | null;
    product_name: string;
    quantity: number;
    unit_price: number;
    gst_percentage: number;
    gst_amount: number;
    total_amount: number;
  };
};