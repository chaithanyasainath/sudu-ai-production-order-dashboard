<template>
  <div class="app">
    <header class="header">
      <div>
        <h1>Production Order Dashboard</h1>
        <p class="subtitle">SuDu AI — ERP · Manage production orders: view, create, update status.</p>
      </div>
      <p class="counts" role="status" aria-label="Order counts">
        {{ counts.total }} total · {{ counts.pending }} pending ·
        {{ counts.inProgress }} in progress · {{ counts.completed }} completed
      </p>
    </header>

    <main>
      <p v-if="store.error" class="banner-error" role="alert">{{ store.error }}</p>

      <section class="filters card" aria-label="Search, filter and sort orders">
        <div class="field">
          <label for="search">Search by product name</label>
          <input
            id="search"
            v-model="store.search"
            type="search"
            placeholder="e.g. Valve"
            autocomplete="off"
          />
        </div>
        <div class="field">
          <label for="status-filter">Filter by status</label>
          <select id="status-filter" v-model="store.statusFilter">
            <option>All</option>
            <option>Pending</option>
            <option>In Progress</option>
            <option>Completed</option>
          </select>
        </div>
        <div class="field">
          <label for="sort-by">Sort by</label>
          <select id="sort-by" v-model="store.sortBy">
            <option value="dueDate">Due date</option>
            <option value="priority">Priority score</option>
          </select>
        </div>
        <div class="field">
          <label for="sort-dir">Order</label>
          <select id="sort-dir" v-model="store.sortDir">
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </div>
      </section>

      <div class="layout">
        <OrderForm />
        <OrderTable
          :orders="store.filteredOrders"
          :loading="store.loading"
          :updating-id="updatingId"
          :sort-label="store.sortBy === 'priority' ? 'priority score' : 'due date'"
          @advance="onAdvance"
        />
      </div>

      <p class="note">
        Priority score (0–100) is computed by the backend: higher quantity and a closer
        (or overdue) due date mean a higher score. See the README for the exact formula.
      </p>
    </main>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useOrdersStore } from './stores/orders';
import OrderForm from './components/OrderForm.vue';
import OrderTable from './components/OrderTable.vue';

const store = useOrdersStore();
const { counts } = storeToRefs(store);
const updatingId = ref(null);

onMounted(() => store.fetchOrders());

async function onAdvance(order) {
  updatingId.value = order.id;
  try {
    await store.cycleStatus(order);
  } catch (e) {
    store.error = e.message || 'Could not update the order status.';
  } finally {
    updatingId.value = null;
  }
}
</script>

<style scoped>
.app { max-width: 1100px; margin: 0 auto; padding: 1.5rem 1rem 3rem; }
.header {
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem;
  align-items: end; margin-bottom: 1.25rem;
}
h1 { margin: 0; font-size: 1.75rem; }
.subtitle { margin: 0.25rem 0 0; color: var(--muted); }
.counts { margin: 0; font-weight: 600; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1.25rem;
}
.filters {
  display: grid; gap: 0.9rem;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  margin-bottom: 1.25rem;
}
.field { display: grid; gap: 0.3rem; }
label { font-weight: 600; }
input, select {
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: #fff;
  color: var(--text);
}
.layout { display: grid; gap: 1.25rem; align-items: start; }
@media (min-width: 900px) {
  .layout { grid-template-columns: 340px 1fr; }
}
.banner-error {
  background: #fdecea; color: var(--danger);
  border: 1px solid #f5c6cb; border-radius: 6px; padding: 0.75rem 1rem;
}
.note { color: var(--muted); font-size: 0.9rem; }
</style>
