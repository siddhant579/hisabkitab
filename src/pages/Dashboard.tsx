import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { TrendingUp, Package, AlertTriangle, DollarSign } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

// ─── Types ────────────────────────────────────────────────────────────────────
interface DashboardStats {
  totalSales: number;
  stockValue: number;
  lowStockCount: number;
  totalProducts: number;
}

interface MonthlyData {
  month: string;
  sales: number;
}

interface GstData {
  name: string;
  value: number;
}

interface TopProduct {
  name: string;
  revenue: number;
}

interface PaymentStatus {
  name: string;
  value: number;
  color: string;
}

// ─── Helper: Build last-6-months sales array ─────────────────────────────────
function buildMonthlySales(invoices: any[]): MonthlyData[] {
  const months: MonthlyData[] = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = d.toLocaleString('default', { month: 'short', year: '2-digit' });
    const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

    const sales = invoices
      .filter((inv) => inv.invoice_date?.startsWith(monthStr))
      .reduce((sum: number, inv: any) => sum + Number(inv.total_amount), 0);

    months.push({ month: label, sales: parseFloat(sales.toFixed(2)) });
  }
  return months;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  // existing stats
  const [stats, setStats] = useState<DashboardStats>({
    totalSales: 0,
    stockValue: 0,
    lowStockCount: 0,
    totalProducts: 0,
  });
  const [lowStockProducts, setLowStockProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // NEW chart states
  const [monthlySalesData, setMonthlySalesData] = useState<MonthlyData[]>([]);
  const [gstData, setGstData] = useState<GstData[]>([]);
  const [topProductsData, setTopProductsData] = useState<TopProduct[]>([]);
  const [paymentStatusData, setPaymentStatusData] = useState<PaymentStatus[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // ── Fetch invoices (expanded fields) ──────────────────────────────────
      const { data: invoices } = await supabase
        .from('invoices')
        .select(
          'total_amount, subtotal, gst_amount, payment_status, invoice_date, invoice_number'
        )
        .order('invoice_date', { ascending: true });

      // ── Fetch invoice items for top-products chart ────────────────────────
      const { data: invoiceItems } = await supabase
        .from('invoice_items')
        .select('product_name, total_amount');

      // ── Fetch products ────────────────────────────────────────────────────
      const { data: products } = await supabase.from('products').select('*');

      // ── Existing stats ────────────────────────────────────────────────────
      const totalSales =
        invoices?.reduce((sum, inv) => sum + Number(inv.total_amount), 0) || 0;

      const stockValue =
        products?.reduce(
          (sum, p) => sum + Number(p.sale_price) * p.stock_quantity,
          0
        ) || 0;

      const lowStock = products?.filter((p) => p.stock_quantity < 10) || [];

      setStats({
        totalSales,
        stockValue,
        lowStockCount: lowStock.length,
        totalProducts: products?.length || 0,
      });
      setLowStockProducts(lowStock.slice(0, 5));

      // ── Monthly Sales ─────────────────────────────────────────────────────
      setMonthlySalesData(buildMonthlySales(invoices || []));

      // ── GST Breakdown ─────────────────────────────────────────────────────
      const totalSubtotal =
        invoices?.reduce((sum, inv) => sum + Number(inv.subtotal), 0) || 0;
      const totalGST =
        invoices?.reduce((sum, inv) => sum + Number(inv.gst_amount), 0) || 0;
      setGstData([
        { name: 'Base Amount', value: parseFloat(totalSubtotal.toFixed(2)) },
        { name: 'GST Collected', value: parseFloat(totalGST.toFixed(2)) },
      ]);

      // ── Top Products by Revenue ───────────────────────────────────────────
      const productMap: Record<string, number> = {};
      invoiceItems?.forEach((item) => {
        productMap[item.product_name] =
          (productMap[item.product_name] || 0) + Number(item.total_amount);
      });
      const topProducts = Object.entries(productMap)
        .map(([name, revenue]) => ({ name, revenue: parseFloat(revenue.toFixed(2)) }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
      setTopProductsData(topProducts);

      // ── Payment Status ────────────────────────────────────────────────────
      const statusCount = { paid: 0, pending: 0, partial: 0 };
      invoices?.forEach((inv) => {
        const s = inv.payment_status as keyof typeof statusCount;
        if (s in statusCount) statusCount[s]++;
      });
      setPaymentStatusData([
        { name: 'Paid', value: statusCount.paid, color: '#22c55e' },
        { name: 'Pending', value: statusCount.pending, color: '#f97316' },
        { name: 'Partial', value: statusCount.partial, color: '#3b82f6' },
      ]);

      // ── Recent Invoices ───────────────────────────────────────────────────
      const recent = [...(invoices || [])]
        .sort(
          (a, b) =>
            new Date(b.invoice_date).getTime() - new Date(a.invoice_date).getTime()
        )
        .slice(0, 5);
      setRecentInvoices(recent);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  // ── Stat cards config ─────────────────────────────────────────────────────
  const statCards = [
    {
      title: 'Total Sales',
      value: `₹${stats.totalSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      icon: DollarSign,
      color: 'bg-green-500',
    },
    {
      title: 'Stock Value',
      value: `₹${stats.stockValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      icon: TrendingUp,
      color: 'bg-blue-500',
    },
    {
      title: 'Total Products',
      value: stats.totalProducts,
      icon: Package,
      color: 'bg-purple-500',
    },
    {
      title: 'Low Stock Alerts',
      value: stats.lowStockCount,
      icon: AlertTriangle,
      color: 'bg-orange-500',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Welcome to your business overview</p>
      </div>

      {/* ── Stat Cards ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              className="bg-white rounded-xl shadow-sm p-6 border border-gray-200"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">{stat.value}</p>
                </div>
                <div
                  className={`${stat.color} w-12 h-12 rounded-lg flex items-center justify-center`}
                >
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Monthly Sales Bar Chart ───────────────────────────────────────── */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-1">Monthly Sales</h2>
        <p className="text-gray-500 text-sm mb-6">Revenue over the last 6 months</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthlySalesData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis
              tick={{ fontSize: 12 }}
              tickFormatter={(v) => `₹${v}`}
              width={70}
            />
            <Tooltip
              formatter={(value: number) => [
                `₹${value.toLocaleString('en-IN')}`,
                'Sales',
              ]}
            />
            <Bar dataKey="sales" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── GST Breakdown + Payment Status (2-col grid) ───────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* GST Pie */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-1">GST Breakdown</h2>
          <p className="text-gray-500 text-sm mb-4">Base amount vs GST collected</p>
          {gstData.every((d) => d.value === 0) ? (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
              No invoice data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={gstData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={4}
                  dataKey="value"
                >
                  <Cell fill="#3b82f6" />
                  <Cell fill="#f97316" />
                </Pie>
                <Tooltip
                  formatter={(value: number) =>
                    `₹${value.toLocaleString('en-IN')}`
                  }
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Payment Status Pie */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-1">Payment Status</h2>
          <p className="text-gray-500 text-sm mb-4">Invoice collection overview</p>
          {paymentStatusData.every((d) => d.value === 0) ? (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
              No invoice data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={paymentStatusData}
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {paymentStatusData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Top Products Horizontal Bar ───────────────────────────────────── */}
      {topProductsData.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-1">
            Top Products by Revenue
          </h2>
          <p className="text-gray-500 text-sm mb-6">Your best-selling products</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={topProductsData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 12 }}
                tickFormatter={(v) => `₹${v}`}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 12 }}
                width={110}
              />
              <Tooltip
                formatter={(value: number) => [
                  `₹${value.toLocaleString('en-IN')}`,
                  'Revenue',
                ]}
              />
              <Bar dataKey="revenue" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── Recent Invoices Table ─────────────────────────────────────────── */}
      {recentInvoices.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">Recent Invoices</h2>
            <p className="text-gray-500 text-sm mt-1">Last 5 invoices created</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-6 py-3 text-gray-500 font-medium">
                    Invoice #
                  </th>
                  <th className="text-left px-6 py-3 text-gray-500 font-medium">
                    Date
                  </th>
                  <th className="text-left px-6 py-3 text-gray-500 font-medium">
                    Amount
                  </th>
                  <th className="text-left px-6 py-3 text-gray-500 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentInvoices.map((inv, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {inv.invoice_number}
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {new Date(inv.invoice_date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-6 py-4 text-gray-900 font-semibold">
                      ₹
                      {Number(inv.total_amount).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium capitalize
                          ${
                            inv.payment_status === 'paid'
                              ? 'bg-green-100 text-green-700'
                              : inv.payment_status === 'partial'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-orange-100 text-orange-700'
                          }`}
                      >
                        {inv.payment_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Low Stock Alert ───────────────────────────────────────────────── */}
      {lowStockProducts.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              <h2 className="text-xl font-bold text-gray-900">Low Stock Alerts</h2>
            </div>
            <p className="text-gray-600 text-sm mt-1">
              Products with less than 10 units in stock
            </p>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {lowStockProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between p-4 bg-orange-50 border border-orange-200 rounded-lg"
                >
                  <div>
                    <p className="font-semibold text-gray-900">
                      {product.product_name}
                    </p>
                    <p className="text-sm text-gray-600">SKU: {product.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Stock Quantity</p>
                    <p className="text-xl font-bold text-orange-600">
                      {product.stock_quantity}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Empty state ───────────────────────────────────────────────────── */}
      {stats.totalProducts === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-8 text-center">
          <Package className="w-16 h-16 text-blue-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">Get Started</h3>
          <p className="text-gray-600">
            Start by adding products to your inventory to begin tracking your business
            metrics.
          </p>
        </div>
      )}
    </div>
  );
}