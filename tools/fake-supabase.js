// Stand-in for supabase-js in tools/smoke.py. The "server" is window.__db, kept by the test.
export const createClient = () => {
  let user = JSON.parse(localStorage.getItem('fake-user') || 'null');
  const call = (op, x) => window.__db(JSON.stringify({ op, x })).then((r) => JSON.parse(r));
  return {
    auth: {
      getSession: async () => ({ data: { session: user ? { user } : null } }),
      signInWithPassword: async ({ email, password }) => { if (email !== 'a@example.com' || password !== 'right') return { data: {}, error: { message: 'no' } }; user = { id: 'u1', email }; localStorage.setItem('fake-user', JSON.stringify(user)); return { data: { user } }; },
      signOut: async () => { user = null; localStorage.removeItem('fake-user'); },
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: await call('get') }) }) }),
      upsert: async (row) => { await call('put', row); return { error: null }; },
    }),
    functions: { invoke: async () => ({ data: { sent: 0 } }) },
  };
};
