/*
  # Business Management and Billing System Database Schema

  ## Overview
  This migration creates a complete multi-tenant business management system with inventory, 
  billing, and customer management capabilities.

  ## New Tables

  ### 1. `products`
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users) - Multi-tenant isolation
  - `product_name` (text) - Name of the product
  - `sku` (text) - Stock Keeping Unit
  - `stock_quantity` (integer) - Current stock level
  - `purchase_price` (decimal) - Cost price
  - `sale_price` (decimal) - Selling price
  - `gst_percentage` (decimal, default 18) - GST tax rate
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 2. `customers`
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users) - Multi-tenant isolation
  - `customer_name` (text) - Full name
  - `email` (text) - Email address
  - `phone` (text) - Contact number
  - `address` (text) - Physical address
  - `created_at` (timestamptz)

  ### 3. `invoices`
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users) - Multi-tenant isolation
  - `customer_id` (uuid, references customers)
  - `invoice_number` (text) - Unique invoice number
  - `invoice_date` (date)
  - `subtotal` (decimal) - Amount before GST
  - `gst_amount` (decimal) - Total GST
  - `total_amount` (decimal) - Final amount
  - `payment_status` (text) - paid/pending/partial
  - `created_at` (timestamptz)

  ### 4. `invoice_items`
  - `id` (uuid, primary key)
  - `invoice_id` (uuid, references invoices)
  - `product_id` (uuid, references products)
  - `product_name` (text) - Snapshot of product name
  - `quantity` (integer)
  - `unit_price` (decimal)
  - `gst_percentage` (decimal)
  - `gst_amount` (decimal)
  - `total_amount` (decimal)

  ## Security
  - RLS enabled on all tables
  - Users can only access their own data (via user_id check)
  - Separate policies for SELECT, INSERT, UPDATE, and DELETE operations
*/

-- Create products table
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  product_name text NOT NULL,
  sku text NOT NULL,
  stock_quantity integer DEFAULT 0 NOT NULL,
  purchase_price decimal(10,2) NOT NULL,
  sale_price decimal(10,2) NOT NULL,
  gst_percentage decimal(5,2) DEFAULT 18.00 NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create customers table
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  customer_name text NOT NULL,
  email text,
  phone text,
  address text,
  created_at timestamptz DEFAULT now()
);

-- Create invoices table
CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  invoice_date date DEFAULT CURRENT_DATE NOT NULL,
  subtotal decimal(10,2) DEFAULT 0 NOT NULL,
  gst_amount decimal(10,2) DEFAULT 0 NOT NULL,
  total_amount decimal(10,2) DEFAULT 0 NOT NULL,
  payment_status text DEFAULT 'pending' NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create invoice_items table
CREATE TABLE IF NOT EXISTS invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid REFERENCES invoices(id) ON DELETE CASCADE NOT NULL,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  quantity integer NOT NULL,
  unit_price decimal(10,2) NOT NULL,
  gst_percentage decimal(5,2) NOT NULL,
  gst_amount decimal(10,2) NOT NULL,
  total_amount decimal(10,2) NOT NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(user_id, sku);
CREATE INDEX IF NOT EXISTS idx_customers_user_id ON customers(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_user_id ON invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items(invoice_id);

-- Enable Row Level Security
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;

-- RLS Policies for products table
CREATE POLICY "Users can view their own products"
  ON products FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own products"
  ON products FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own products"
  ON products FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own products"
  ON products FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for customers table
CREATE POLICY "Users can view their own customers"
  ON customers FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own customers"
  ON customers FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own customers"
  ON customers FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own customers"
  ON customers FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for invoices table
CREATE POLICY "Users can view their own invoices"
  ON invoices FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own invoices"
  ON invoices FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own invoices"
  ON invoices FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own invoices"
  ON invoices FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for invoice_items table
CREATE POLICY "Users can view invoice items for their invoices"
  ON invoice_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM invoices
      WHERE invoices.id = invoice_items.invoice_id
      AND invoices.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert invoice items for their invoices"
  ON invoice_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM invoices
      WHERE invoices.id = invoice_items.invoice_id
      AND invoices.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update invoice items for their invoices"
  ON invoice_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM invoices
      WHERE invoices.id = invoice_items.invoice_id
      AND invoices.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM invoices
      WHERE invoices.id = invoice_items.invoice_id
      AND invoices.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete invoice items for their invoices"
  ON invoice_items FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM invoices
      WHERE invoices.id = invoice_items.invoice_id
      AND invoices.user_id = auth.uid()
    )
  );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for products table
CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();


CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(user_id, invoice_date);
CREATE INDEX IF NOT EXISTS idx_invoice_items_product_name ON invoice_items(product_name);