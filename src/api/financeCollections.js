import API from "./axios";
import { readFinanceCollection } from "../utils/financeStorage";

export async function loadFinanceCollection(collection) {
  const response = await API.get(`/finance-data/${collection}`);

  if (response.data.initialized) {
    return response.data.items;
  }

  const legacyItems = readFinanceCollection(collection);
  const initialized = await API.post(`/finance-data/${collection}`, {
    items: legacyItems
  });

  return initialized.data.items;
}

export async function saveFinanceCollection(collection, items) {
  const response = await API.put(`/finance-data/${collection}`, { items });
  return response.data.items;
}
