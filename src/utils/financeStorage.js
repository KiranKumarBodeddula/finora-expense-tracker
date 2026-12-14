function getUserScope() {
  try {
    const user = JSON.parse(localStorage.getItem("finora_user") || "{}");
    return user._id || user.id || user.email || "default";
  } catch (error) {
    console.error("Unable to identify finance data owner:", error);
    return "default";
  }
}

export function getFinanceStorageKey(collection) {
  return `finora_${collection}:${encodeURIComponent(
    String(getUserScope()).toLowerCase()
  )}`;
}

export function readFinanceCollection(collection) {
  const key = getFinanceStorageKey(collection);

  try {
    const saved = localStorage.getItem(key);
    if (!saved) return [];

    const data = JSON.parse(saved);
    if (!Array.isArray(data)) {
      throw new Error(`Saved ${collection} data is not a list.`);
    }

    return data;
  } catch (error) {
    console.error(`Unable to load ${collection}:`, error);
    throw new Error(`Unable to load ${collection} from this browser.`, {
      cause: error
    });
  }
}

export function writeFinanceCollection(collection, data) {
  try {
    localStorage.setItem(
      getFinanceStorageKey(collection),
      JSON.stringify(data)
    );
    window.dispatchEvent(new Event("finora:finance-updated"));
  } catch (error) {
    console.error(`Unable to save ${collection}:`, error);
    throw new Error(`Unable to save ${collection} in this browser.`, {
      cause: error
    });
  }
}

export function loadFinanceSettings() {
  const defaults = {
    currency: "INR",
    budgetAlerts: true,
    billAlerts: true
  };
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("finora_profile") || "{}")
    };
  } catch (error) {
    console.error("Unable to load finance settings:", error);
    return defaults;
  }
}

export function formatMoney(amount, currency = loadFinanceSettings().currency) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2
    }).format(Number(amount) || 0);
  } catch (error) {
    console.error("Unable to format currency:", error);
    return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
  }
}

export function formatDate(date) {
  const value = new Date(`${date}T00:00:00`);
  if (Number.isNaN(value.getTime())) return "Date not set";

  return value.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}
