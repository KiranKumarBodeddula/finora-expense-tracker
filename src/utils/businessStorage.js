import { getFinanceStorageKey } from "./financeStorage.js";

const emptyBusinessData = () => ({
  products: [],
  sales: [],
  purchases: [],
  expenses: [],
  customers: [],
  suppliers: [],
  customerPayments: [],
  supplierPayments: [],
  stockEvents: []
});

export function loadBusinessData() {
  const key = getFinanceStorageKey("business_data");
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return emptyBusinessData();
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Saved shop records have an invalid format.");
    }
    const data = { ...emptyBusinessData(), ...parsed };
    for (const [key, value] of Object.entries(data)) {
      if (!Array.isArray(value)) {
        throw new Error(`Saved business field "${key}" is not a list.`);
      }
    }
    return data;
  } catch (error) {
    console.error("Unable to load business records:", error);
    throw new Error("Unable to load business records from this browser.", {
      cause: error
    });
  }
}

export function saveBusinessData(data) {
  try {
    localStorage.setItem(
      getFinanceStorageKey("business_data"),
      JSON.stringify(data)
    );
    window.dispatchEvent(new Event("finora:business-updated"));
  } catch (error) {
    console.error("Unable to save business records:", error);
    if (error?.name === "QuotaExceededError") {
      throw new Error("Browser storage is full. Remove large attachments and try again.", {
        cause: error
      });
    }
    throw new Error("Unable to save business records in this browser.", {
      cause: error
    });
  }
}

function assertPositive(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    throw new Error(`${label} must be greater than zero.`);
  }
  return number;
}

function cents(value) {
  return Math.round(Number(value) * 100);
}

function createNumber(prefix, existing) {
  const date = new Date();
  const day = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  let number;
  do {
    number = `${prefix}-${day}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  } while (existing.some((record) => record.number === number));
  return number;
}

export function recordSale(data, input) {
  if (!input.items.length) throw new Error("Add at least one product to the sale.");
  const products = data.products.map((product) => ({ ...product }));
  const stockEvents = [...data.stockEvents];
  let subtotalCents = 0;
  let costCents = 0;
  const items = input.items.map((line) => {
    const product = products.find((item) => item.id === line.productId);
    if (!product) throw new Error("A selected product is no longer available.");
    const quantity = assertPositive(line.quantity, "Quantity");
    const unitPrice = assertPositive(line.unitPrice, "Selling price");
    if (Number(product.stock) < quantity) {
      throw new Error(`Not enough stock for ${product.name}. Available: ${product.stock} ${product.unit}.`);
    }
    const lineTotalCents = cents(quantity * unitPrice);
    const lineCostCents = cents(quantity * Number(product.purchaseCost));
    subtotalCents += lineTotalCents;
    costCents += lineCostCents;
    product.stock = Number(product.stock) - quantity;
    stockEvents.push({
      id: crypto.randomUUID(),
      productId: product.id,
      type: "sale",
      quantity: -quantity,
      date: input.date,
      reference: "sale"
    });
    return {
      productId: product.id,
      name: product.name,
      quantity,
      unit: product.unit,
      unitPrice,
      unitCost: Number(product.purchaseCost),
      total: lineTotalCents / 100
    };
  });

  const discountCents = cents(Number(input.discount) || 0);
  if (discountCents < 0 || discountCents > subtotalCents) {
    throw new Error("Discount must be between zero and the sale subtotal.");
  }
  const totalCents = subtotalCents - discountCents;
  const netItems = items.map((item) => ({
    ...item,
    netUnitPrice: subtotalCents ? Number(item.unitPrice) * (totalCents / subtotalCents) : 0
  }));
  const payments = (input.payments || []).filter((payment) => Number(payment.amount) > 0).map((payment) => ({
    id: crypto.randomUUID(),
    method: payment.method,
    amount: assertPositive(payment.amount, "Payment amount"),
    date: input.date
  }));
  const collectedCents = payments.reduce((sum, payment) => sum + cents(payment.amount), 0);
  if (collectedCents > totalCents) {
    throw new Error("Collected payments cannot exceed the sale total.");
  }
  const creditCents = totalCents - collectedCents;
  if (creditCents > 0 && !input.customerId) {
    throw new Error("Choose a customer before saving an unpaid credit balance.");
  }

  const sale = {
    id: crypto.randomUUID(),
    number: createNumber("FNS", data.sales),
    date: input.date,
    customerId: input.customerId || null,
    items: netItems,
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    total: totalCents / 100,
    productCost: costCents / 100,
    collected: collectedCents / 100,
    customerCredit: creditCents / 100,
    payments,
    dueDate: input.dueDate || null,
    returns: [],
    attachment: input.attachment || null
  };
  return {
    ...data,
    products,
    sales: [sale, ...data.sales],
    stockEvents
  };
}

export function recordPurchase(data, input) {
  if (!input.items.length) throw new Error("Add at least one product to the purchase.");
  const products = data.products.map((product) => ({ ...product }));
  const stockEvents = [...data.stockEvents];
  let totalCents = 0;
  const items = input.items.map((line) => {
    const product = products.find((item) => item.id === line.productId);
    if (!product) throw new Error("A selected product is no longer available.");
    const quantity = assertPositive(line.quantity, "Quantity");
    const unitCost = assertPositive(line.unitCost, "Unit cost");
    const amount = cents(quantity * unitCost) / 100;
    totalCents += cents(amount);
    product.stock = Number(product.stock) + quantity;
    product.purchaseCost = unitCost;
    if (input.supplierId) product.supplierId = input.supplierId;
    stockEvents.push({
      id: crypto.randomUUID(),
      productId: product.id,
      type: "purchase",
      quantity,
      date: input.date,
      reference: input.invoiceNumber || "purchase"
    });
    return {
      productId: product.id,
      name: product.name,
      quantity,
      unit: product.unit,
      unitCost,
      total: amount
    };
  });
  const paidCents = cents(Number(input.paid) || 0);
  if (paidCents < 0 || paidCents > totalCents) {
    throw new Error("Amount paid must be between zero and the purchase total.");
  }
  if (paidCents < totalCents && !input.supplierId) {
    throw new Error("Choose a supplier when recording an outstanding balance.");
  }
  const purchase = {
    id: crypto.randomUUID(),
    number: input.invoiceNumber?.trim() || createNumber("FNP", data.purchases),
    date: input.date,
    supplierId: input.supplierId || null,
    items,
    total: totalCents / 100,
    paid: paidCents / 100,
    payments: paidCents > 0 ? [{
      id: crypto.randomUUID(),
      method: input.paymentMethod || "cash",
      amount: paidCents / 100,
      date: input.date
    }] : [],
    outstanding: (totalCents - paidCents) / 100,
    dueDate: input.dueDate || null,
    attachment: input.attachment || null
  };
  return {
    ...data,
    products,
    purchases: [purchase, ...data.purchases],
    stockEvents
  };
}

export function recordSaleReturn(data, saleId, input) {
  const sale = data.sales.find((item) => item.id === saleId);
  if (!sale) throw new Error("Sale not found.");
  const saleItems = sale.items.map((item) => ({ ...item }));
  const line = saleItems.find((item) => item.productId === input.productId);
  if (!line) throw new Error("Product is not part of this sale.");
  const alreadyReturned = (sale.returns || [])
    .filter((entry) => entry.productId === line.productId)
    .reduce((sum, entry) => sum + Number(entry.quantity), 0);
  const quantity = assertPositive(input.quantity, "Return quantity");
  if (alreadyReturned + quantity > line.quantity) {
    throw new Error("Return quantity cannot exceed the quantity sold.");
  }
  const returnedValue = cents(quantity * Number(line.netUnitPrice ?? line.unitPrice)) / 100;
  const refund = Number(input.refund) || 0;
  if (refund < 0 || cents(refund) > cents(returnedValue)) {
    throw new Error("Refund cannot exceed the returned item value.");
  }
  const alreadyRefunded = (sale.returns || []).reduce(
    (sum, entry) => sum + Number(entry.refund || 0),
    0
  );
  if (cents(refund) + cents(alreadyRefunded) > cents(sale.collected)) {
    throw new Error("Refund cannot exceed the amount collected for this sale.");
  }
  const creditReduction = returnedValue - refund;
  const customerBalance = Number(sale.customerCredit || 0);
  if (creditReduction > Math.max(customerBalance, 0) + 0.001) {
    throw new Error("Refund the collected amount or use an available customer credit balance for the remaining return value.");
  }
  const products = data.products.map((item) => ({ ...item }));
  const stockEvents = [...data.stockEvents];
  const product = products.find((item) => item.id === line.productId);
  if (product) {
    product.stock = Number(product.stock) + quantity;
    stockEvents.push({
      id: crypto.randomUUID(),
      productId: product.id,
      type: "return",
      quantity,
      date: input.date,
      reference: sale.number
    });
  }
  const returns = [...(sale.returns || []), {
    id: crypto.randomUUID(),
    productId: line.productId,
    name: line.name,
    quantity,
    total: returnedValue,
    refund,
    date: input.date,
    reason: input.reason || ""
  }];
  const returnedTotal = returns.reduce((sum, entry) => sum + Number(entry.total), 0);
  const refundedTotal = returns.reduce((sum, entry) => sum + Number(entry.refund), 0);
  const returnedCost = returns.reduce((sum, entry) => {
    const soldLine = sale.items.find((item) => item.productId === entry.productId);
    return sum + Number(entry.quantity) * Number(soldLine?.unitCost || 0);
  }, 0);
  const updatedSale = {
    ...sale,
    returns,
    returnedTotal,
    refundedTotal,
    netTotal: Number(sale.total) - returnedTotal,
    netCollected: Number(sale.collected) - refundedTotal,
    netProductCost: Math.max(Number(sale.productCost) - returnedCost, 0),
    customerCredit: Math.max(
      Number(sale.customerCredit) - (returnedTotal - refundedTotal),
      0
    )
  };
  return {
    ...data,
    products,
    sales: data.sales.map((item) => item.id === saleId ? updatedSale : item),
    stockEvents
  };
}

export function recordBusinessExpense(data, input) {
  const amount = assertPositive(input.amount, "Expense amount");
  return {
    ...data,
    expenses: [{
      id: crypto.randomUUID(),
      title: input.title.trim(),
      category: input.category,
      amount,
      paymentMethod: input.paymentMethod,
      date: input.date,
      notes: input.notes.trim(),
      attachment: input.attachment || null
    }, ...data.expenses]
  };
}

export function recordCustomerPayment(data, input) {
  const amount = assertPositive(input.amount, "Payment amount");
  const sale = data.sales.find((record) =>
    record.id === input.saleId && record.customerId === input.customerId
  );
  if (!sale) throw new Error("Choose an open customer sale for this payment.");
  const due = Number(sale.customerCredit || 0);
  if (amount > due) throw new Error("Payment cannot exceed this customer's outstanding balance.");
  return {
    ...data,
    sales: data.sales.map((record) => record.id === sale.id
      ? { ...record, customerCredit: due - amount }
      : record),
    customerPayments: [{
      id: crypto.randomUUID(),
      ...input,
      amount,
      date: input.date
    }, ...data.customerPayments]
  };
}

export function recordSupplierPayment(data, input) {
  const amount = assertPositive(input.amount, "Payment amount");
  const purchase = data.purchases.find((record) =>
    record.id === input.purchaseId && record.supplierId === input.supplierId
  );
  if (!purchase) throw new Error("Choose an open supplier purchase for this payment.");
  const due = Number(purchase.outstanding || 0);
  if (amount > due) throw new Error("Payment cannot exceed this supplier's outstanding balance.");
  return {
    ...data,
    purchases: data.purchases.map((record) => record.id === purchase.id
      ? {
          ...record,
          outstanding: due - amount,
          paid: Number(record.paid) + amount,
          payments: [...(record.payments || []), {
            id: crypto.randomUUID(),
            method: input.method,
            amount,
            date: input.date,
            attachment: input.attachment || null
          }]
        }
      : record),
    supplierPayments: [{
      id: crypto.randomUUID(),
      ...input,
      amount,
      date: input.date
    }, ...data.supplierPayments]
  };
}
