<template>
  <section class="card" aria-labelledby="create-heading">
    <h2 id="create-heading">Create production order</h2>
    <form @submit.prevent="onSubmit" novalidate>
      <div class="field">
        <label for="product-name">Product name</label>
        <input
          id="product-name"
          v-model="form.productName"
          type="text"
          autocomplete="off"
          :aria-invalid="!!errors.productName"
          :aria-describedby="errors.productName ? 'product-name-error' : undefined"
          placeholder="e.g. Industrial Gearbox Assembly"
        />
        <p v-if="errors.productName" id="product-name-error" class="error" role="alert">
          {{ errors.productName }}
        </p>
      </div>

      <div class="field">
        <label for="quantity">Quantity</label>
        <input
          id="quantity"
          v-model="form.quantity"
          type="number"
          min="1"
          step="1"
          inputmode="numeric"
          :aria-invalid="!!errors.quantity"
          :aria-describedby="errors.quantity ? 'quantity-error' : undefined"
          placeholder="e.g. 100"
        />
        <p v-if="errors.quantity" id="quantity-error" class="error" role="alert">
          {{ errors.quantity }}
        </p>
      </div>

      <div class="field">
        <label for="due-date">Due date</label>
        <input
          id="due-date"
          v-model="form.dueDate"
          type="date"
          :aria-invalid="!!errors.dueDate"
          :aria-describedby="errors.dueDate ? 'due-date-error' : undefined"
        />
        <p v-if="errors.dueDate" id="due-date-error" class="error" role="alert">
          {{ errors.dueDate }}
        </p>
      </div>

      <p v-if="submitError" class="error" role="alert">{{ submitError }}</p>
      <p v-if="successMessage" class="success" role="status">{{ successMessage }}</p>

      <button type="submit" :disabled="submitting">
        {{ submitting ? 'Creating…' : 'Create order' }}
      </button>
    </form>
  </section>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useOrdersStore } from '../stores/orders';

const store = useOrdersStore();
const form = reactive({ productName: '', quantity: '', dueDate: '' });
const errors = reactive({ productName: '', quantity: '', dueDate: '' });
const submitError = ref('');
const successMessage = ref('');
const submitting = ref(false);

function validate() {
  errors.productName = form.productName.trim() ? '' : 'Product name is required.';
  const qty = Number(form.quantity);
  errors.quantity =
    form.quantity === '' || !Number.isInteger(qty) || qty <= 0
      ? 'Quantity must be a positive whole number.'
      : '';
  errors.dueDate = /^\d{4}-\d{2}-\d{2}$/.test(form.dueDate) ? '' : 'Due date is required (YYYY-MM-DD).';
  return !errors.productName && !errors.quantity && !errors.dueDate;
}

async function onSubmit() {
  submitError.value = '';
  successMessage.value = '';
  if (!validate()) return;
  submitting.value = true;
  try {
    const created = await store.createOrder({
      productName: form.productName.trim(),
      quantity: Number(form.quantity),
      dueDate: form.dueDate,
    });
    successMessage.value = `Order #${created.id} created — ${created.productName}.`;
    form.productName = '';
    form.quantity = '';
    form.dueDate = '';
  } catch (e) {
    submitError.value = e.message || 'Could not create the order.';
  } finally {
    submitting.value = false;
  }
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
form { display: grid; gap: 0.9rem; }
.field { display: grid; gap: 0.3rem; }
label { font-weight: 600; }
input {
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: #fff;
  color: var(--text);
}
input[aria-invalid="true"] { border-color: var(--danger); }
.error { color: var(--danger); margin: 0; font-size: 0.9rem; }
.success { color: var(--success); margin: 0; font-size: 0.9rem; }
button {
  justify-self: start;
  padding: 0.6rem 1.1rem;
  background: var(--accent);
  color: var(--accent-contrast);
  border: none;
  border-radius: 6px;
  font-weight: 600;
}
</style>
