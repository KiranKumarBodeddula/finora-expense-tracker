import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Barcode,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleDollarSign,
  Download,
  FileImage,
  Package,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
  Users,
  X
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { formatDate, formatMoney } from "../utils/financeStorage";
import {
  loadBusinessData,
  recordBusinessExpense,
  recordCustomerPayment,
  recordPurchase,
  recordSale,
  recordSaleReturn,
  recordSupplierPayment,
  saveBusinessData
} from "../utils/businessStorage";
import "./Business.css";

const todayKey = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

function getInitialData() {
  try {
    return { data: loadBusinessData(), error: "" };
  } catch (error) {
    return { data: null, error: error.message };
  }
}

function recordNet(sale) {
  return Number(sale.total) - Number(sale.returnedTotal || 0);
}

function getSaleCost(sale) {
  return Number(sale.netProductCost ?? sale.productCost) || 0;
}

function getCustomerBalance(data, customerId) {
  return data.sales
    .filter((sale) => sale.customerId === customerId)
    .reduce((sum, sale) => sum + Number(sale.customerCredit || 0), 0);
}

function getSupplierBalance(data, supplierId) {
  return data.purchases
    .filter((purchase) => purchase.supplierId === supplierId)
    .reduce((sum, purchase) => sum + Number(purchase.outstanding || 0), 0);
}

function BusinessModal({ title, subtitle, onClose, children }) {
  return (
    <div className="business-modal-overlay" onMouseDown={onClose}>
      <section
        className="business-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="business-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="business-modal-header">
          <div>
            <span className="product-eyebrow">SHOP WORKSPACE</span>
            <h2 id="business-modal-title">{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        </header>
        {children}
      </section>
    </div>
  );
}

function AttachmentField({ value, onChange }) {
  const [error, setError] = useState("");
  const [rotation, setRotation] = useState(value?.rotation || 0);
  const [zoom, setZoom] = useState(value?.zoom || 1);

  const selectFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a PDF, JPEG, PNG, or WebP document.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Attachments are limited to 2 MB in this browser-only workspace.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setError("The selected document could not be read.");
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("The selected document could not be read.");
        return;
      }
      const attachment = {
        name: file.name,
        type: file.type,
        data: reader.result,
        rotation: 0,
        zoom: 1
      };
      setRotation(0);
      setZoom(1);
      onChange(attachment);
      setError("");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const updateView = (nextRotation, nextZoom) => {
    setRotation(nextRotation);
    setZoom(nextZoom);
    if (value) onChange({ ...value, rotation: nextRotation, zoom: nextZoom });
  };

  return (
    <div className="business-attachment">
      <label className="business-field-label" htmlFor="business-attachment-input">Document attachment (optional)</label>
      <input id="business-attachment-input" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={selectFile} />
      <p className="business-field-hint">Attach a receipt or invoice for reference. Text extraction, OCR, cloud backup, and payment processing are not connected; review and enter details manually.</p>
      {value && (
        <div className="business-attachment-preview">
          <div className="business-attachment-preview-frame">
            {value.type === "application/pdf"
              ? <iframe title={`Preview of ${value.name}`} src={value.data} />
              : <img src={value.data} alt={`Preview of ${value.name}`} style={{ transform: `rotate(${rotation}deg) scale(${zoom})` }} />}
          </div>
          <div className="business-attachment-controls">
            <strong><FileImage size={14} /> {value.name}</strong>
            {value.type !== "application/pdf" && (
              <>
                <button type="button" className="button-secondary button-small" onClick={() => updateView((rotation + 90) % 360, zoom)}>Rotate</button>
                <label>Frame
                  <input aria-label="Adjust preview crop" type="range" min="1" max="2" step="0.05" value={zoom} onChange={(event) => updateView(rotation, Number(event.target.value))} />
                </label>
              </>
            )}
            <button type="button" className="icon-button danger-action" aria-label="Remove attachment" onClick={() => onChange(null)}><Trash2 size={15} /></button>
          </div>
          <p className="business-field-hint">The original file remains attached; rotation and framing affect only this preview.</p>
        </div>
      )}
      {error && <p className="product-form-error" role="alert">{error}</p>}
    </div>
  );
}

function ProductForm({ product, suppliers, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    name: product?.name || "",
    category: product?.category || "",
    sku: product?.sku || "",
    unit: product?.unit || "",
    purchaseCost: product ? String(product.purchaseCost) : "",
    sellingPrice: product ? String(product.sellingPrice) : "",
    stock: product ? String(product.stock) : "",
    lowStock: product ? String(product.lowStock) : "",
    supplierId: product?.supplierId || "",
    batchNumber: product?.batchNumber || "",
    expiryDate: product?.expiryDate || ""
  }));
  const [error, setError] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const requiredNumbers = ["purchaseCost", "sellingPrice", "stock", "lowStock"];
    if (!form.name.trim() || !form.category.trim() || !form.unit.trim()) {
      setError("Enter a product name, category, and unit.");
      return;
    }
    if (requiredNumbers.some((key) => !Number.isFinite(Number(form[key])) || Number(form[key]) < 0) ||
      Number(form.sellingPrice) <= 0 || Number(form.lowStock) < 0) {
      setError("Enter valid non-negative stock and cost values, and a selling price above zero.");
      return;
    }
    onSave({
      ...(product || {}),
      id: product?.id || crypto.randomUUID(),
      name: form.name.trim(),
      category: form.category.trim(),
      sku: form.sku.trim(),
      unit: form.unit.trim(),
      purchaseCost: Number(form.purchaseCost),
      sellingPrice: Number(form.sellingPrice),
      stock: Number(form.stock),
      lowStock: Number(form.lowStock),
      supplierId: form.supplierId || null,
      batchNumber: form.batchNumber.trim(),
      expiryDate: form.expiryDate
    }, setError);
  };

  return (
    <BusinessModal title={product ? "Edit product" : "Add product"} subtitle="Set stock, cost, selling price, and reorder threshold." onClose={onClose}>
      <form className="product-form" onSubmit={submit}>
        <label htmlFor="product-name">Product name</label>
        <input id="product-name" autoFocus value={form.name} placeholder="e.g. Urea 45 kg" onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <div className="product-form-grid">
          <label>Category<input value={form.category} placeholder="Fertilizer" onChange={(event) => setForm({ ...form, category: event.target.value })} /></label>
          <label>Unit<input value={form.unit} placeholder="bag, kg, L" onChange={(event) => setForm({ ...form, unit: event.target.value })} /></label>
        </div>
        <div className="product-form-grid">
          <label>SKU / barcode<input value={form.sku} placeholder="Optional code" onChange={(event) => setForm({ ...form, sku: event.target.value })} /></label>
          <label>Supplier<select value={form.supplierId} onChange={(event) => setForm({ ...form, supplierId: event.target.value })}><option value="">Not assigned</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
        </div>
        <div className="product-form-grid">
          <label>Purchase cost<input type="number" min="0" step="0.01" inputMode="decimal" value={form.purchaseCost} placeholder="0.00" onChange={(event) => setForm({ ...form, purchaseCost: event.target.value })} /></label>
          <label>Selling price<input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.sellingPrice} placeholder="0.00" onChange={(event) => setForm({ ...form, sellingPrice: event.target.value })} /></label>
        </div>
        <div className="product-form-grid">
          <label>Current stock<input type="number" min="0" step="0.01" inputMode="decimal" value={form.stock} placeholder="0" onChange={(event) => setForm({ ...form, stock: event.target.value })} /></label>
          <label>Low-stock threshold<input type="number" min="0" step="0.01" inputMode="decimal" value={form.lowStock} placeholder="0" onChange={(event) => setForm({ ...form, lowStock: event.target.value })} /></label>
        </div>
        <div className="product-form-grid">
          <label>Batch number (optional)<input value={form.batchNumber} onChange={(event) => setForm({ ...form, batchNumber: event.target.value })} /></label>
          <label>Expiry date (optional)<input type="date" value={form.expiryDate} onChange={(event) => setForm({ ...form, expiryDate: event.target.value })} /></label>
        </div>
        <p className="product-form-hint"><Barcode size={14} /> Barcode scanning is not available here; enter a SKU or barcode manually.</p>
        {error && <p className="product-form-error" role="alert">{error}</p>}
        <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">Save product</button></div>
      </form>
    </BusinessModal>
  );
}

function ContactForm({ kind, contact, onClose, onSave }) {
  const [form, setForm] = useState({ name: contact?.name || "", phone: contact?.phone || "", email: contact?.email || "", notes: contact?.notes || "" });
  const [error, setError] = useState("");
  const noun = kind === "customer" ? "customer" : "supplier";
  const submit = (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError(`Enter a ${noun} name.`);
      return;
    }
    onSave({ ...(contact || {}), id: contact?.id || crypto.randomUUID(), ...form, name: form.name.trim() }, setError);
  };
  return (
    <BusinessModal title={contact ? `Edit ${noun}` : `Add ${noun}`} onClose={onClose}>
      <form className="product-form" onSubmit={submit}>
        <label>{noun[0].toUpperCase() + noun.slice(1)} name<input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <div className="product-form-grid"><label>Phone<input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label><label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label></div>
        <label>Notes<input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
        {error && <p className="product-form-error" role="alert">{error}</p>}
        <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">Save {noun}</button></div>
      </form>
    </BusinessModal>
  );
}

function SaleForm({ data, onClose, onSave }) {
  const [date, setDate] = useState(todayKey);
  const [customerId, setCustomerId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [items, setItems] = useState([{ productId: "", quantity: "1", unitPrice: "" }]);
  const [discount, setDiscount] = useState("");
  const [payments, setPayments] = useState([{ method: "cash", amount: "" }]);
  const [attachment, setAttachment] = useState(null);
  const [error, setError] = useState("");
  const total = items.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.unitPrice || 0), 0) - Number(discount || 0);
  const collected = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const credit = Math.max(total - collected, 0);

  const updateLine = (index, key, value) => setItems((previous) => previous.map((line, row) => {
    if (index !== row) return line;
    if (key === "productId") {
      const product = data.products.find((item) => item.id === value);
      return { ...line, productId: value, unitPrice: product ? String(product.sellingPrice) : "" };
    }
    return { ...line, [key]: value };
  }));

  const submit = (event) => {
    event.preventDefault();
    try {
      const next = recordSale(data, {
        date,
        customerId,
        dueDate,
        items,
        discount,
        payments,
        attachment
      });
      onSave(next);
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  return (
    <BusinessModal title="New sale" subtitle="Add items, review the total, then record collections or customer credit." onClose={onClose}>
      <form className="product-form business-large-form" onSubmit={submit}>
        <div className="product-form-grid"><label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><label>Customer (optional unless credit is due)<select value={customerId} onChange={(event) => setCustomerId(event.target.value)}><option value="">Walk-in customer</option>{data.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label></div>
        <div className="business-line-items">
          <div className="business-lines-header"><strong>Sale items</strong><button type="button" className="button-secondary button-small" onClick={() => setItems([...items, { productId: "", quantity: "1", unitPrice: "" }])}><Plus size={14} /> Add item</button></div>
          {items.map((line, index) => {
            const product = data.products.find((item) => item.id === line.productId);
            return <div className="business-line-row" key={`sale-line-${index}`}>
              <label>Product<select value={line.productId} onChange={(event) => updateLine(index, "productId", event.target.value)}><option value="">Choose product</option>{data.products.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.stock} {item.unit} available</option>)}</select></label>
              <label>Qty<input type="number" min="0.01" step="0.01" inputMode="decimal" value={line.quantity} onChange={(event) => updateLine(index, "quantity", event.target.value)} /></label>
              <label>Price<input type="number" min="0.01" step="0.01" inputMode="decimal" value={line.unitPrice} onChange={(event) => updateLine(index, "unitPrice", event.target.value)} /></label>
              <strong>{formatMoney(Number(line.quantity || 0) * Number(line.unitPrice || 0))}</strong>
              {items.length > 1 && <button type="button" className="icon-button danger-action" aria-label="Remove sale item" onClick={() => setItems(items.filter((_, row) => row !== index))}><X size={15} /></button>}
              {product && <small className="business-line-hint">Stock on hand: {product.stock} {product.unit}</small>}
            </div>;
          })}
        </div>
        <div className="product-form-grid"><label>Discount<input type="number" min="0" step="0.01" inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="0.00" /></label><label>Credit due date (optional)<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label></div>
        <section className="business-payment-editor">
          <div className="business-lines-header"><div><strong>Payments collected</strong><small>Use multiple rows for split payments; leave the balance as customer credit.</small></div><button type="button" className="button-secondary button-small" onClick={() => setPayments([...payments, { method: "upi", amount: "" }])}><Plus size={14} /> Split payment</button></div>
          {payments.map((payment, index) => <div className="business-payment-row" key={`sale-payment-${index}`}><select aria-label={`Payment method ${index + 1}`} value={payment.method} onChange={(event) => setPayments(payments.map((entry, row) => row === index ? { ...entry, method: event.target.value } : entry))}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select><input aria-label={`Payment amount ${index + 1}`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="Collected amount" value={payment.amount} onChange={(event) => setPayments(payments.map((entry, row) => row === index ? { ...entry, amount: event.target.value } : entry))} />{payments.length > 1 && <button type="button" className="icon-button" aria-label="Remove payment row" onClick={() => setPayments(payments.filter((_, row) => row !== index))}><X size={15} /></button>}</div>)}
          <div className="business-credit-note"><span>Collected now <strong>{formatMoney(collected)}</strong></span><span>Customer credit <strong>{formatMoney(credit)}</strong></span></div>
        </section>
        <AttachmentField value={attachment} onChange={setAttachment} />
        {error && <p className="product-form-error" role="alert">{error}</p>}
        <div className="business-total-bar"><span>Sale total</span><strong>{formatMoney(total)}</strong></div>
        <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary" disabled={!data.products.length}>Save sale</button></div>
      </form>
    </BusinessModal>
  );
}

function PurchaseForm({ data, onClose, onSave }) {
  const [date, setDate] = useState(todayKey);
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [items, setItems] = useState([{ productId: "", quantity: "", unitCost: "" }]);
  const [paid, setPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [attachment, setAttachment] = useState(null);
  const [error, setError] = useState("");
  const total = items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0), 0);
  const outstanding = Math.max(total - Number(paid || 0), 0);
  const submit = (event) => {
    event.preventDefault();
    const purchaseTotal = items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0), 0);
    const existing = data.purchases.find((purchase) =>
      (invoiceNumber.trim() && purchase.number === invoiceNumber.trim()) ||
      (supplierId && purchase.supplierId === supplierId && purchase.date === date &&
        Math.round(Number(purchase.total) * 100) === Math.round(purchaseTotal * 100))
    );
    if (existing && !window.confirm("A purchase with this invoice number, supplier, and date already exists. Save another anyway?")) return;
    try {
      onSave(recordPurchase(data, { date, supplierId, invoiceNumber, dueDate, items, paid, paymentMethod, attachment }));
    } catch (saveError) {
      setError(saveError.message);
    }
  };
  return (
    <BusinessModal title="Record purchase" subtitle="Confirming a purchase increases stock and records any supplier balance." onClose={onClose}>
      <form className="product-form business-large-form" onSubmit={submit}>
        <div className="product-form-grid"><label>Supplier<select value={supplierId} onChange={(event) => setSupplierId(event.target.value)}><option value="">Choose supplier</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label><label>Invoice number<input value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} placeholder="Optional supplier invoice" /></label></div>
        <div className="product-form-grid"><label>Purchase date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><label>Balance due date<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label></div>
        <div className="business-line-items">
          <div className="business-lines-header"><strong>Products received</strong><button type="button" className="button-secondary button-small" onClick={() => setItems([...items, { productId: "", quantity: "", unitCost: "" }])}><Plus size={14} /> Add item</button></div>
          {items.map((item, index) => <div className="business-line-row" key={`purchase-line-${index}`}>
            <label>Product<select value={item.productId} onChange={(event) => setItems(items.map((entry, row) => row === index ? { ...entry, productId: event.target.value } : entry))}><option value="">Choose product</option>{data.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
            <label>Qty<input type="number" min="0.01" step="0.01" inputMode="decimal" value={item.quantity} onChange={(event) => setItems(items.map((entry, row) => row === index ? { ...entry, quantity: event.target.value } : entry))} /></label>
            <label>Unit cost<input type="number" min="0.01" step="0.01" inputMode="decimal" value={item.unitCost} onChange={(event) => setItems(items.map((entry, row) => row === index ? { ...entry, unitCost: event.target.value } : entry))} /></label>
            <strong>{formatMoney(Number(item.quantity || 0) * Number(item.unitCost || 0))}</strong>
            {items.length > 1 && <button type="button" className="icon-button" aria-label="Remove purchase item" onClick={() => setItems(items.filter((_, row) => row !== index))}><X size={15} /></button>}
          </div>)}
        </div>
        <div className="product-form-grid"><label>Paid now<input type="number" min="0" step="0.01" inputMode="decimal" value={paid} onChange={(event) => setPaid(event.target.value)} placeholder="0.00" /></label><label>Payment method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></label></div>
        <div className="business-inline-total"><span>Supplier balance</span><strong>{formatMoney(outstanding)}</strong></div>
        <AttachmentField value={attachment} onChange={setAttachment} />
        {error && <p className="product-form-error" role="alert">{error}</p>}
        <div className="business-total-bar"><span>Purchase total</span><strong>{formatMoney(total)}</strong></div>
        <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary" disabled={!data.products.length}>Confirm purchase</button></div>
      </form>
    </BusinessModal>
  );
}

function ExpenseForm({ onClose, onSave }) {
  const [form, setForm] = useState({ title: "", category: "", amount: "", paymentMethod: "cash", date: todayKey(), notes: "" });
  const [attachment, setAttachment] = useState(null);
  const [error, setError] = useState("");
  const submit = (event) => {
    event.preventDefault();
    if (!form.title.trim() || !form.category.trim()) {
      setError("Enter an expense name and category.");
      return;
    }
    try {
      onSave(recordBusinessExpense({ expenses: [] }, { ...form, attachment }).expenses[0]);
    } catch (saveError) {
      setError(saveError.message);
    }
  };
  return (
    <BusinessModal title="Record shop expense" subtitle="Business expenses stay separate from personal transactions." onClose={onClose}>
      <form className="product-form" onSubmit={submit}>
        <label>Expense name<input autoFocus value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Shop electricity" /></label>
        <div className="product-form-grid"><label>Category<input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="Rent, wages, transport..." /></label><label>Amount<input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label></div>
        <div className="product-form-grid"><label>Payment method<select value={form.paymentMethod} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></label><label>Date<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label></div>
        <label>Notes<input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
        <AttachmentField value={attachment} onChange={setAttachment} />
        {error && <p className="product-form-error" role="alert">{error}</p>}
        <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">Save expense</button></div>
      </form>
    </BusinessModal>
  );
}

function PaymentForm({ kind, contact, balance, openItems, onClose, onSave }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(todayKey);
  const [attachment, setAttachment] = useState(null);
  const [recordId, setRecordId] = useState("");
  const [error, setError] = useState("");
  const customer = kind === "customer";
  const submit = (event) => {
    event.preventDefault();
    try {
      const input = {
        [customer ? "customerId" : "supplierId"]: contact.id,
        [customer ? "saleId" : "purchaseId"]: recordId,
        amount,
        method,
        date,
        attachment
      };
      onSave(customer ? recordCustomerPayment : recordSupplierPayment, input);
    } catch (saveError) {
      setError(saveError.message);
    }
  };
  return (
    <BusinessModal title={customer ? "Receive customer payment" : "Pay supplier"} subtitle={`${contact.name} · balance ${formatMoney(balance)}`} onClose={onClose}>
      <form className="product-form" onSubmit={submit}>
        <label>{customer ? "Apply payment to sale" : "Apply payment to purchase"}<select required value={recordId} onChange={(event) => setRecordId(event.target.value)}><option value="">Choose an open record</option>{openItems.map((item) => <option key={item.id} value={item.id}>{item.number} · {formatDate(item.date)} · {formatMoney(customer ? item.customerCredit : item.outstanding)} due</option>)}</select></label>
        <label>Amount<input autoFocus type="number" min="0.01" max={balance} step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        <div className="product-form-grid"><label>Payment method<select value={method} onChange={(event) => setMethod(event.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></label><label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label></div>
        <AttachmentField value={attachment} onChange={setAttachment} />
        {error && <p className="product-form-error" role="alert">{error}</p>}
        <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">{customer ? "Record payment" : "Record payment"}</button></div>
      </form>
    </BusinessModal>
  );
}

function ReturnForm({ sale, onClose, onSave }) {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [refund, setRefund] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const submit = (event) => {
    event.preventDefault();
    try {
      onSave(sale.id, { productId, quantity, refund, reason, date: todayKey() });
    } catch (saveError) {
      setError(saveError.message);
    }
  };
  return (
    <BusinessModal title={`Return · ${sale.number}`} subtitle="This adds returned stock and records the refund; the original sale remains in history." onClose={onClose}>
      <form className="product-form" onSubmit={submit}>
        <label>Returned product<select value={productId} onChange={(event) => setProductId(event.target.value)}><option value="">Choose item</option>{sale.items.map((item) => <option key={item.productId} value={item.productId}>{item.name} · {item.quantity} sold</option>)}</select></label>
        <div className="product-form-grid"><label>Quantity<input type="number" min="0.01" step="0.01" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label><label>Refund paid now<input type="number" min="0" step="0.01" value={refund} onChange={(event) => setRefund(event.target.value)} placeholder="0.00" /></label></div>
        <label>Reason (optional)<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        <p className="product-form-hint">For an unpaid credit sale, leave the refund at zero to reduce the customer&apos;s outstanding balance by the returned value.</p>
        {error && <p className="product-form-error" role="alert">{error}</p>}
        <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">Record return</button></div>
      </form>
    </BusinessModal>
  );
}

function BusinessWorkspace({ section = "overview" }) {
  const location = useLocation();
  const [initial] = useState(getInitialData);
  const [data, setData] = useState(initial.data);
  const [error, setError] = useState(initial.error);
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get("search") || "");
  const [dateRange, setDateRange] = useState("month");
  const [reportCategory, setReportCategory] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [modal, setModal] = useState(null);
  const [adjustmentProduct, setAdjustmentProduct] = useState(null);
  const [adjustment, setAdjustment] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [returnSale, setReturnSale] = useState(null);

  const commit = (nextData) => {
    try {
      saveBusinessData(nextData);
      setData(nextData);
      setError("");
      setModal(null);
      setPaymentTarget(null);
      setReturnSale(null);
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  const dateMatches = (date) => {
    if (dateRange === "all") return true;
    const now = new Date();
    const today = todayKey();
    if (dateRange === "custom") {
      return (!fromDate || date >= fromDate) && (!toDate || date <= toDate);
    }
    if (dateRange === "today") return date === today;
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    if (dateRange === "week") start.setDate(now.getDate() - 6);
    if (dateRange === "month") start.setDate(1);
    return date >= `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}` && date <= today;
  };

  const filteredSales = (data?.sales || []).filter((sale) => dateMatches(sale.date));
  const filteredPurchases = (data?.purchases || []).filter((purchase) => dateMatches(purchase.date));
  const filteredExpenses = (data?.expenses || []).filter((expense) => dateMatches(expense.date));
  const saleRevenue = filteredSales.reduce((sum, sale) => sum + recordNet(sale), 0);
  const collectedToday = (data?.sales || [])
    .filter((sale) => sale.date === todayKey())
    .reduce((sum, sale) => sum + Math.max(Number(sale.netCollected ?? sale.collected), 0), 0) +
    (data?.customerPayments || []).filter((payment) => payment.date === todayKey())
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
  const salesToday = (data?.sales || []).filter((sale) => sale.date === todayKey()).reduce((sum, sale) => sum + recordNet(sale), 0);
  const expensesTotal = filteredExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  const estimatedProfit = filteredSales.reduce((sum, sale) => sum + recordNet(sale) - getSaleCost(sale), 0) - expensesTotal;
  const customerBalances = (data?.customers || []).reduce((sum, customer) => sum + getCustomerBalance(data, customer.id), 0);
  const supplierBalances = (data?.suppliers || []).reduce((sum, supplier) => sum + getSupplierBalance(data, supplier.id), 0);
  const lowStock = (data?.products || []).filter((product) => Number(product.stock) <= Number(product.lowStock));
  const paymentBreakdown = ["cash", "upi", "card", "bank_transfer"].map((method) => ({
    method,
    amount: filteredSales.reduce((total, sale) => total + sale.payments
      .filter((payment) => payment.method === method && dateMatches(payment.date))
      .reduce((sum, payment) => sum + Number(payment.amount), 0), 0) +
      (data?.customerPayments || []).filter((payment) => payment.method === method && dateMatches(payment.date))
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
  }));
  const reportSales = section === "reports" && reportCategory !== "all"
    ? filteredSales.filter((sale) => sale.items.some((item) =>
      data.products.find((product) => product.id === item.productId)?.category === reportCategory
    ))
    : filteredSales;
  const reportExpenses = section === "reports" && reportCategory !== "all"
    ? filteredExpenses.filter((expense) => expense.category === reportCategory)
    : filteredExpenses;
  const salesItems = reportSales
    .flatMap((sale) => sale.items.map((item) => ({ ...item, date: sale.date })))
    .reduce((totals, item) => {
      const current = totals.find((entry) => entry.name === item.name);
      if (current) current.quantity += Number(item.quantity);
      else totals.push({ name: item.name, quantity: Number(item.quantity), revenue: item.total });
      return totals;
    }, [])
    .sort((first, second) => second.quantity - first.quantity)
    .slice(0, 5);

  const filteredProducts = (data?.products || []).filter((product) =>
    `${product.name} ${product.category} ${product.sku}`.toLowerCase().includes(search.toLowerCase())
  );

  const pageInfo = {
    overview: ["Business overview", "A clear picture of sales, collections, stock, and balances."],
    sales: ["Sales", "Record quick counter sales and keep revenue separate from collections."],
    products: ["Products & Stock", "Track on-hand quantity, low-stock thresholds, and product costs."],
    purchases: ["Purchases", "Record supplier invoices and add received quantities to stock."],
    expenses: ["Business expenses", "Track shop operating costs separately from personal spending."],
    customers: ["Customers", "Review credit balances and record money collected."],
    suppliers: ["Suppliers", "Track purchase balances and payments made."],
    reports: ["Business reports", "Compare sales, collections, costs, stock, and estimated profit."]
  }[section] || ["Business overview", "A clear picture of your shop finances."];

  if (!data) {
    return <div className="product-page"><div className="product-error" role="alert">{error || "Unable to load business records."}</div><button className="button-secondary" onClick={() => window.location.reload()}>Reload workspace</button></div>;
  }

  const saveProduct = (product, setFormError) => {
    const duplicateSku = product.sku && data.products.some((item) => item.id !== product.id && item.sku.toLowerCase() === product.sku.toLowerCase());
    if (duplicateSku && !window.confirm("Another product uses this SKU or barcode. Save anyway?")) return;
    const exists = data.products.some((item) => item.id === product.id);
    commit({ ...data, products: exists ? data.products.map((item) => item.id === product.id ? product : item) : [product, ...data.products] });
    setFormError?.("");
  };

  const saveContact = (kind, contact, setFormError) => {
    const key = kind === "customer" ? "customers" : "suppliers";
    const exists = data[key].some((item) => item.id === contact.id);
    const next = { ...data, [key]: exists ? data[key].map((item) => item.id === contact.id ? contact : item) : [contact, ...data[key]] };
    try {
      saveBusinessData(next);
      setData(next);
      setModal(null);
      setError("");
    } catch (saveError) {
      setFormError(saveError.message);
    }
  };

  const adjustStock = () => {
    const delta = Number(adjustment);
    if (!Number.isFinite(delta) || delta === 0) {
      setError("Enter a non-zero stock adjustment.");
      return;
    }
    const product = data.products.find((item) => item.id === adjustmentProduct.id);
    const stock = Number(product.stock) + delta;
    if (stock < 0) {
      setError("Stock cannot be adjusted below zero.");
      return;
    }
    const next = {
      ...data,
      products: data.products.map((item) => item.id === product.id ? { ...item, stock } : item),
      stockEvents: [{
        id: crypto.randomUUID(), productId: product.id,
        type: "adjustment", quantity: delta, date: todayKey(),
        reference: adjustmentReason.trim() || "Manual adjustment"
      }, ...data.stockEvents]
    };
    commit(next);
    setAdjustmentProduct(null);
    setAdjustment("");
    setAdjustmentReason("");
  };

  const exportRows = (rows, filename, headers, mapRow) => {
    const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = [headers, ...rows.map(mapRow)].map((row) => row.map(quote).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const dateControls = <div className="business-date-controls">
    <select aria-label="Filter business date range" value={dateRange} onChange={(event) => setDateRange(event.target.value)}>
      <option value="today">Today</option><option value="week">This week</option><option value="month">This month</option><option value="custom">Custom dates</option><option value="all">All time</option>
    </select>
    {dateRange === "custom" && <><input aria-label="From date" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /><input aria-label="To date" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></>}
  </div>;

  return (
    <div className="product-page business-page">
      <header className="product-page-heading business-heading">
        <div><span className="product-eyebrow">BUSINESS WORKSPACE</span><h1>{pageInfo[0]}</h1><p>{pageInfo[1]}</p></div>
        {section === "overview" || section === "reports" ? dateControls : null}
        {section === "overview" && <button className="button-primary" type="button" onClick={() => setModal({ type: "sale" })}><Plus size={17} /> New sale</button>}
        {section === "sales" && <button className="button-primary" type="button" onClick={() => setModal({ type: "sale" })}><Plus size={17} /> New sale</button>}
        {section === "products" && <button className="button-primary" type="button" onClick={() => setModal({ type: "product" })}><Plus size={17} /> Add product</button>}
        {section === "purchases" && <button className="button-primary" type="button" onClick={() => setModal({ type: "purchase" })}><Plus size={17} /> Record purchase</button>}
        {section === "expenses" && <button className="button-primary" type="button" onClick={() => setModal({ type: "expense" })}><Plus size={17} /> Add expense</button>}
        {section === "customers" && <button className="button-primary" type="button" onClick={() => setModal({ type: "customer" })}><Plus size={17} /> Add customer</button>}
        {section === "suppliers" && <button className="button-primary" type="button" onClick={() => setModal({ type: "supplier" })}><Plus size={17} /> Add supplier</button>}
      </header>

      <div className="business-local-notice"><BriefcaseBusiness size={15} /><span>Business ledger is stored in this browser for this signed-in account. Keep a separate backup of important shop records.</span></div>
      {error && <div className="product-error" role="alert">{error}<button type="button" aria-label="Dismiss error" onClick={() => setError("")}><X size={14} /></button></div>}

      {section === "overview" && <>
        <div className="business-metric-grid">
          <article><span>Sales revenue</span><strong>{formatMoney(saleRevenue)}</strong><small>{dateRange === "today" ? "Today" : "Selected period"}</small></article>
          <article><span>Money collected today</span><strong>{formatMoney(collectedToday)}</strong><small>Cash, UPI, card, bank</small></article>
          <article><span>Shop expenses</span><strong>{formatMoney(expensesTotal)}</strong><small>Recorded business expenses</small></article>
          <article><span>Estimated profit</span><strong className={estimatedProfit < 0 ? "tone-danger" : "tone-positive"}>{formatMoney(estimatedProfit)}</strong><small>Estimate · recorded costs only</small></article>
        </div>
        <section className="business-overview-grid">
          <article className="product-panel">
            <div className="product-panel-heading"><div><h2>Collections by method</h2><p>Money actually received for sales in the selected period.</p></div><Link to="/business/sales">Sales</Link></div>
            <div className="business-method-list">{paymentBreakdown.map((payment) => <div key={payment.method}><span>{payment.method.replace("_", " ")}</span><strong>{formatMoney(payment.amount)}</strong></div>)}</div>
            <p className="business-field-hint">Credit sales are revenue, but stay out of collected totals until a payment is recorded.</p>
          </article>
          <article className="product-panel">
            <div className="product-panel-heading"><div><h2>Balances to follow up</h2><p>Outstanding customer and supplier amounts.</p></div></div>
            <div className="business-balance-pair"><span><small>Customers owe</small><strong>{formatMoney(customerBalances)}</strong></span><span><small>Owed to suppliers</small><strong>{formatMoney(supplierBalances)}</strong></span></div>
            <div className="business-quick-links"><Link to="/business/customers">Customers <ArrowUpRight size={14} /></Link><Link to="/business/suppliers">Suppliers <ArrowUpRight size={14} /></Link></div>
          </article>
          <article className="product-panel">
            <div className="product-panel-heading"><div><h2>Low stock</h2><p>At or below your reorder thresholds.</p></div><Link to="/business/products">All products</Link></div>
            {lowStock.length ? <div className="business-stock-list">{lowStock.slice(0, 5).map((product) => <div key={product.id}><span><AlertTriangle size={15} /><strong>{product.name}</strong></span><b>{product.stock} {product.unit} left</b></div>)}</div> : <div className="business-empty-inline">{data.products.length ? <><Check size={18} />No products below their stock threshold.</> : <>Add your first shop product to track low stock.</>}</div>}
          </article>
          <article className="product-panel">
            <div className="product-panel-heading"><div><h2>Recent sales</h2><p>{formatMoney(salesToday)} revenue today</p></div><Link to="/business/sales">View sales</Link></div>
            {(data.sales || []).slice(0, 4).length ? <div className="business-mini-list">{data.sales.slice(0, 4).map((sale) => <div key={sale.id}><span><strong>{sale.number}</strong><small>{formatDate(sale.date)} · {sale.items.length} items</small></span><b>{formatMoney(recordNet(sale))}</b></div>)}</div> : <div className="business-empty-inline">No sales recorded yet. Example only: 2 urea bags × ₹300 = ₹600 revenue, ₹400 via UPI and ₹200 credit. No sample transaction is saved.</div>}
          </article>
        </section>
      </>}

      {section === "sales" && <section className="product-panel">
        <div className="product-panel-heading"><div><h2>Sales ledger</h2><p>Revenue, collected amount, customer credit, and returns are shown separately.</p></div><div className="business-search"><Search size={16} /><input placeholder="Search invoice or customer" value={search} onChange={(event) => setSearch(event.target.value)} /></div></div>
        <div className="business-sale-list">
          {filteredSales.filter((sale) => `${sale.number} ${data.customers.find((item) => item.id === sale.customerId)?.name || "walk in"}`.toLowerCase().includes(search.toLowerCase())).map((sale) => {
            const customer = data.customers.find((item) => item.id === sale.customerId);
            const currentCredit = Math.max(Number(sale.customerCredit || 0), 0);
            return <article className="business-sale-row" key={sale.id}>
              <span className="business-sale-icon"><Receipt size={18} /></span>
              <div className="business-sale-info"><strong>{sale.number}</strong><small>{formatDate(sale.date)} · {customer?.name || "Walk-in"} · {sale.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</small></div>
              <div className="business-sale-value"><strong>{formatMoney(recordNet(sale))}</strong><small>revenue</small></div>
              <div className="business-sale-value"><strong>{formatMoney(Math.max(Number(sale.netCollected ?? sale.collected), 0))}</strong><small>collected</small></div>
              <div className="business-sale-value"><strong className={currentCredit ? "tone-danger" : ""}>{formatMoney(currentCredit)}</strong><small>credit due</small></div>
              <div className="product-row-actions">
                {sale.attachment && <a className="icon-button" href={sale.attachment.data} target="_blank" rel="noreferrer" aria-label={`View ${sale.attachment.name}`}><FileImage size={15} /></a>}
                <button className="button-secondary button-small" type="button" onClick={() => setReturnSale(sale)}>Return</button>
              </div>
            </article>;
          })}
          {!filteredSales.length && <div className="product-empty"><ShoppingCart size={30} /><h3>No sales in this period</h3><p>Sales revenue and payments collected will appear separately here.</p><button className="button-primary" type="button" onClick={() => setModal({ type: "sale" })}>New sale</button></div>}
        </div>
      </section>}

      {section === "products" && <section className="product-panel">
        <div className="product-panel-heading"><div><h2>Products and stock</h2><p>{data.products.length} products · purchases add stock and sales deduct it.</p></div><div className="business-search"><Search size={16} /><input placeholder="Search product, category, SKU" value={search} onChange={(event) => setSearch(event.target.value)} /></div></div>
        {filteredProducts.length ? <div className="business-product-grid">{filteredProducts.map((product) => {
          const supplier = data.suppliers.find((item) => item.id === product.supplierId);
          const low = Number(product.stock) <= Number(product.lowStock);
          return <article className="business-product-card" key={product.id}>
            <div className="business-product-card-heading"><span className="business-product-icon"><Package size={18} /></span><span className="product-chip">{product.category}</span><div className="product-row-actions"><button className="icon-button" type="button" aria-label={`Edit ${product.name}`} onClick={() => setModal({ type: "product", product })}><Pencil size={15} /></button><button className="icon-button danger-action" type="button" aria-label={`Remove ${product.name}`} onClick={() => {
              const hasHistory = data.sales.some((sale) => sale.items.some((item) => item.productId === product.id)) || data.purchases.some((purchase) => purchase.items.some((item) => item.productId === product.id));
              if (hasHistory) {
                setError("Products with sales or purchase history cannot be deleted. Keep the product record for audit history.");
                return;
              }
              if (window.confirm(`Remove ${product.name}?`)) commit({ ...data, products: data.products.filter((item) => item.id !== product.id) });
            }}><Trash2 size={15} /></button></div></div>
            <h3>{product.name}</h3><p className="business-product-sku">{product.sku || "No SKU"}{product.batchNumber ? ` · Batch ${product.batchNumber}` : ""}</p>
            <div className={`business-stock-count ${low ? "low" : ""}`}><strong>{product.stock}</strong><span>{product.unit} on hand</span>{low && <small>Low stock</small>}</div>
            <div className="business-product-meta"><span>Cost <strong>{formatMoney(product.purchaseCost)}</strong></span><span>Price <strong>{formatMoney(product.sellingPrice)}</strong></span></div>
            <div className="business-product-meta"><span>Threshold <strong>{product.lowStock} {product.unit}</strong></span><span>{supplier?.name || "No supplier"}</span></div>
            {(product.expiryDate || product.batchNumber) && <p className="business-field-hint">{product.batchNumber ? `Batch ${product.batchNumber}` : ""}{product.expiryDate ? ` · Expires ${formatDate(product.expiryDate)}` : ""}</p>}
            <button type="button" className="button-secondary business-adjust-button" onClick={() => { setAdjustmentProduct(product); setAdjustment(""); setAdjustmentReason(""); }}>Adjust stock</button>
          </article>;
        })}</div> : <div className="product-empty"><Package size={31} /><h3>No products yet</h3><p>Add shop stock manually, or create products before recording purchases and sales.</p><button className="button-primary" type="button" onClick={() => setModal({ type: "product" })}>Add first product</button></div>}
      </section>}

      {section === "purchases" && <section className="product-panel">
        <div className="product-panel-heading"><div><h2>Purchase invoices</h2><p>Recorded purchases update product stock and supplier balances.</p></div><button type="button" className="button-secondary button-small" onClick={() => exportRows(filteredPurchases, "finora-purchases.csv", ["Invoice", "Date", "Supplier", "Total", "Paid", "Outstanding"], (purchase) => [purchase.number, purchase.date, data.suppliers.find((item) => item.id === purchase.supplierId)?.name, purchase.total, purchase.paid, purchase.outstanding])}><Download size={14} /> CSV</button></div>
        <div className="business-ledger-list">{filteredPurchases.map((purchase) => <article className="business-ledger-row" key={purchase.id}><div><strong>{purchase.number}</strong><small>{formatDate(purchase.date)} · {data.suppliers.find((item) => item.id === purchase.supplierId)?.name || "Supplier not set"} · {purchase.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</small></div><span>Total <strong>{formatMoney(purchase.total)}</strong></span><span>Paid <strong>{formatMoney(purchase.paid)}</strong></span><span>Owed <strong className={purchase.outstanding ? "tone-danger" : ""}>{formatMoney(purchase.outstanding)}</strong></span>{purchase.attachment && <a className="icon-button" href={purchase.attachment.data} target="_blank" rel="noreferrer" aria-label={`View ${purchase.attachment.name}`}><FileImage size={15} /></a>}</article>)}{!filteredPurchases.length && <div className="product-empty"><Truck size={30} /><h3>No purchases recorded</h3><p>Add a supplier invoice to increase stock.</p></div>}</div>
      </section>}

      {section === "expenses" && <section className="product-panel">
        <div className="product-panel-heading"><div><h2>Operating expenses</h2><p>Rent, wages, electricity, transport, packaging, repairs, and other shop costs.</p></div><button type="button" className="button-secondary button-small" onClick={() => exportRows(filteredExpenses, "finora-business-expenses.csv", ["Date", "Expense", "Category", "Amount", "Payment method", "Notes"], (expense) => [expense.date, expense.title, expense.category, expense.amount, expense.paymentMethod, expense.notes])}><Download size={14} /> CSV</button></div>
        <div className="business-ledger-list">{filteredExpenses.map((expense) => <article className="business-ledger-row" key={expense.id}><span className="business-expense-mark"><ArrowUpRight size={17} /></span><div><strong>{expense.title}</strong><small>{formatDate(expense.date)} · {expense.category} · {expense.paymentMethod.replace("_", " ")}</small></div><strong className="tone-danger">{formatMoney(expense.amount)}</strong>{expense.attachment && <a className="icon-button" href={expense.attachment.data} target="_blank" rel="noreferrer" aria-label={`View ${expense.attachment.name}`}><FileImage size={15} /></a>}</article>)}{!filteredExpenses.length && <div className="product-empty"><CircleDollarSign size={30} /><h3>No shop expenses yet</h3><p>Record an expense to include it in estimated profit.</p></div>}</div>
      </section>}

      {section === "customers" && <section className="product-panel">
        <div className="product-panel-heading"><div><h2>Customer accounts</h2><p>Credit contributes to sales revenue, not money collected. Payments reduce the outstanding balance.</p></div></div>
        {data.customers.length ? <div className="business-contact-grid">{data.customers.map((customer) => {
          const balance = getCustomerBalance(data, customer.id);
          const customerSales = data.sales.filter((sale) => sale.customerId === customer.id);
          const payments = data.customerPayments.filter((payment) => payment.customerId === customer.id);
          return <article className="business-contact-card" key={customer.id}><div className="business-contact-heading"><span className="group-avatar">{customer.name.charAt(0).toUpperCase()}</span><div><h3>{customer.name}</h3><small>{customer.phone || customer.email || "No contact details"}</small></div></div><div className="business-balance-stat"><span>Outstanding balance</span><strong className={balance ? "tone-danger" : "tone-positive"}>{formatMoney(balance)}</strong></div><div className="business-contact-foot"><span>{customerSales.length} sales · {payments.length} payments</span><div className="product-row-actions"><button type="button" className="icon-button" aria-label={`Edit ${customer.name}`} onClick={() => setModal({ type: "customer", contact: customer })}><Pencil size={15} /></button>{balance > 0 && <button type="button" className="button-primary button-small" onClick={() => setPaymentTarget({ kind: "customer", contact: customer, balance, openItems: customerSales.filter((sale) => sale.customerCredit > 0) })}>Receive payment</button>}</div></div>{customer.notes && <p className="business-field-hint">{customer.notes}</p>}</article>;
        })}</div> : <div className="product-empty"><Users size={30} /><h3>No customers yet</h3><p>Add a customer when you want to track credit sales or payment history.</p></div>}
        {data.customerPayments.length > 0 && <details className="business-history"><summary>Recent customer payments <ChevronDown size={16} /></summary>{data.customerPayments.slice(0, 8).map((payment) => <div className="business-history-row" key={payment.id}><span>{data.customers.find((item) => item.id === payment.customerId)?.name || "Customer"} · {formatDate(payment.date)} · {payment.method.replace("_", " ")}</span><strong>{formatMoney(payment.amount)}</strong></div>)}</details>}
      </section>}

      {section === "suppliers" && <section className="product-panel">
        <div className="product-panel-heading"><div><h2>Supplier accounts</h2><p>Record balances from purchases and payments made to suppliers.</p></div></div>
        {data.suppliers.length ? <div className="business-contact-grid">{data.suppliers.map((supplier) => {
          const balance = getSupplierBalance(data, supplier.id);
          const supplierPurchases = data.purchases.filter((purchase) => purchase.supplierId === supplier.id);
          const payments = data.supplierPayments.filter((payment) => payment.supplierId === supplier.id);
          return <article className="business-contact-card" key={supplier.id}><div className="business-contact-heading"><span className="group-avatar supplier-avatar"><Truck size={17} /></span><div><h3>{supplier.name}</h3><small>{supplier.phone || supplier.email || "No contact details"}</small></div></div><div className="business-balance-stat"><span>Outstanding to supplier</span><strong className={balance ? "tone-danger" : "tone-positive"}>{formatMoney(balance)}</strong></div><div className="business-contact-foot"><span>{supplierPurchases.length} purchases · {payments.length} payments</span><div className="product-row-actions"><button type="button" className="icon-button" aria-label={`Edit ${supplier.name}`} onClick={() => setModal({ type: "supplier", contact: supplier })}><Pencil size={15} /></button>{balance > 0 && <button type="button" className="button-primary button-small" onClick={() => setPaymentTarget({ kind: "supplier", contact: supplier, balance, openItems: supplierPurchases.filter((purchase) => purchase.outstanding > 0) })}>Pay supplier</button>}</div></div>{supplier.notes && <p className="business-field-hint">{supplier.notes}</p>}</article>;
        })}</div> : <div className="product-empty"><Truck size={30} /><h3>No suppliers yet</h3><p>Add suppliers before recording purchases or balances due.</p></div>}
        {data.supplierPayments.length > 0 && <details className="business-history"><summary>Recent supplier payments <ChevronDown size={16} /></summary>{data.supplierPayments.slice(0, 8).map((payment) => <div className="business-history-row" key={payment.id}><span>{data.suppliers.find((item) => item.id === payment.supplierId)?.name || "Supplier"} · {formatDate(payment.date)} · {payment.method.replace("_", " ")}</span><strong>{formatMoney(payment.amount)}</strong></div>)}</details>}
      </section>}

      {section === "reports" && <section className="business-report-layout">
        <article className="product-panel">
          <div className="product-panel-heading"><div><h2>Sales and collections</h2><p>Revenue, received funds, credit, expenses, and product cost are kept distinct.</p></div><select aria-label="Filter reports by category" value={reportCategory} onChange={(event) => setReportCategory(event.target.value)}><option value="all">All categories</option>{[...new Set([...data.products.map((product) => product.category), ...data.expenses.map((expense) => expense.category)])].filter(Boolean).sort().map((category) => <option key={category}>{category}</option>)}</select></div>
          <div className="business-report-metrics"><span>Net sales revenue<strong>{formatMoney(reportSales.reduce((sum, sale) => sum + recordNet(sale), 0))}</strong></span><span>Collected<strong>{formatMoney(reportSales.reduce((sum, sale) => sum + Math.max(Number(sale.netCollected ?? sale.collected), 0), 0))}</strong></span><span>Customer credit<strong>{formatMoney(reportSales.reduce((sum, sale) => sum + Number(sale.customerCredit || 0), 0))}</strong></span><span>Expenses<strong>{formatMoney(reportExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0))}</strong></span><span>Product cost<strong>{formatMoney(reportSales.reduce((sum, sale) => sum + getSaleCost(sale), 0))}</strong></span><span>Estimated profit<strong className={estimatedProfit < 0 ? "tone-danger" : "tone-positive"}>{formatMoney(reportSales.reduce((sum, sale) => sum + recordNet(sale) - getSaleCost(sale), 0) - reportExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0))}</strong></span></div>
          <p className="business-field-hint">Profit is an estimate based on recorded product cost and shop expenses. Unrecorded overhead, taxes, returns, and inventory valuation can change actual profit.</p>
        </article>
        <article className="product-panel">
          <div className="product-panel-heading"><div><h2>Best-selling products</h2><p>Quantity sold in the selected date range.</p></div></div>
          {salesItems.length ? <ResponsiveContainer width="100%" height={260}><BarChart data={salesItems} layout="vertical" margin={{ left: 10, right: 12 }}><CartesianGrid stroke="#EEE9DE" horizontal={false} /><XAxis type="number" /><YAxis type="category" dataKey="name" width={115} /><Tooltip formatter={(value) => `${value} sold`} /><Bar dataKey="quantity" fill="#2E7D5B" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer> : <p className="business-field-hint">Record sales to see best-selling products.</p>}
        </article>
        <article className="product-panel">
          <div className="product-panel-heading"><div><h2>Stock overview</h2><p>Current on-hand quantity and reorder level.</p></div></div>
          <div className="business-ledger-list">{data.products.slice(0, 8).map((product) => <div className="business-report-stock-row" key={product.id}><span>{product.name}</span><strong>{product.stock} {product.unit}</strong><small>Reorder at {product.lowStock}</small></div>)}</div>
        </article>
        <article className="product-panel">
          <div className="product-panel-heading"><div><h2>Balances</h2><p>Current outstanding amounts across all dates.</p></div></div>
          <div className="business-balance-pair"><span><small>Customers owe</small><strong>{formatMoney(customerBalances)}</strong></span><span><small>Owed to suppliers</small><strong>{formatMoney(supplierBalances)}</strong></span></div>
          <div className="business-quick-links"><button type="button" className="button-secondary button-small" onClick={() => exportRows(data.sales, "finora-sales.csv", ["Invoice", "Date", "Revenue", "Collected", "Customer credit"], (sale) => [sale.number, sale.date, recordNet(sale), Math.max(Number(sale.netCollected ?? sale.collected), 0), sale.customerCredit])}><Download size={14} /> Export sales</button><button type="button" className="button-secondary button-small" onClick={() => exportRows(data.products, "finora-stock.csv", ["Product", "SKU", "Category", "Stock", "Unit", "Cost", "Price"], (product) => [product.name, product.sku, product.category, product.stock, product.unit, product.purchaseCost, product.sellingPrice])}><Download size={14} /> Export stock</button></div>
        </article>
      </section>}

      {section === "overview" && <div className="business-overview-reports"><Link to="/business/reports">Open business reports <ArrowUpRight size={15} /></Link><span>Revenue totals include credit sales; collection cards only include recorded payments.</span></div>}

      {modal?.type === "product" && <ProductForm product={modal.product} suppliers={data.suppliers} onClose={() => setModal(null)} onSave={saveProduct} />}
      {(modal?.type === "customer" || modal?.type === "supplier") && <ContactForm kind={modal.type} contact={modal.contact} onClose={() => setModal(null)} onSave={(contact, setFormError) => saveContact(modal.type, contact, setFormError)} />}
      {modal?.type === "sale" && <SaleForm data={data} onClose={() => setModal(null)} onSave={commit} />}
      {modal?.type === "purchase" && <PurchaseForm data={data} onClose={() => setModal(null)} onSave={commit} />}
      {modal?.type === "expense" && <ExpenseForm onClose={() => setModal(null)} onSave={(expense) => commit({ ...data, expenses: [expense, ...data.expenses] })} />}
      {paymentTarget && <PaymentForm kind={paymentTarget.kind} contact={paymentTarget.contact} balance={paymentTarget.balance} openItems={paymentTarget.openItems} onClose={() => setPaymentTarget(null)} onSave={(handler, input) => commit(handler(data, input))} />}
      {returnSale && <ReturnForm sale={returnSale} onClose={() => setReturnSale(null)} onSave={(saleId, input) => commit(recordSaleReturn(data, saleId, input))} />}

      {adjustmentProduct && <BusinessModal title={`Adjust ${adjustmentProduct.name} stock`} subtitle={`Current stock: ${adjustmentProduct.stock} ${adjustmentProduct.unit}`} onClose={() => setAdjustmentProduct(null)}>
        <form className="product-form" onSubmit={(event) => { event.preventDefault(); adjustStock(); }}>
          <label>Change quantity<input autoFocus type="number" step="0.01" inputMode="decimal" value={adjustment} onChange={(event) => setAdjustment(event.target.value)} placeholder="Use a minus sign to remove stock" /></label>
          <label>Reason<input value={adjustmentReason} onChange={(event) => setAdjustmentReason(event.target.value)} placeholder="Count correction, damaged stock..." /></label>
          <p className="product-form-hint">Every manual correction is added to the stock history.</p>
          <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={() => setAdjustmentProduct(null)}>Cancel</button><button type="submit" className="button-primary">Save adjustment</button></div>
        </form>
      </BusinessModal>}
    </div>
  );
}

export default BusinessWorkspace;
