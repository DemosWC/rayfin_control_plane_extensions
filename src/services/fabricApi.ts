const FABRIC_API_BASE = 'https://api.fabric.microsoft.com/v1';

let _accessToken: string | null = null;

/** Set the Fabric API access token for subsequent calls. */
export function setFabricToken(token: string) {
  _accessToken = token;
}

/** Clear the stored token. */
export function clearFabricToken() {
  _accessToken = null;
}

/** Check if a token is currently set. */
export function hasFabricToken(): boolean {
  return !!_accessToken;
}

async function fabricFetch<T>(path: string, options?: RequestInit): Promise<T> {
  if (!_accessToken) {
    throw new Error('No Fabric API token set. Please provide a token first.');
  }

  const res = await fetch(`${FABRIC_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${_accessToken}`,
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Fabric API ${res.status}: ${body}`);
  }

  if (res.status === 202) {
    // Long-running operation — item creation accepted
    return { status: 'accepted', location: res.headers.get('Location') } as T;
  }

  return res.json() as Promise<T>;
}

// --- Types ---

export interface FabricWorkspace {
  id: string;
  displayName: string;
  description?: string;
  type: string;
  capacityId?: string;
}

export interface FabricItem {
  id: string;
  displayName: string;
  type: string;
  description?: string;
}

export interface CreateItemResult {
  id?: string;
  displayName?: string;
  type?: string;
  status?: string;
  location?: string | null;
}

// --- API calls ---

export async function listWorkspaces(): Promise<FabricWorkspace[]> {
  const result = await fabricFetch<{ value: FabricWorkspace[] }>('/workspaces');
  return result.value;
}

export async function listItems(workspaceId: string): Promise<FabricItem[]> {
  const result = await fabricFetch<{ value: FabricItem[] }>(
    `/workspaces/${encodeURIComponent(workspaceId)}/items`
  );
  return result.value;
}

export async function createItem(
  workspaceId: string,
  displayName: string,
  type: string,
  description?: string
): Promise<CreateItemResult> {
  const body: Record<string, string> = { displayName, type };
  if (description) body.description = description;

  return fabricFetch<CreateItemResult>(
    `/workspaces/${encodeURIComponent(workspaceId)}/items`,
    { method: 'POST', body: JSON.stringify(body) }
  );
}

/** Well-known Fabric item types available for creation. */
export const FABRIC_ITEM_TYPES = [
  'Notebook',
  'Lakehouse',
  'Warehouse',
  'DataPipeline',
  'SemanticModel',
  'Report',
  'Eventstream',
  'KQLDatabase',
  'KQLQueryset',
  'MLModel',
  'MLExperiment',
  'Environment',
  'SparkJobDefinition',
] as const;

export type FabricItemType = (typeof FABRIC_ITEM_TYPES)[number];
