<template>
  <section class="card" aria-labelledby="orders-heading">
    <h2 id="orders-heading">Production orders ({{ orders.length }})</h2>

    <p v-if="loading" role="status">Loading orders…</p>
    <p v-else-if="orders.length === 0" role="status">No orders match the current filters.</p>

    <div v-else class="table-wrap">
      <table>
        <caption class="sr-only">
          Production orders, sorted by {{ sortLabel }}. Use the Advance status button to move an
          order to its next status.
        </caption>
        <thead>
          <tr>
            <th scope="col">Order ID</th>
            <th scope="col">Product Name</th>
            <th scope="col">Quantity</th>
            <th scope="col">Status</th>
            <th scope="col">Due Date</th>
            <th scope="col">Priority Score</th>
            <th scope="col"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td>#{{ order.id }}</td>
            <td>{{ order.productName }}</td>
            <td>{{ order.quantity }}</td>
            <td>
              <span class="status" :class="statusClass(order.status)">{{ order.status }}</span>
            </td>
            <td>
              <time :datetime="order.dueDate">{{ order.dueDate }}</time>
              <span v-if="isOverdue(order)" class="overdue"> (overdue)</span>
            </td>
            <td>
              <strong>{{ order.priorityScore }}</strong>
              <span class="muted">/ 100</span>
            </td>
            <td>
              <button
                type="button"
                :disabled="updatingId === order.id"
                :aria-label="`Advance status of order ${order.id}, ${order.productName}, currently ${order.status}`"
                @click="$emit('advance', order)"
              >
                {{ updatingId === order.id ? 'Updating…' : 'Advance status' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
defineProps({
  orders: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  updatingId: { type: Number, default: null },
  sortLabel: { type: String, default: 'due date' },
});
defineEmits(['advance']);

function statusClass(status) {
  return {
    Pending: 'status-pending',
    'In Progress': 'status-progress',
    Completed: 'status-completed',
  }[status] || '';
}

function isOverdue(order) {
  if (order.status === 'Completed') return false;
  const today = new Date().toISOString().slice(0, 10);
  return order.dueDate < today;
}
</script>

<style scoped>
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1.25rem;
}
h2 { margin-top: 0; font-size: 1.15rem; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; min-width: 640px; }
th, td { text-align: left; padding: 0.6rem 0.5rem; border-bottom: 1px solid var(--border); }
th { font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--muted); }
.status { padding: 0.15rem 0.55rem; border-radius: 999px; font-size: 0.85rem; font-weight: 600; }
.status-pending { background: #fff3cd; color: #664d03; }
.status-progress { background: #cfe2ff; color: #084298; }
.status-completed { background: #d1e7dd; color: #0f5132; }
.overdue { color: var(--danger); font-weight: 600; }
.muted { color: var(--muted); font-weight: 400; }
button {
  padding: 0.4rem 0.8rem;
  background: var(--surface);
  color: var(--accent);
  border: 1px solid var(--accent);
  border-radius: 6px;
  font-weight: 600;
  white-space: nowrap;
}
.sr-only {
  position: absolute; width: 1px; height: 1px;
  padding: 0; margin: -1px; overflow: hidden;
  clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
</style>
