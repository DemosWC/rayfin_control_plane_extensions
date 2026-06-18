import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/hooks/AuthContext';
import {
  createItem,
  FABRIC_ITEM_TYPES,
  listWorkspaces,
  setFabricToken,
  type CreateItemResult,
  type FabricItemType,
  type FabricWorkspace,
} from '@/services/fabricApi';
import {
  acquireFabricTokenSilent,
  handleMsalRedirect,
} from '@/services/fabricToken';

export function ControlPlanePage() {
  const { signOut, user } = useAuth();

  // Token acquisition state
  const [tokenReady, setTokenReady] = useState(false);
  const [tokenLoading, setTokenLoading] = useState(true);

  // Workspace state
  const [workspaces, setWorkspaces] = useState<FabricWorkspace[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState('');
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(false);

  // Item creation state
  const [itemType, setItemType] = useState<FabricItemType>('Notebook');
  const [itemName, setItemName] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [result, setResult] = useState<CreateItemResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Acquire Fabric API token: first check redirect response, then try silent, then redirect out
  useEffect(() => {
    if (!user?.email) return;

    let cancelled = false;
    (async () => {
      try {
        // Check if we're returning from a redirect login
        const redirectToken = await handleMsalRedirect();
        if (cancelled) return;

        if (redirectToken) {
          setFabricToken(redirectToken);
          setTokenReady(true);
          setTokenLoading(false);
          return;
        }

        // Otherwise try silent acquisition (may trigger redirect)
        const token = await acquireFabricTokenSilent(user.email);
        if (cancelled) return;
        setFabricToken(token);
        setTokenReady(true);
      } catch (err) {
        if (cancelled) return;
        // "Redirecting" is expected — page is navigating away
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Redirecting')) return;
        setError(
          msg || 'Failed to acquire Fabric API token.'
        );
      } finally {
        if (!cancelled) setTokenLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.email]);

  const fetchWorkspaces = useCallback(async () => {
    setLoadingWorkspaces(true);
    setError(null);
    try {
      const ws = await listWorkspaces();
      setWorkspaces(ws);
      if (ws.length > 0) {
        setSelectedWorkspace((prev) => prev || ws[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspaces');
    } finally {
      setLoadingWorkspaces(false);
    }
  }, []);

  useEffect(() => {
    if (tokenReady) {
      void fetchWorkspaces();
    }
  }, [tokenReady, fetchWorkspaces]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkspace || !itemName.trim() || !itemType) return;

    setCreating(true);
    setError(null);
    setResult(null);

    try {
      const res = await createItem(
        selectedWorkspace,
        itemName.trim(),
        itemType,
        itemDescription.trim() || undefined
      );
      setResult(res);
      setItemName('');
      setItemDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create item');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-fabric-surface)]">
      {/* Fabric-style dark header */}
      <header className="flex items-center justify-between px-6 py-3 bg-[var(--color-fabric-nav)] text-white shadow-md">
        <div className="flex items-center gap-3">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="opacity-90">
            <rect x="1" y="1" width="8" height="8" rx="1.5" fill="#0078d4"/>
            <rect x="11" y="1" width="8" height="8" rx="1.5" fill="#50e6ff"/>
            <rect x="1" y="11" width="8" height="8" rx="1.5" fill="#117865"/>
            <rect x="11" y="11" width="8" height="8" rx="1.5" fill="#ffb900"/>
          </svg>
          <h1 className="text-base font-semibold tracking-tight">
            Fabric Control Plane
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {user?.email && (
            <span className="text-xs text-gray-300">{user.email}</span>
          )}
          <button
            onClick={() => void signOut()}
            className="text-xs text-gray-400 hover:text-white transition-colors"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-8 space-y-6">
        {/* Connection Status */}
        {tokenLoading && (
          <section className="bg-[var(--color-fabric-card)] rounded-lg border border-[var(--color-fabric-border)] p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="animate-spin h-4 w-4 border-2 border-[var(--color-fabric-primary)] border-t-transparent rounded-full" />
              <span className="text-sm text-[var(--color-fabric-text-secondary)]">
                Connecting to Fabric API...
              </span>
            </div>
          </section>
        )}

        {tokenReady && (
          <section className="bg-[#f0fdf4] rounded-lg border border-[#bbf7d0] px-4 py-3 flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-[var(--color-fabric-success)]" />
            <span className="text-sm text-[var(--color-fabric-success)] font-medium">
              Connected to Fabric API
            </span>
          </section>
        )}

        {/* Create Item Form */}
        {tokenReady && (
          <section className="bg-[var(--color-fabric-card)] rounded-lg border border-[var(--color-fabric-border)] shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-fabric-border)] bg-gray-50/50">
              <h2 className="text-sm font-semibold text-[var(--color-fabric-text)] uppercase tracking-wide">
                Create Fabric Item
              </h2>
            </div>

            <form onSubmit={(e) => void handleCreate(e)} className="px-6 py-5 space-y-5">
              {/* Workspace */}
              <div>
                <label className="block text-xs font-medium text-[var(--color-fabric-text-secondary)] mb-1.5 uppercase tracking-wide">
                  Workspace
                </label>
                {loadingWorkspaces ? (
                  <div className="flex items-center gap-2 py-2">
                    <div className="animate-spin h-3 w-3 border-2 border-[var(--color-fabric-primary)] border-t-transparent rounded-full" />
                    <span className="text-xs text-[var(--color-fabric-text-secondary)]">Loading...</span>
                  </div>
                ) : (
                  <select
                    value={selectedWorkspace}
                    onChange={(e) => setSelectedWorkspace(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-fabric-border)] bg-white px-3 py-2 text-sm text-[var(--color-fabric-text)] focus:border-[var(--color-fabric-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-fabric-primary)]"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.displayName}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Item Type */}
              <div>
                <label className="block text-xs font-medium text-[var(--color-fabric-text-secondary)] mb-1.5 uppercase tracking-wide">
                  Item Type
                </label>
                <select
                  value={itemType}
                  onChange={(e) =>
                    setItemType(e.target.value as FabricItemType)
                  }
                  className="w-full rounded-md border border-[var(--color-fabric-border)] bg-white px-3 py-2 text-sm text-[var(--color-fabric-text)] focus:border-[var(--color-fabric-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-fabric-primary)]"
                >
                  {FABRIC_ITEM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Item Name */}
              <div>
                <label className="block text-xs font-medium text-[var(--color-fabric-text-secondary)] mb-1.5 uppercase tracking-wide">
                  Name
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="My New Item"
                  className="w-full rounded-md border border-[var(--color-fabric-border)] bg-white px-3 py-2 text-sm text-[var(--color-fabric-text)] placeholder:text-gray-400 focus:border-[var(--color-fabric-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-fabric-primary)]"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-[var(--color-fabric-text-secondary)] mb-1.5 uppercase tracking-wide">
                  Description{' '}
                  <span className="text-gray-400 font-normal normal-case">(optional)</span>
                </label>
                <input
                  type="text"
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  placeholder="Optional description..."
                  className="w-full rounded-md border border-[var(--color-fabric-border)] bg-white px-3 py-2 text-sm text-[var(--color-fabric-text)] placeholder:text-gray-400 focus:border-[var(--color-fabric-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-fabric-primary)]"
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={!selectedWorkspace || !itemName.trim() || creating}
                className="w-full rounded-md bg-[var(--color-fabric-primary)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-fabric-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
              >
                {creating ? 'Creating...' : 'Create Item'}
              </button>
            </form>
          </section>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-2">
            <svg className="w-4 h-4 text-[var(--color-fabric-error)] mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd"/>
            </svg>
            <p className="text-sm text-[var(--color-fabric-error)]">{error}</p>
          </div>
        )}

        {/* Success */}
        {result && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-4 h-4 text-[var(--color-fabric-success)]" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd"/>
              </svg>
              <span className="text-sm font-medium text-[var(--color-fabric-success)]">Item created successfully</span>
            </div>
            <pre className="text-xs text-gray-700 bg-gray-100 rounded-md p-3 overflow-auto font-mono">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
        )}
      </main>
    </div>
  );
}
