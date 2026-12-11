import { useCallback, useEffect, useState } from 'react';
import type {
  AdminStats,
  AdminUserSummary,
  AuthResponse,
  HealthResponse,
  Report,
} from '@chula/shared-types';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';
const TOKEN_KEY = 'chula.admin.token';
const ROLE_KEY = 'chula.admin.role';

interface HealthState {
  loading: boolean;
  health?: HealthResponse;
  requestId?: string;
  error?: string;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = window.localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'message' in body
        ? String((body as { message: unknown }).message)
        : `A API respondeu ${response.status}`;
    throw new Error(message);
  }
  return body as T;
}

export function App(): React.JSX.Element {
  const [healthState, setHealthState] = useState<HealthState>({ loading: true });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string | null>(() => window.localStorage.getItem(ROLE_KEY));
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState('');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    setHealthState({ loading: true });
    try {
      const response = await fetch(`${API_URL}/health`, { headers: { Accept: 'application/json' } });
      const body = (await response.json()) as HealthResponse;
      setHealthState({
        loading: false,
        health: body,
        requestId: response.headers.get('x-request-id') ?? undefined,
        error: response.ok ? undefined : `A API respondeu ${response.status}`,
      });
    } catch (error) {
      setHealthState({
        loading: false,
        error: error instanceof Error ? error.message : 'Falha de rede',
      });
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    setAdminError(null);
    try {
      const [reportList, userList] = await Promise.all([
        apiFetch<Report[]>('/admin/reports?status=OPEN'),
        apiFetch<AdminUserSummary[]>('/admin/users?limit=20'),
      ]);
      setReports(reportList);
      setUsers(userList);
      const storedRole = window.localStorage.getItem(ROLE_KEY);
      if (storedRole === 'ADMIN') {
        setStats(await apiFetch<AdminStats>('/admin/stats'));
      }
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Falha ao carregar dados admin');
    }
  }, []);

  useEffect(() => {
    void checkHealth();
    if (window.localStorage.getItem(TOKEN_KEY)) void loadAdminData();
  }, [checkHealth, loadAdminData]);

  const login = async (): Promise<void> => {
    setBusy(true);
    setSessionError(null);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, deviceLabel: 'admin-web' }),
      });
      const body = (await response.json().catch(() => undefined)) as AuthResponse | { message?: string };
      if (!response.ok) {
        throw new Error(
          typeof body === 'object' && body !== null && 'message' in body && body.message
            ? body.message
            : 'Falha de início de sessão',
        );
      }
      const auth = body as AuthResponse;
      if (auth.user.role !== 'ADMIN' && auth.user.role !== 'SUPORTE') {
        throw new Error('Esta conta não tem papel de administração.');
      }
      window.localStorage.setItem(TOKEN_KEY, auth.accessToken);
      window.localStorage.setItem(ROLE_KEY, auth.user.role);
      setRole(auth.user.role);
      setPassword('');
      await loadAdminData();
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : 'Falha de início de sessão');
    } finally {
      setBusy(false);
    }
  };

  const logout = (): void => {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(ROLE_KEY);
    setRole(null);
    setReports([]);
    setUsers([]);
    setStats(null);
  };

  const resolveReport = async (reportId: string, outcome: 'dismiss' | 'uphold'): Promise<void> => {
    setAdminError(null);
    try {
      await apiFetch(`/admin/reports/${reportId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ outcome, note: reason.trim() || undefined }),
      });
      await loadAdminData();
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Falha ao resolver denúncia');
    }
  };

  const searchUsers = async (): Promise<void> => {
    setAdminError(null);
    try {
      const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}&limit=20` : '?limit=20';
      setUsers(await apiFetch<AdminUserSummary[]>(`/admin/users${query}`));
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Falha na pesquisa');
    }
  };

  const suspendUser = async (user: AdminUserSummary): Promise<void> => {
    if (!reason.trim()) {
      setAdminError('Indique um motivo antes de suspender/reativar.');
      return;
    }
    setAdminError(null);
    try {
      const action = user.status === 'SUSPENDED' ? 'reactivate' : 'suspend';
      await apiFetch(`/admin/users/${user.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() }),
      });
      await loadAdminData();
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Falha na ação sobre o utilizador');
    }
  };

  const loggedIn = role !== null;

  return (
    <main className="shell">
      <header className="hero">
        <p className="eyebrow">PAP EPVC 2026/2027</p>
        <h1>Chula Aí — Administração</h1>
        <p className="subtitle">
          Painel de operação do MVP (Volume XI): denúncias e RoadWatch, pesquisa mascarada de
          utilizadores e, para ADMIN, estatísticas e auditoria. Sem contactos nem detalhe financeiro.
        </p>
      </header>

      <section className="card" aria-live="polite">
        <div className="card-head">
          <h2>Estado da API</h2>
          <button type="button" onClick={() => void checkHealth()} disabled={healthState.loading}>
            {healthState.loading ? 'A verificar…' : 'Verificar agora'}
          </button>
        </div>
        {healthState.error ? (
          <p className="error">{healthState.error}</p>
        ) : healthState.health ? (
          <dl className="grid">
            <div>
              <dt>Estado</dt>
              <dd className={healthState.health.status === 'ok' ? 'ok' : 'warn'}>{healthState.health.status}</dd>
            </div>
            <div>
              <dt>Base de dados</dt>
              <dd>{healthState.health.checks.database}</dd>
            </div>
            <div>
              <dt>Versão</dt>
              <dd>{healthState.health.version}</dd>
            </div>
            <div>
              <dt>requestId</dt>
              <dd className="mono">{healthState.requestId ?? '—'}</dd>
            </div>
          </dl>
        ) : (
          <p>A carregar…</p>
        )}
      </section>

      {!loggedIn ? (
        <section className="card">
          <h2>Início de sessão do operador</h2>
          {sessionError ? <p className="error">{sessionError}</p> : null}
          <label className="field">
            E-mail
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="username" />
          </label>
          <label className="field">
            Palavra-passe
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
              onKeyDown={(event) => {
                if (event.key === 'Enter') void login();
              }}
            />
          </label>
          <button type="button" onClick={() => void login()} disabled={busy}>
            {busy ? 'A entrar…' : 'Entrar'}
          </button>
        </section>
      ) : (
        <>
          <section className="card">
            <div className="card-head">
              <h2>Sessão: {role}</h2>
              <button type="button" onClick={logout}>
                Terminar sessão
              </button>
            </div>
            <label className="field">
              Motivo para ações sensíveis
              <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Registado em auditoria" />
            </label>
            {adminError ? <p className="error">{adminError}</p> : null}
          </section>

          <section className="card">
            <h2>Denúncias abertas</h2>
            {reports.length === 0 ? <p>Sem denúncias abertas.</p> : null}
            {reports.map((report) => (
              <div key={report.id} className="row">
                <div>
                  <strong>{report.targetKind}</strong> · {report.reason}
                  <div className="mono">{report.targetId}</div>
                </div>
                <div className="row-actions">
                  <button type="button" onClick={() => void resolveReport(report.id, 'dismiss')}>
                    Arquivar
                  </button>
                  <button type="button" onClick={() => void resolveReport(report.id, 'uphold')}>
                    Remover alerta
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="card">
            <h2>Utilizadores (mascarado para SUPORTE)</h2>
            <label className="field">
              Pesquisar
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="E-mail ou nome" />
            </label>
            <button type="button" onClick={() => void searchUsers()}>
              Pesquisar
            </button>
            {users.map((user) => (
              <div key={user.id} className="row">
                <div>
                  <strong>{user.displayName}</strong> · {user.email} · {user.role} · {user.status}
                </div>
                {role === 'ADMIN' ? (
                  <button type="button" onClick={() => void suspendUser(user)}>
                    {user.status === 'SUSPENDED' ? 'Reativar' : 'Suspender'}
                  </button>
                ) : null}
              </div>
            ))}
          </section>

          {stats ? (
            <section className="card">
              <h2>Estatísticas (ADMIN)</h2>
              <dl className="grid">
                <div><dt>Utilizadores</dt><dd>{stats.usersTotal}</dd></div>
                <div><dt>Viagens</dt><dd>{stats.ridesTotal}</dd></div>
                <div><dt>Alertas ativos</dt><dd>{stats.roadEventsActive}</dd></div>
                <div><dt>Denúncias abertas</dt><dd>{stats.reportsOpen}</dd></div>
              </dl>
            </section>
          ) : null}
        </>
      )}

      <footer className="foot">
        <span>API: {API_URL}</span>
        <span>OpenAPI: /api/docs</span>
      </footer>
    </main>
  );
}
