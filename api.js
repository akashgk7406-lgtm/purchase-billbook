// All database calls live here (Supabase / PostgreSQL).
import { supabase } from './supabaseClient.js';

const PAGE_SIZE = 1000; // Supabase returns at most 1000 rows per request, so we page through.

async function fetchAll(table, orderColumns) {
  let all = [];
  let from = 0;
  for (;;) {
    let q = supabase.from(table).select('*');
    for (const c of orderColumns) q = q.order(c, { ascending: true });
    const { data, error } = await q.range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    all = all.concat(data);
    from += data.length;
    if (data.length < PAGE_SIZE) break;
  }
  return all;
}

export async function loadAll() {
  const [farmers, purchases, settingsRes] = await Promise.all([
    fetchAll('farmers', ['created_at', 'id']),
    fetchAll('purchases', ['created_at', 'id']),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  if (settingsRes.error) throw settingsRes.error;
  return { farmers, purchases, settings: settingsRes.data };
}

/* ---------- farmers ---------- */
export async function addFarmer({ name, mobile, village }) {
  const { data, error } = await supabase
    .from('farmers')
    .insert({ name, mobile: mobile || null, village: village || null })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateFarmer(id, { name, mobile, village }) {
  const { data, error } = await supabase
    .from('farmers')
    .update({ name, mobile: mobile || null, village: village || null })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteFarmer(id) {
  const { error } = await supabase.from('farmers').delete().eq('id', id);
  if (error) throw error;
}

/* ---------- purchases ---------- */
export async function addPurchase(row) {
  const { data, error } = await supabase.from('purchases').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function updatePurchase(id, row) {
  const { data, error } = await supabase.from('purchases').update(row).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deletePurchase(id) {
  const { error } = await supabase.from('purchases').delete().eq('id', id);
  if (error) throw error;
}

// Marks a purchase as PAID and records the payment (single database transaction).
export async function markPaid(purchaseId, paymentDate) {
  const { error } = await supabase.rpc('mark_purchase_paid', {
    p_purchase_id: purchaseId,
    p_payment_date: paymentDate,
  });
  if (error) throw error;
}

/* ---------- settings ---------- */
export async function saveSettings({ business_name, address, phone }) {
  const { data, error } = await supabase
    .from('business_settings')
    .upsert({ id: 1, business_name, address: address || null, phone: phone || null })
    .select()
    .single();
  if (error) throw error;
  return data;
}
