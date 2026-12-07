import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import {
  Key,
  Plus,
  Copy,
  Trash2,
  Pencil,
  CheckCircle,
  Clock,
  Shield,
  AlertTriangle,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pageVariants, listItemVariants } from '@/lib/motion';
import { authenticatedFetch } from '@/lib/utils/api-client';

interface ApiKeyItem {
  id: string;
  name: string;
  permissions: string[];
  projectId?: string;
  isActive: boolean;
  lastUsedAt?: string;
  usageCount: number;
  expiresAt?: string;
  createdAt: string;
}

const PERMISSION_OPTIONS = [
  { value: 'read:translations', label: 'Read Translations' },
  { value: 'write:translations', label: 'Write Translations' },
  { value: 'read:projects', label: 'Read Projects' },
  { value: 'write:projects', label: 'Write Projects' },
  { value: 'read:keys', label: 'Read Keys' },
  { value: 'write:keys', label: 'Write Keys' },
  { value: 'admin:all', label: 'Admin (All Permissions)' },
];

/** The only scope a key that ships inside an app (KotoProvider) should have. */
const SDK_PERMISSIONS = ['read:translations'];

/** True if the key can change data, so it must never ship inside an app. */
const isSecretKey = (permissions: string[]) => permissions.some((p) => !p.startsWith('read:'));

function SecretKeyWarning() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <p className="text-xs text-foreground">
        This key can change your data. Keep it secret: use it only on a server or in CI, never in a
        web or mobile app, where anyone can extract it.
      </p>
    </div>
  );
}

export default function ApiKeysPage() {
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyValue, setNewKeyValue] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [editingKey, setEditingKey] = useState<ApiKeyItem | null>(null);

  const fetchKeys = async () => {
    try {
      setLoading(true);
      const res = await authenticatedFetch('/api/user/api-keys');
      const data = await res.json();
      if (data.success) {
        setApiKeys(data.apiKeys || []);
      }
    } catch (error) {
      console.error('Error fetching API keys:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKeys();
  }, []);

  const handleRevoke = async (keyId: string) => {
    try {
      const res = await authenticatedFetch(`/api/user/api-keys/${keyId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setApiKeys((prev) => prev.filter((k) => k.id !== keyId));
      }
    } catch (error) {
      console.error('Error revoking key:', error);
    }
  };

  const handleKeyCreated = (key: string) => {
    setNewKeyValue(key);
    setShowCreateModal(false);
    fetchKeys();
  };

  const copyKey = () => {
    if (newKeyValue) {
      navigator.clipboard.writeText(newKeyValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Never';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="w-full"
    >
      <div className="w-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-foreground">API Keys</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage API keys for programmatic access to your projects
            </p>
          </div>
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4" />
            Create API Key
          </Button>
        </div>

        {/* New Key Banner */}
        {newKeyValue && (
          <div className="mb-6 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-green-400 mb-1">
                  API key created successfully
                </p>
                <p className="text-xs text-muted-foreground mb-3">
                  Copy this key now. You won't be able to see it again.
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 bg-background border border-border rounded text-sm font-mono break-all">
                    {newKeyValue}
                  </code>
                  <button
                    onClick={copyKey}
                    className="px-3 py-2 bg-card border border-border rounded hover:bg-accent"
                  >
                    {copied ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              <button onClick={() => setNewKeyValue(null)}>
                <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
              </button>
            </div>
          </div>
        )}

        {/* Keys List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="bg-card border border-border rounded-lg p-4">
                <div className="h-5 w-48 bg-muted rounded animate-pulse mb-2" />
                <div className="h-3 w-32 bg-muted rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : apiKeys.length === 0 ? (
          <div className="text-center py-12 bg-card border border-border rounded-lg">
            <Key className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground mb-1">No API keys yet</p>
            <p className="text-xs text-muted-foreground">
              Create an API key to access the platform programmatically
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {apiKeys.map((key) => (
              <motion.div
                key={key.id}
                variants={listItemVariants}
                className="bg-card border border-border rounded-lg p-4"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium">{key.name}</h3>
                      {key.isActive ? (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs rounded-full bg-green-500/10 text-green-500">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs rounded-full bg-red-500/10 text-red-500">
                          Revoked
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 mb-2">
                      {key.permissions.map((perm) => (
                        <span
                          key={perm}
                          className="inline-flex items-center px-2 py-0.5 text-xs rounded bg-muted text-muted-foreground"
                        >
                          {perm}
                        </span>
                      ))}
                      {isSecretKey(key.permissions) && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded bg-warning/10 text-warning"
                          title="Can change data. Never use this key in a web or mobile app."
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Secret: server only
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Created {formatDate(key.createdAt)}
                      </span>
                      <span>Last used: {formatDate(key.lastUsedAt)}</span>
                      <span>{key.usageCount} requests</span>
                      {key.expiresAt && (
                        <span className="flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Expires {formatDate(key.expiresAt)}
                        </span>
                      )}
                    </div>
                  </div>
                  {key.isActive && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditingKey(key)}
                        className="p-2 text-muted-foreground hover:bg-accent hover:text-foreground rounded"
                        title="Edit name & permissions"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleRevoke(key.id)}
                        className="p-2 text-red-500 hover:bg-red-500/10 rounded"
                        title="Revoke key"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Usage Info */}
        <div className="mt-8 p-4 bg-card border border-border rounded-lg">
          <h3 className="text-sm font-medium mb-2 flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Using your API key
          </h3>
          <p className="text-xs text-muted-foreground mb-2">
            Keys used by the SDK in a web or mobile app are visible to anyone, so they must be
            read-only (<code className="font-mono">read:translations</code>). Include your API key in
            requests using one of these methods:
          </p>
          <div className="space-y-2">
            <code className="block px-3 py-2 bg-background border border-border rounded text-xs font-mono">
              curl -H &quot;X-API-Key: hms_live_...&quot; {typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3008'}/api/projects
            </code>
            <code className="block px-3 py-2 bg-background border border-border rounded text-xs font-mono">
              curl -H &quot;Authorization: Bearer hms_live_...&quot; {typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3008'}/api/projects
            </code>
          </div>
        </div>

        {/* Create Modal */}
        {showCreateModal && (
          <CreateApiKeyModal
            onClose={() => setShowCreateModal(false)}
            onCreated={handleKeyCreated}
          />
        )}

        {/* Edit Modal */}
        {editingKey && (
          <EditApiKeyModal
            apiKey={editingKey}
            onClose={() => setEditingKey(null)}
            onSaved={() => {
              setEditingKey(null);
              fetchKeys();
            }}
          />
        )}
      </div>
    </motion.div>
  );
}

function CreateApiKeyModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (key: string) => void;
}) {
  const [name, setName] = useState('');
  // Default to the read-only SDK preset: most keys end up inside an app.
  const [keyType, setKeyType] = useState<'sdk' | 'custom'>('sdk');
  const [permissions, setPermissions] = useState<string[]>(SDK_PERMISSIONS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseKeyType = (type: 'sdk' | 'custom') => {
    setKeyType(type);
    if (type === 'sdk') setPermissions(SDK_PERMISSIONS);
  };

  const togglePermission = (perm: string) => {
    if (perm === 'admin:all') {
      setPermissions((prev) =>
        prev.includes('admin:all') ? [] : ['admin:all']
      );
      return;
    }
    setPermissions((prev) => {
      const filtered = prev.filter((p) => p !== 'admin:all');
      return filtered.includes(perm)
        ? filtered.filter((p) => p !== perm)
        : [...filtered, perm];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await authenticatedFetch('/api/user/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, permissions }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to create API key');
      }

      onCreated(data.apiKey.key);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-overlay backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-card border border-border rounded-xl p-6 max-w-md w-full shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-semibold mb-4">Create API Key</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-500">{error}</p>}

          <div>
            <label htmlFor="keyName" className="block text-sm font-medium mb-1">
              Key Name
            </label>
            <input
              id="keyName"
              type="text"
              required
              className="w-full px-3 py-2 bg-background text-foreground border border-input rounded-lg shadow-xs transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., CI/CD Pipeline, Mobile App"
            />
          </div>

          <fieldset>
            <legend className="block text-sm font-medium mb-2">Key type</legend>
            <div className="space-y-2">
              <label className="flex items-start gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="keyType"
                  checked={keyType === 'sdk'}
                  onChange={() => chooseKeyType('sdk')}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">SDK key (read-only)</span>
                  <span className="block text-xs text-muted-foreground">
                    For the SDK in your web or mobile app. Can only read translations, so it is safe
                    to ship.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="keyType"
                  checked={keyType === 'custom'}
                  onChange={() => chooseKeyType('custom')}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">Custom permissions</span>
                  <span className="block text-xs text-muted-foreground">
                    For servers and CI, e.g. importing translations.
                  </span>
                </span>
              </label>
            </div>
          </fieldset>

          {keyType === 'custom' && (
            <div>
              <label className="block text-sm font-medium mb-2">Permissions</label>
              <div className="space-y-2">
                {PERMISSION_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={permissions.includes(opt.value) || permissions.includes('admin:all')}
                      onChange={() => togglePermission(opt.value)}
                      disabled={opt.value !== 'admin:all' && permissions.includes('admin:all')}
                      className="rounded border-input"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {keyType === 'custom' && isSecretKey(permissions) && <SecretKeyWarning />}

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-input rounded-md hover:bg-accent"
              disabled={submitting}
            >
              Cancel
            </button>
            <Button type="submit" disabled={submitting || permissions.length === 0}>
              {submitting ? 'Creating...' : 'Create Key'}
            </Button>
          </div>
        </form>
      </motion.div>
    </motion.div>,
    document.body
  );
}

function EditApiKeyModal({
  apiKey,
  onClose,
  onSaved,
}: {
  apiKey: ApiKeyItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(apiKey.name);
  const [permissions, setPermissions] = useState<string[]>(apiKey.permissions);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const togglePermission = (perm: string) => {
    if (perm === 'admin:all') {
      setPermissions((prev) => (prev.includes('admin:all') ? [] : ['admin:all']));
      return;
    }
    setPermissions((prev) => {
      const filtered = prev.filter((p) => p !== 'admin:all');
      return filtered.includes(perm)
        ? filtered.filter((p) => p !== perm)
        : [...filtered, perm];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await authenticatedFetch(`/api/user/api-keys/${apiKey.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, permissions }),
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to update API key');
      }
      onSaved();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-overlay backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-card border border-border rounded-xl p-6 max-w-md w-full shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-semibold mb-1">Edit API Key</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Update the name and access scopes. The key value itself stays the same.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-500">{error}</p>}

          <div>
            <label htmlFor="editKeyName" className="block text-sm font-medium mb-1">
              Key Name
            </label>
            <input
              id="editKeyName"
              type="text"
              required
              className="w-full px-3 py-2 bg-background text-foreground border border-input rounded-lg shadow-xs transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Permissions</label>
            <div className="space-y-2">
              {PERMISSION_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2 text-sm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={permissions.includes(opt.value) || permissions.includes('admin:all')}
                    onChange={() => togglePermission(opt.value)}
                    disabled={opt.value !== 'admin:all' && permissions.includes('admin:all')}
                    className="rounded border-input"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          {isSecretKey(permissions) && <SecretKeyWarning />}

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-input rounded-md hover:bg-accent"
              disabled={submitting}
            >
              Cancel
            </button>
            <Button type="submit" disabled={submitting || permissions.length === 0}>
              {submitting ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </motion.div>
    </motion.div>,
    document.body
  );
}
