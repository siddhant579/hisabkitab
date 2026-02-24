import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Trash2, FileText, Download } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface Product {
  id: string;
  product_name: string;
  sku: string;
  sale_price: number;
  gst_percentage: number;
  stock_quantity: number;
}

interface Customer {
  id: string;
  customer_name: string;
  email: string;
  phone: string;
}

interface InvoiceItem {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  gst_percentage: number;
  gst_amount: number;
  total_amount: number;
}

interface SavedInvoice {
  id: string;
  invoice_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  invoice_date: string;
  subtotal: number;
  gst_amount: number;
  total_amount: number;
  items: InvoiceItem[];
}

export default function Billing() {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [lastSavedInvoice, setLastSavedInvoice] = useState<SavedInvoice | null>(null); // 🔴 Store last saved invoice
  const { user } = useAuth();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('*')
        .order('product_name');

      if (productsError) throw productsError;

      const { data: customersData, error: customersError } = await supabase
        .from('customers')
        .select('*')
        .order('customer_name');

      if (customersError) throw customersError;

      setProducts(productsData || []);
      setCustomers(customersData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      alert('Error loading data. Please refresh the page.');
    }
  };

  const addItemToInvoice = () => {
    if (!selectedProduct || quantity <= 0) return;

    const product = products.find((p) => p.id === selectedProduct);
    if (!product) return;

    if (product.stock_quantity < quantity) {
      alert('Insufficient stock for this product');
      return;
    }

    const itemSubtotal = product.sale_price * quantity;
    const gstAmount = (itemSubtotal * product.gst_percentage) / 100;
    const totalAmount = itemSubtotal + gstAmount;

    const newItem: InvoiceItem = {
      product_id: product.id,
      product_name: product.product_name,
      quantity,
      unit_price: product.sale_price,
      gst_percentage: product.gst_percentage,
      gst_amount: gstAmount,
      total_amount: totalAmount,
    };

    setInvoiceItems([...invoiceItems, newItem]);
    setSelectedProduct('');
    setQuantity(1);
  };

  const removeItem = (index: number) => {
    setInvoiceItems(invoiceItems.filter((_, i) => i !== index));
  };

  const calculateTotals = () => {
    const subtotal = invoiceItems.reduce((sum, item) => {
      const itemSubtotal = item.unit_price * item.quantity;
      return sum + itemSubtotal;
    }, 0);

    const gstAmount = invoiceItems.reduce((sum, item) => sum + item.gst_amount, 0);
    const total = subtotal + gstAmount;

    return { subtotal, gstAmount, total };
  };

  const generateInvoiceNumber = () => {
    const date = new Date();
    const timestamp = date.getTime();
    const random = Math.floor(Math.random() * 1000);
    return `INV-${timestamp}-${random}`;
  };

  const saveInvoice = async () => {
    if (!selectedCustomer || invoiceItems.length === 0) {
      alert('Please select a customer and add at least one item');
      return;
    }

    setLoading(true);
    try {
      const { subtotal, gstAmount, total } = calculateTotals();
      const invoiceNumber = generateInvoiceNumber();

      if (!user?.id) {
        alert('User not authenticated. Please log in again.');
        return;
      }

      // Get customer details for later use
      const customer = customers.find(c => c.id === selectedCustomer);

      // 1️⃣ Insert invoice
      const { data: invoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert([
          {
            user_id: user.id,
            customer_id: selectedCustomer,
            customer_name: customer?.customer_name,
            invoice_number: invoiceNumber,
            invoice_date: new Date().toISOString().split('T')[0],
            subtotal,
            gst_amount: gstAmount,
            total_amount: total,
            payment_status: 'pending',
          },
        ])
        .select()
        .single();

      if (invoiceError) throw invoiceError;

      // 2️⃣ Insert invoice items
      const invoiceItemsData = invoiceItems.map((item) => ({
        invoice_id: invoice.id,
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        gst_percentage: item.gst_percentage,
        gst_amount: item.gst_amount,
        total_amount: item.total_amount,
        user_id: user.id,
      }));

      const { error: itemsError } = await supabase
        .from('invoice_items')
        .insert(invoiceItemsData);

      if (itemsError) throw itemsError;

      // 3️⃣ Update stock
      for (const item of invoiceItems) {
        const product = products.find((p) => p.id === item.product_id);
        if (product) {
          const newStock = product.stock_quantity - item.quantity;
          await supabase
            .from('products')
            .update({ stock_quantity: newStock })
            .eq('id', item.product_id);
        }
      }

      // 🔴 Store last saved invoice for download
      const savedInvoice: SavedInvoice = {
        id: invoice.id,
        invoice_number: invoiceNumber,
        customer_name: customer?.customer_name || 'N/A',
        customer_email: customer?.email || 'N/A',
        customer_phone: customer?.phone || 'N/A',
        invoice_date: new Date().toISOString().split('T')[0],
        subtotal,
        gst_amount: gstAmount,
        total_amount: total,
        items: [...invoiceItems],
      };
      
      setLastSavedInvoice(savedInvoice);

      alert('Invoice created successfully!');
      setInvoiceItems([]);
      setSelectedCustomer('');
      fetchData();
    } catch (error: any) {
      console.error('Error saving invoice:', error);
      
      if (error.code === '42501' || error.message?.includes('permission denied')) {
        alert('Permission denied: Please check if you are logged in correctly.');
      } else if (error.code === '23503') {
        alert('Foreign key violation: Please check if customer and products exist.');
      } else if (error.code === '23502') {
        alert('Missing required fields. Please check all data.');
      } else {
        alert('Error creating invoice: ' + (error.message || 'Unknown error'));
      }
    } finally {
      setLoading(false);
    }
  };

  // 🔴 NEW: Download last saved invoice
  const downloadLastInvoice = () => {
    if (!lastSavedInvoice) {
      // Agar koi last saved invoice nahi hai to current items se download karo
      if (invoiceItems.length === 0) {
        alert('No invoice to download. Please create an invoice first.');
        return;
      }
      generatePDFFromCurrent();
    } else {
      generatePDFFromSaved(lastSavedInvoice);
    }
  };

  // 🔴 Generate PDF from current items (before saving)
  const generatePDFFromCurrent = () => {
    const { subtotal, gstAmount, total } = calculateTotals();
    const customer = customers.find((c) => c.id === selectedCustomer);
    const invoiceNumber = generateInvoiceNumber();

    const pdfContent = createPDFContent({
      invoice_number: invoiceNumber,
      customer_name: customer?.customer_name || 'N/A',
      customer_email: customer?.email || 'N/A',
      customer_phone: customer?.phone || 'N/A',
      invoice_date: new Date().toLocaleDateString(),
      subtotal,
      gst_amount: gstAmount,
      total_amount: total,
      items: invoiceItems
    });

    downloadPDF(pdfContent, invoiceNumber);
  };

  // 🔴 Generate PDF from saved invoice
  const generatePDFFromSaved = (invoice: SavedInvoice) => {
    const pdfContent = createPDFContent({
      invoice_number: invoice.invoice_number,
      customer_name: invoice.customer_name,
      customer_email: invoice.customer_email,
      customer_phone: invoice.customer_phone,
      invoice_date: new Date(invoice.invoice_date).toLocaleDateString(),
      subtotal: invoice.subtotal,
      gst_amount: invoice.gst_amount,
      total_amount: invoice.total_amount,
      items: invoice.items
    });

    downloadPDF(pdfContent, invoice.invoice_number);
  };

  // 🔴 Helper function to create PDF content
  const createPDFContent = (data: {
    invoice_number: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    invoice_date: string;
    subtotal: number;
    gst_amount: number;
    total_amount: number;
    items: InvoiceItem[];
  }) => {
    return `
================================
           INVOICE
================================

Invoice Number: ${data.invoice_number}
Date: ${data.invoice_date}

Customer Details:
-----------------
Name: ${data.customer_name}
Email: ${data.customer_email}
Phone: ${data.customer_phone}

================================
           ITEMS
================================

${data.items.map((item, index) => {
  return `${index + 1}. ${item.product_name}
   Quantity: ${item.quantity}
   Unit Price: ₹${item.unit_price.toFixed(2)}
   GST (${item.gst_percentage}%): ₹${item.gst_amount.toFixed(2)}
   Total: ₹${item.total_amount.toFixed(2)}
  `;
}).join('\n')}

================================
          SUMMARY
================================
Subtotal: ₹${data.subtotal.toFixed(2)}
GST Amount: ₹${data.gst_amount.toFixed(2)}
Total Amount: ₹${data.total_amount.toFixed(2)}

================================
Thank you for your business!
================================
    `;
  };

  // 🔴 Helper function to download PDF
  const downloadPDF = (content: string, invoiceNumber: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `invoice-${invoiceNumber}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const { subtotal, gstAmount, total } = calculateTotals();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Billing & Invoicing</h1>
        <p className="text-gray-600 mt-1">Create new invoices and manage billing</p>
      </div>

      {/* 🔴 Show last saved invoice message if exists */}
      {lastSavedInvoice && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-green-800 font-medium">
                Last Invoice: {lastSavedInvoice.invoice_number}
              </p>
              <p className="text-green-600 text-sm">
                Total: ₹{lastSavedInvoice.total_amount.toFixed(2)}
              </p>
            </div>
            <button
              onClick={() => generatePDFFromSaved(lastSavedInvoice)}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download Last Invoice
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Customer Details Section */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Customer Details</h2>
            <select
              value={selectedCustomer}
              onChange={(e) => setSelectedCustomer(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select Customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.customer_name}
                </option>
              ))}
            </select>
          </div>

          {/* Add Products Section */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Add Products</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Product
                </label>
                <select
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Choose a product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.product_name} - ₹{product.sale_price} (Stock: {product.stock_quantity})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Quantity</label>
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  min="1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <button
              onClick={addItemToInvoice}
              className="mt-4 bg-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Add to Invoice
            </button>
          </div>

          {/* Invoice Items Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Invoice Items</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Qty
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Price
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      GST
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Total
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {invoiceItems.map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {item.product_name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">{item.quantity}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        ₹{item.unit_price.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        ₹{item.gst_amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                        ₹{item.total_amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <button
                          onClick={() => removeItem(index)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {invoiceItems.length === 0 && (
                <div className="text-center py-12">
                  <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No items added yet</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary Sidebar */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-4">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Invoice Summary</h2>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-semibold text-gray-900">
                  ₹{subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">GST Amount</span>
                <span className="font-semibold text-gray-900">
                  ₹{gstAmount.toFixed(2)}
                </span>
              </div>
              <div className="border-t border-gray-200 pt-3">
                <div className="flex justify-between">
                  <span className="font-bold text-gray-900">Total Amount</span>
                  <span className="font-bold text-xl text-blue-600">
                    ₹{total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={saveInvoice}
                disabled={loading || invoiceItems.length === 0 || !selectedCustomer}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <FileText className="w-5 h-5" />
                {loading ? 'Saving...' : 'Save Invoice'}
              </button>

              <button
                onClick={downloadLastInvoice}
                disabled={invoiceItems.length === 0 && !lastSavedInvoice}
                className="w-full bg-gray-600 text-white py-3 rounded-lg font-medium hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Download className="w-5 h-5" />
                {lastSavedInvoice ? 'Download Last Invoice' : 'Download Current'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}