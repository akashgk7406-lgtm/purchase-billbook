import { createClient } from '@supabase/supabase-js';

// Only the public "anon" key is used here. It is safe in the browser because
// every table is protected by Row Level Security (see supabase_schema.sql):
// nobody can read or write data without logging in first.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key);
export const supabase = isConfigured ? createClient(url, key) : null;
