import { defineStore } from 'pinia';

export const STATUS_ORDER = ['Pending', 'In Progress', 'Completed'];

export function nextStatus(status) {
  const idx = STATUS_ORDER.indexOf(status);
  return STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
}

export const useOrdersStore = defineStore('orders', {
  state: () => ({
    orders: [],
    loading: false,
    error: '',
    search: '',
    statusFilter: 'All',
    sortBy: 'dueDate', // 'dueDate' | 'priority'
    sortDir: 'asc', // 'asc' | 'desc'
  }),
  getters: {
    filteredOrders(state) {
      const q = state.search.trim().toLowerCase();
      let list = state.orders.filter((o) => {
        const matchesSearch = !q || o.productName.toLowerCase().includes(q);
        const matchesStatus = state.statusFilter === 'All' || o.status === state.statusFilter;
        return matchesSearch && matchesStatus;
      });
      const dir = state.sortDir === 'asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        if (state.sortBy === 'priority') return (a.priorityScore - b.priorityScore) * dir;
        // dueDate: YYYY-MM-DD sorts correctly as a string.
        if (a.dueDate === b.dueDate) return (a.id - b.id) * dir;
        return (a.dueDate < b.dueDate ? -1 : 1) * dir;
      });
      return list;
    },
    counts(state) {
      return {
        total: state.orders.length,
        pending: state.orders.filter((o) => o.status === 'Pending').length,
        inProgress: state.orders.filter((o) => o.status === 'In Progress').length,
        completed: state.orders.filter((o) => o.status === 'Completed').length,
      };
    },
  },
  actions: {
    async fetchOrders() {
      this.loading = true;
      this.error = '';
      try {
        const res = await fetch('/api/orders');
        if (!res.ok) throw new Error(`Failed to load orders (${res.status})`);
        this.orders = await res.json();
      } catch (e) {
        this.error = e.message || 'Failed to load orders.';
      } finally {
        this.loading = false;
      }
    },
    async createOrder(payload) {
      this.error = '';
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.details?.join(' ') || data.error || `Create failed (${res.status})`);
      }
      this.orders.push(data);
      // Keep the local list in due-date order, matching the API.
      this.orders.sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.id - b.id));
      return data;
    },
    async cycleStatus(order) {
      const target = nextStatus(order.status);
      const res = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: target }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Update failed (${res.status})`);
      }
      const idx = this.orders.findIndex((o) => o.id === order.id);
      if (idx !== -1) this.orders[idx] = data;
      return data;
    },
  },
});
