# Business Manager - GST Billing & Inventory System

A comprehensive full-stack business management and billing web application inspired by the Vyapar App. Built with React.js, Tailwind CSS, and Supabase for secure, multi-tenant business operations.

## Features

### Dashboard
- Real-time business metrics display
- Total sales tracking
- Current stock value calculation
- Low stock alerts for products below 10 units
- Visual indicators and statistics

### Inventory Management
- Add, edit, and delete products
- Track product details:
  - Product Name
  - SKU (Stock Keeping Unit)
  - Stock Quantity
  - Purchase Price
  - Sale Price
  - GST Percentage (default 18%)
- Search and filter products
- Low stock warnings
- Real-time stock updates

### Billing & Invoicing System
- Select products from inventory
- Automatic GST calculation using formula: Total = Σ(Price × Qty) + GST Amount
- Add multiple items to invoice
- Real-time subtotal and total calculation
- Generate downloadable invoice files
- Automatic stock reduction on invoice creation
- Invoice number generation

### Customer Ledger
- Add and manage customers
- Track customer information (name, email, phone, address)
- View customer invoice history
- Search and filter customers
- Track sales and receivables per customer

### Security Features
- Email/password authentication
- User-specific data isolation (multi-tenant)
- Row Level Security (RLS) policies
- Secure database access
- Protected routes

## Technology Stack

- **Frontend:** React.js with TypeScript
- **Styling:** Tailwind CSS
- **Backend:** Supabase (PostgreSQL)
- **Authentication:** Supabase Auth
- **Icons:** Lucide React
- **Build Tool:** Vite

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Supabase account

### Installation

1. Clone or download this project

2. Install dependencies:
```bash
npm install
```

3. Set up Supabase:
   - Go to [https://supabase.com](https://supabase.com)
   - Create a new project
   - Wait for the database to be provisioned

4. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Get your Supabase credentials:
     - Go to Project Settings > API
     - Copy the Project URL and Anon Key
   - Update `.env` file:
```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

5. The database schema has been automatically created with all necessary tables and security policies.

### Running the Application

Development mode:
```bash
npm run dev
```

Build for production:
```bash
npm run build
```

Preview production build:
```bash
npm run preview
```

## Usage Guide

### First Time Setup

1. **Create an Account**
   - Open the application
   - Click "Sign Up"
   - Enter your email and password
   - Click "Create Account"

2. **Sign In**
   - Enter your credentials
   - Click "Sign In"

3. **Add Products to Inventory**
   - Navigate to "Inventory" from the sidebar
   - Click "Add Product"
   - Fill in product details
   - Click "Add Product" to save

4. **Add Customers**
   - Navigate to "Customers"
   - Click "Add Customer"
   - Fill in customer information
   - Click "Add Customer" to save

5. **Create an Invoice**
   - Navigate to "Billing"
   - Select a customer
   - Add products to the invoice
   - Review the GST calculation
   - Click "Save Invoice"
   - Optionally download the invoice

6. **Monitor Your Business**
   - Return to "Dashboard" to see:
     - Total sales
     - Stock value
     - Low stock alerts
     - Business overview

## Database Schema

The application uses four main tables:

### Products
- Stores inventory items with pricing and GST information
- Tracks stock quantities
- Links to user account for multi-tenant support

### Customers
- Stores customer contact information
- Links to user account for data isolation

### Invoices
- Stores invoice headers with totals and payment status
- Links to customers and users

### Invoice Items
- Stores individual line items for each invoice
- Captures product snapshots at time of sale
- Calculates GST per item

## Security

- All data is user-specific and isolated
- Row Level Security (RLS) ensures users can only access their own data
- Authentication required for all operations
- Secure password storage through Supabase Auth

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── Layout.tsx      # Main layout with sidebar
│   └── ProtectedRoute.tsx  # Authentication wrapper
├── contexts/           # React contexts
│   └── AuthContext.tsx # Authentication state management
├── pages/             # Main application pages
│   ├── Dashboard.tsx  # Business metrics dashboard
│   ├── Inventory.tsx  # Product management
│   ├── Billing.tsx    # Invoice creation
│   ├── Customers.tsx  # Customer management
│   └── Login.tsx      # Authentication page
├── lib/               # Utility libraries
│   └── supabase.ts    # Supabase client configuration
├── App.tsx            # Main app component
└── main.tsx           # Application entry point
```

## Support

For issues or questions, please check:
- Supabase documentation: [https://supabase.com/docs](https://supabase.com/docs)
- React documentation: [https://react.dev](https://react.dev)
- Tailwind CSS: [https://tailwindcss.com](https://tailwindcss.com)

## License

This project is provided as-is for educational and commercial use.