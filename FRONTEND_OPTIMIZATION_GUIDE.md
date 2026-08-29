# Frontend Performance Optimization Guide

## 🐌 Common Performance Issues & Solutions

---

## 1. Multiple Sequential Requests (Most Common Issue)

### ❌ Bad (Sequential - slow)
```typescript
// This takes 3x the time!
const user = await api.get('/auth/me');
const wallet = await api.get('/wallet/me');
const transactions = await api.get('/transactions?pageSize=5');
```
**Problem:** Each request waits for the previous one to finish.
Total time: 300ms + 250ms + 400ms = **950ms**

### ✅ Good (Parallel - fast)
```typescript
// All requests fire simultaneously
const [user, wallet, transactions] = await Promise.all([
  api.get('/auth/me'),
  api.get('/wallet/me'),
  api.get('/transactions?pageSize=5')
]);
```
**Total time:** max(300ms, 250ms, 400ms) = **400ms** ⚡

---

## 2. React Query / TanStack Query (Recommended)

Install:
```bash
npm install @tanstack/react-query
```

### Setup (`src/main.tsx`)
```typescript
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      cacheTime: 1000 * 60 * 10, // 10 minutes
      refetchOnWindowFocus: false,
    },
  },
});

<QueryClientProvider client={queryClient}>
  <App />
</QueryClientProvider>
```

### Usage
```typescript
// src/api/hooks/useWallet.ts
import { useQuery } from '@tanstack/react-query';
import api from '../client';

export function useWallet() {
  return useQuery({
    queryKey: ['wallet'],
    queryFn: async () => {
      const { data } = await api.get('/wallet/me');
      return data.data;
    },
    staleTime: 1000 * 60, // 1 minute
  });
}

// In component
function WalletCard() {
  const { data: wallet, isLoading, error } = useWallet();
  
  if (isLoading) return <Spinner />;
  if (error) return <Error />;
  
  return <div>Balance: {wallet.balance} BDT</div>;
}
```

**Benefits:**
- ✅ Automatic caching
- ✅ Background refetching
- ✅ No duplicate requests
- ✅ Optimistic updates

---

## 3. Debounce Search Inputs

### ❌ Bad (fires on every keystroke)
```typescript
<input onChange={(e) => searchUsers(e.target.value)} />
```

### ✅ Good (debounced)
```typescript
import { useDebouncedValue } from '@/hooks/useDebounce';

function UserSearch() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 300); // 300ms delay
  
  const { data: users } = useQuery({
    queryKey: ['users', 'search', debouncedQuery],
    queryFn: () => api.get(`/users/search?q=${debouncedQuery}`),
    enabled: debouncedQuery.length > 0, // don't search empty
  });
  
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

**Debounce hook:**
```typescript
// src/hooks/useDebounce.ts
import { useEffect, useState } from 'react';

export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}
```

---

## 4. Optimize Dashboard Loading

### ❌ Bad (everything blocks)
```typescript
function Dashboard() {
  const [data, setData] = useState(null);
  
  useEffect(() => {
    async function load() {
      const user = await api.get('/auth/me');
      const wallet = await api.get('/wallet/me');
      const txns = await api.get('/transactions?pageSize=5');
      const requests = await api.get('/transactions/requests');
      setData({ user, wallet, txns, requests });
    }
    load();
  }, []);
  
  if (!data) return <FullPageSpinner />; // blocks everything
}
```

### ✅ Good (progressive loading)
```typescript
function Dashboard() {
  const { data: user } = useQuery(['user'], fetchUser);
  const { data: wallet } = useQuery(['wallet'], fetchWallet);
  const { data: txns, isLoading: txnsLoading } = useQuery(['txns'], fetchTxns);
  const { data: requests, isLoading: reqsLoading } = useQuery(['requests'], fetchRequests);
  
  // Show skeleton for each section independently
  return (
    <div>
      <WalletCard wallet={wallet} />
      
      {txnsLoading ? <Skeleton count={3} /> : <TransactionList data={txns} />}
      
      {reqsLoading ? <Skeleton count={2} /> : <RequestsList data={requests} />}
    </div>
  );
}
```

---

## 5. Avoid Refetching on Every Navigation

### ❌ Bad
```typescript
function TransactionsPage() {
  useEffect(() => {
    fetchTransactions(); // refetches even if you just visited
  }, []);
}
```

### ✅ Good
```typescript
// React Query caches automatically
const { data } = useQuery({
  queryKey: ['transactions', page, filter],
  queryFn: () => fetchTransactions(page, filter),
  staleTime: 1000 * 30, // 30 seconds
});
// If you visit within 30s, uses cache
```

---

## 6. Prefetch on Hover

```typescript
import { useQueryClient } from '@tanstack/react-query';

function UserRow({ user }) {
  const queryClient = useQueryClient();
  
  return (
    <div
      onMouseEnter={() => {
        // Prefetch detail page data before click
        queryClient.prefetchQuery({
          queryKey: ['user', user.id],
          queryFn: () => api.get(`/users/${user.id}`)
        });
      }}
      onClick={() => navigate(`/users/${user.id}`)}
    >
      {user.name}
    </div>
  );
}
```

---

## 7. Pagination Optimization

### Store page state in URL
```typescript
import { useSearchParams } from 'react-router-dom';

function TransactionsPage() {
  const [params, setParams] = useSearchParams();
  const page = parseInt(params.get('page') || '1');
  
  const { data } = useQuery({
    queryKey: ['transactions', page],
    queryFn: () => api.get(`/transactions?page=${page}`)
  });
  
  return (
    <div>
      <TransactionList data={data.transactions} />
      <Pagination 
        current={page} 
        onChange={(p) => setParams({ page: p.toString() })}
      />
    </div>
  );
}
```
**Benefit:** Browser back/forward works, shareable URLs

---

## 8. Lazy Load Heavy Components

```typescript
import { lazy, Suspense } from 'react';

// Don't load admin panel code until needed
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));

function App() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Routes>
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    </Suspense>
  );
}
```

---

## 9. Virtual Scrolling for Long Lists

For 100+ items:
```bash
npm install @tanstack/react-virtual
```

```typescript
import { useVirtualizer } from '@tanstack/react-virtual';

function TransactionList({ data }) {
  const parentRef = useRef(null);
  
  const virtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 60, // row height
  });
  
  return (
    <div ref={parentRef} style={{ height: '500px', overflow: 'auto' }}>
      <div style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(virtualRow => (
          <div
            key={virtualRow.index}
            style={{
              position: 'absolute',
              top: virtualRow.start,
              height: virtualRow.size,
            }}
          >
            <TransactionRow data={data[virtualRow.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## 10. Backend Response Time Check

```typescript
// Add timing interceptor
api.interceptors.response.use(
  (response) => {
    const url = response.config.url;
    const duration = Date.now() - response.config.metadata.startTime;
    
    if (duration > 1000) {
      console.warn(`Slow API call: ${url} took ${duration}ms`);
    }
    
    return response;
  }
);

api.interceptors.request.use((config) => {
  config.metadata = { startTime: Date.now() };
  return config;
});
```

---

## Performance Checklist ✅

- [ ] Use `Promise.all()` for parallel requests
- [ ] Install React Query / TanStack Query
- [ ] Add debounce to search inputs (300ms)
- [ ] Show skeleton loaders instead of full-page spinners
- [ ] Cache responses (staleTime: 30s-5min)
- [ ] Lazy load admin panel and heavy routes
- [ ] Use URL search params for pagination
- [ ] Prefetch on hover for detail pages
- [ ] Virtual scrolling for 100+ items
- [ ] Monitor slow API calls with interceptor

---

## Expected Results

### Before Optimization
- Dashboard load: ~2-3 seconds (sequential)
- Multiple loading spinners blocking UI
- Search typing = instant API calls

### After Optimization
- Dashboard load: ~400ms (parallel)
- Progressive loading (wallet shows first, then transactions)
- Search only fires 300ms after typing stops
- Navigation feels instant (cached data)

---

## Quick Wins (30 minutes of work)

1. **Replace all sequential awaits with `Promise.all()`** ⚡
   - Find: `await api.get(...)` followed by another `await`
   - Replace: Wrap in `Promise.all([...])`

2. **Add debounce to search** 🔍
   - Copy the `useDebounce` hook above
   - Wrap search query state

3. **Show skeletons instead of spinners** 💀
   ```typescript
   {isLoading ? <Skeleton count={5} /> : <DataList data={data} />}
   ```

---

## When to Use What

| Scenario | Solution |
|----------|----------|
| Multiple data sources on one page | `Promise.all()` |
| Same data used across pages | React Query |
| Search input | Debounce (300ms) |
| Long lists (100+) | Virtual scrolling |
| Heavy components | Lazy loading |
| Detail page navigation | Prefetch on hover |
| Filters/pagination | URL search params |

---

**Most Impact = Parallel requests + React Query**

Start there. 80% of perceived slowness comes from sequential requests.
