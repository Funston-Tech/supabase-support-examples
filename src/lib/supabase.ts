import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const configuredUrl =
  import.meta.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54321";
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const hasLocalKey = Boolean(
  publishableKey && !publishableKey.startsWith("<"),
);

function isLoopbackHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export function getLocalSupabase(): SupabaseClient {
  if (!hasLocalKey || !publishableKey) {
    throw new Error("Add the local publishable key to .env.local first.");
  }

  if (!isLoopbackHttpUrl(configuredUrl)) {
    throw new Error("Only a loopback HTTP Supabase URL is allowed.");
  }

  return createClient(configuredUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
