import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import OrderTable from '../components/OrderTable.vue';

const sample = [
  { id: 1, productName: 'Stainless Steel Valve', quantity: 500, status: 'Pending', dueDate: '2026-12-06', priorityScore: 92 },
  { id: 2, productName: 'Hydraulic Pump Unit', quantity: 80, status: 'Completed', dueDate: '2026-11-29', priorityScore: 45 },
];

describe('OrderTable', () => {
  it('renders one row per order with all required columns', () => {
    const wrapper = mount(OrderTable, { props: { orders: sample, loading: false } });
    const rows = wrapper.findAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain('Stainless Steel Valve');
    expect(wrapper.text()).toContain('Hydraulic Pump Unit');
    expect(wrapper.text()).toContain('Pending');
    expect(wrapper.text()).toContain('Completed');
    expect(wrapper.text()).toContain('92');
    // Column headers present
    const headers = wrapper.findAll('th').map((h) => h.text());
    expect(headers).toContain('Order ID');
    expect(headers).toContain('Product Name');
    expect(headers).toContain('Quantity');
    expect(headers).toContain('Status');
    expect(headers).toContain('Due Date');
    expect(headers).toContain('Priority Score');
  });

  it('emits advance when the Advance status button is clicked', async () => {
    const wrapper = mount(OrderTable, { props: { orders: sample, loading: false } });
    const button = wrapper.find('tbody tr button');
    expect(button.attributes('aria-label')).toContain('Advance status of order 1');
    await button.trigger('click');
    expect(wrapper.emitted('advance')).toBeTruthy();
    expect(wrapper.emitted('advance')[0]).toEqual([sample[0]]);
  });

  it('shows an empty state when there are no orders', () => {
    const wrapper = mount(OrderTable, { props: { orders: [], loading: false } });
    expect(wrapper.text()).toContain('No orders match');
  });
});
