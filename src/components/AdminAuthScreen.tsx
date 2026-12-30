import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, ArrowLeft } from 'lucide-react';
import { ChromeCrownIcon } from './ChromeCrownLogo';

interface AuthStatus {
  setupRequired: boolean;
  totpEnabled: boolean;
  loginHint: string;
  telegramIdRequired: boolean;
}

interface AdminAuthScreenProps {
  onAuthenticated: (session: { token: string; login: string; role: string; telegramId: string }) => void;
  onBackToStore: () => void;
}

export function AdminAuthScreen({ onAuthenticated, onBackToStore }: AdminAuthScreenProps) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [login, setLogin] = useState('owner');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [telegramId, setTelegramId] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((data: AuthStatus) => {
        setStatus(data);
        if (data.loginHint) setLogin(data.loginHint);
      })
      .catch(() => setError('Не удалось проверить статус доступа.'));
  }, []);

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Пароль должен содержать не менее 8 символов.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password, telegramId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Ошибка активации.');
      } else {
        onAuthenticated(data);
      }
    } catch {
      setError('Ошибка соединения с сервером.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password, telegramId, totpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Доступ запрещён.');
      } else {
        onAuthenticated(data);
      }
    } catch {
      setError('Ошибка соединения с сервером.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md glass-panel rounded-2xl p-8">
        <div className="flex flex-col items-center text-center mb-8">
          <ChromeCrownIcon size={38} glow className="mb-3" />
          <h1 className="font-display text-lg font-bold tracking-[0.12em] chrome-text">
            {status?.setupRequired ? 'АКТИВАЦИЯ ВЛАДЕЛЬЦА' : 'ПАНЕЛЬ УПРАВЛЕНИЯ'}
          </h1>
          <p className="text-sm text-[#BFC3C8] mt-2 leading-relaxed">
            {status?.setupRequired
              ? 'Первичная настройка доступа. Укажите логин, пароль и числовой Telegram ID владельца.'
              : 'Закрытый раздел. Доступ только для владельца ARTIKSHOP.'}
          </p>
        </div>

        {!status ? (
          <p className="text-center text-sm text-[#8A8F96] py-6">Проверка параметров доступа…</p>
        ) : status.setupRequired ? (
          <form onSubmit={handleClaim} className="space-y-4">
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Логин владельца</label>
              <input
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] focus:outline-none focus:border-[#BFC3C8]"
                placeholder="owner"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Telegram ID владельца (числовой)</label>
              <input
                required
                value={telegramId}
                onChange={(e) => setTelegramId(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] font-mono tabular-nums focus:outline-none focus:border-[#BFC3C8]"
                placeholder="Например: 5923346271"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Пароль (от 8 символов)</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] focus:outline-none focus:border-[#BFC3C8]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Повторите пароль</label>
              <input
                required
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] focus:outline-none focus:border-[#BFC3C8]"
              />
            </div>

            {error && (
              <p className="text-xs text-[#F7F8FA] bg-[#1D1E21] border border-[#55585D] rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full chrome-btn-primary rounded-lg py-3 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck size={16} />
              {loading ? 'Активация…' : 'Активировать доступ владельца'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Логин</label>
              <input
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] focus:outline-none focus:border-[#BFC3C8]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Telegram ID владельца</label>
              <input
                required={status.telegramIdRequired}
                value={telegramId}
                onChange={(e) => setTelegramId(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] font-mono tabular-nums focus:outline-none focus:border-[#BFC3C8]"
                placeholder="Числовой ID"
              />
            </div>
            <div>
              <label className="block text-xs text-[#BFC3C8] mb-1.5">Пароль</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] focus:outline-none focus:border-[#BFC3C8]"
              />
            </div>
            {status.totpEnabled && (
              <div>
                <label className="block text-xs text-[#BFC3C8] mb-1.5">Код 2FA (6 цифр)</label>
                <input
                  required
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-[#2F3237] text-sm text-[#F7F8FA] font-mono tracking-[0.25em] tabular-nums focus:outline-none focus:border-[#BFC3C8]"
                  placeholder="000000"
                />
              </div>
            )}

            {error && (
              <p className="text-xs text-[#F7F8FA] bg-[#1D1E21] border border-[#55585D] rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full chrome-btn-primary rounded-lg py-3 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Lock size={15} />
              {loading ? 'Проверка…' : 'Войти'}
            </button>
          </form>
        )}

        <button
          onClick={onBackToStore}
          className="mt-6 w-full inline-flex items-center justify-center gap-2 text-xs text-[#8A8F96] hover:text-[#E5E7EB] transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          Вернуться в магазин
        </button>
      </div>
    </div>
  );
}
