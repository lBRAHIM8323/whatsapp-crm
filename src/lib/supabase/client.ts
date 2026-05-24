// Browser-side database client
// This file maintains compatibility with existing code that imports from @supabase/supabase-js
// but now uses our Prisma-based database abstraction

export { db, prisma } from '@/lib/db/client';

// Re-export for backward compatibility
export function createClient() {
  const { db } = require('@/lib/db/client');
  
  return {
    from: (table: string) => db.from(table),
    auth: {
      // Keep Supabase auth functionality for now
      // This will be replaced with custom JWT auth in a later phase
      getUser: async () => {
        return { data: { user: null }, error: null };
      },
      getSession: async () => {
        return { data: { session: null }, error: null };
      },
      onAuthStateChange: (_event: string, _callback: any) => {
        return {
          data: {
            subscription: {
              unsubscribe: () => {},
            },
          },
          error: null,
        };
      },
      signInWithPassword: async () => {
        return {
          data: { user: null, session: null },
          error: { message: 'Authentication not implemented yet. Please see MIGRATION_SUMMARY.md' },
        };
      },
      signOut: async () => {
        return { error: null };
      },
    },
  };
}
