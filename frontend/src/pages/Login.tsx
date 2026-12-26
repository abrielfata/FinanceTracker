import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import api from '../lib/axios';
import { useAuthStore } from '../store/useAuthStore';

type LoginField = 'email' | 'password';

interface LoginErrorState {
  code: string;
  title: string;
  hint: string;
  tone: 'error' | 'warning';
  fields: LoginField[];
  registerEmail?: string;
}

interface ApiErrorPayload {
  message?: string;
  code?: string;
  fields?: string[];
  fieldErrors?: Record<string, string>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
  'icloud.co': 'icloud.com',
};

function getEmailError(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'Email wajib diisi. Contoh: nama@email.com.';
  if (/\s/.test(value)) return 'Email tidak boleh ada spasi. Hapus spasi lalu coba lagi.';
  if (!value.includes('@')) return 'Email belum pakai "@". Contoh: nama@email.com.';
  const parts = value.split('@');
  if (parts.length > 2) return 'Email hanya boleh satu "@". Contoh: nama@email.com.';
  const [local, domain] = parts;
  if (!local) return 'Tulis nama sebelum "@". Contoh: budi@gmail.com.';
  if (!domain || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) {
    return 'Lengkapi domain email. Contoh: @gmail.com.';
  }
  if (!EMAIL_REGEX.test(value)) return 'Format email belum tepat. Contoh: nama@email.com.';
  return null;
}

function getPasswordError(raw: string): string | null {
  if (!raw) return 'Password wajib diisi.';
  if (!raw.trim()) return 'Password tidak boleh hanya spasi.';
  return null;
}

function getEmailTypoSuggestion(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  if (!EMAIL_REGEX.test(value)) return null;
  const [local, domain] = value.split('@');
  const suggestedDomain = COMMON_DOMAIN_TYPOS[domain];
  return suggestedDomain ? `${local}@${suggestedDomain}` : null;
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseRetryAfterSeconds(headers: Record<string, unknown> | undefined): number {
  const retryAfter = headers?.['retry-after'];
  if (retryAfter !== undefined) {
    const asNumber = Number(retryAfter);
    if (Number.isFinite(asNumber) && asNumber > 0) return Math.min(Math.ceil(asNumber), 900);
    const asDate = Date.parse(String(retryAfter));
    if (!Number.isNaN(asDate)) {
      const diffSec = Math.ceil((asDate - Date.now()) / 1000);
      if (diffSec > 0) return Math.min(diffSec, 900);
    }
  }
  const rateLimitReset = headers?.['ratelimit-reset'];
  if (rateLimitReset !== undefined) {
    const asNumber = Number(rateLimitReset);
    if (Number.isFinite(asNumber) && asNumber > 0) return Math.min(Math.ceil(asNumber), 900);
  }
  return 900;
}

const loginSchema = z.object({
  email: z.string().superRefine((val, ctx) => {
    const msg = getEmailError(val);
    if (msg) ctx.addIssue({ code: z.ZodIssueCode.custom, message: msg });
  }),
  password: z.string().superRefine((val, ctx) => {
    const msg = getPasswordError(val);
    if (msg) ctx.addIssue({ code: z.ZodIssueCode.custom, message: msg });
  }),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Login() {
  const [loginError, setLoginError] = useState<LoginErrorState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: { email: '', password: '' },
  });

  const emailField = register('email');
  const { onBlur: onPasswordBlur, ...passwordField } = register('password');
  const emailValue = watch('email');
  const passwordValue = watch('password');

  // Clear stale 401 alert once the user edits either field
  useEffect(() => {
    if (loginError?.code === 'INVALID_CREDENTIALS') {
      setLoginError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailValue, passwordValue]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          setLoginError((curr) => (curr?.code === 'RATE_LIMITED' ? null : curr));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const emailTypoSuggestion = useMemo(
    () => (errors.email ? null : getEmailTypoSuggestion(emailValue || '')),
    [emailValue, errors.email]
  );

  const emailHasError = Boolean(errors.email) || Boolean(loginError?.fields.includes('email'));
  const passwordHasError = Boolean(errors.password) || Boolean(loginError?.fields.includes('password'));

  const handlePasswordKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setIsCapsLockOn(e.getModifierState('CapsLock'));
  };

  const applyEmailSuggestion = () => {
    if (!emailTypoSuggestion) return;
    setValue('email', emailTypoSuggestion, { shouldValidate: true, shouldDirty: true });
    setFocus('password');
  };

  const onSubmit = async (data: LoginForm) => {
    if (cooldownSeconds > 0) return;

    const cleanEmail = data.email.trim();
    setLoginError(null);
    setIsLoading(true);

    try {
      const response = await api.post('/auth/login', { email: cleanEmail, password: data.password });
      setAuth(response.data.user, response.data.accessToken);
      toast.success('Berhasil masuk! Selamat datang kembali.');
      navigate('/');
    } catch (err: any) {
      const status: number | undefined = err?.response?.status;
      const payload: ApiErrorPayload = err?.response?.data || {};

      if (err?.code === 'ECONNABORTED') {
        const info: LoginErrorState = {
          code: 'TIMEOUT',
          title: 'Server lama merespons',
          hint: 'Bukan salah akun Anda — tunggu sebentar lalu coba lagi.',
          tone: 'warning',
          fields: [],
        };
        setLoginError(info);
        toast.error(info.title, { id: 'login-error', position: 'bottom-center' });
      } else if (!err?.response) {
        const info: LoginErrorState = {
          code: 'NETWORK_ERROR',
          title: 'Tidak ada koneksi ke server',
          hint: 'Cek koneksi internet Anda lalu coba lagi.',
          tone: 'warning',
          fields: [],
        };
        setLoginError(info);
        toast.error(info.title, { id: 'login-error', position: 'bottom-center' });
      } else if (status === 400) {
        const fieldErrors = payload.fieldErrors || {};
        const flagged: LoginField[] = [];
        (['email', 'password'] as LoginField[]).forEach((field) => {
          if (fieldErrors[field]) {
            flagged.push(field);
            setError(field, { type: 'server', message: fieldErrors[field] });
          }
        });
        if (flagged[0]) {
          setFocus(flagged[0]);
        } else {
          setLoginError({
            code: 'VALIDATION_ERROR',
            title: payload.message || 'Data belum valid',
            hint: 'Periksa kembali email dan password Anda.',
            tone: 'error',
            fields: [],
          });
        }
        toast.error(payload.message || 'Data belum valid', { id: 'login-error', position: 'bottom-center' });
      } else if (status === 401) {
        const serverFields = (payload.fields || ['email', 'password']).filter(
          (f): f is LoginField => f === 'email' || f === 'password'
        );
        setLoginError({
          code: 'INVALID_CREDENTIALS',
          title: 'Email atau password salah',
          hint: 'Cek ejaan email dan password (gunakan ikon mata).',
          tone: 'error',
          fields: serverFields.length > 0 ? serverFields : ['email', 'password'],
          registerEmail: cleanEmail,
        });
        toast.error('Email atau password salah', { id: 'login-error', position: 'bottom-center' });
      } else if (status === 429) {
        setCooldownSeconds(parseRetryAfterSeconds(err?.response?.headers));
        const info: LoginErrorState = {
          code: 'RATE_LIMITED',
          title: 'Terlalu banyak percobaan',
          hint: 'Tunggu sampai hitung mundur selesai lalu coba lagi.',
          tone: 'warning',
          fields: [],
        };
        setLoginError(info);
        toast.error(info.title, { id: 'login-error', position: 'bottom-center' });
      } else if (status && status >= 500) {
        const info: LoginErrorState = {
          code: 'SERVER_ERROR',
          title: `Server sedang gangguan (${status})`,
          hint: 'Bukan salah akun Anda — coba lagi beberapa saat.',
          tone: 'warning',
          fields: [],
        };
        setLoginError(info);
        toast.error(info.title, { id: 'login-error', position: 'bottom-center' });
      } else {
        const info: LoginErrorState = {
          code: 'UNKNOWN_ERROR',
          title: payload.message || 'Gagal masuk',
          hint: status ? `Kode ${status}. Muat ulang halaman lalu coba lagi.` : 'Coba lagi beberapa saat.',
          tone: 'error',
          fields: [],
        };
        setLoginError(info);
        toast.error(info.title, { id: 'login-error', position: 'bottom-center' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F0] flex flex-col justify-center items-center px-4 py-6 sm:px-6 lg:px-8">
      <div className="w-full max-w-md mx-auto space-y-5">
        {/* Header Branding */}
        <div className="text-center space-y-1.5">
          <img
            src="/logo.png"
            alt="FiTrack Logo"
            className="w-16 h-16 sm:w-18 sm:h-18 object-contain mx-auto mb-1 drop-shadow-md"
          />
          <h1 className="font-headline text-3xl font-black text-on-surface tracking-tight">FiTrack</h1>
          <p className="font-body text-sm text-on-surface-variant">
            Masuk ke akun Anda untuk mengelola keuangan
          </p>
        </div>

        {/* Card Form */}
        <div className="bg-surface-container-lowest py-7 px-6 sm:px-9 rounded-3xl shadow-premium border border-gray-200">
          <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
            {loginError && (
              <div
                role="alert"
                className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-xs border animate-fade-in ${
                  loginError.tone === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-red-50 border-red-200 text-error'
                }`}
              >
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                  {loginError.tone === 'warning' ? 'warning' : 'error'}
                </span>
                <div className="space-y-0.5 leading-relaxed">
                  <p className="font-bold text-sm leading-snug">{loginError.title}</p>
                  <p className="text-on-surface-variant">
                    {loginError.hint}
                    {loginError.code === 'RATE_LIMITED' && cooldownSeconds > 0 && (
                      <span className="font-semibold text-amber-900 tabular-nums">
                        {' '}({formatCountdown(cooldownSeconds)})
                      </span>
                    )}
                    {loginError.registerEmail && (
                      <>
                        {' '}
                        <Link
                          to="/register"
                          state={{ email: loginError.registerEmail }}
                          className="font-semibold text-primary hover:underline whitespace-nowrap"
                        >
                          Daftar baru?
                        </Link>
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5"
              >
                Alamat Email
              </label>
              <div className="relative">
                <span
                  className={`material-symbols-outlined text-[19px] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                    emailHasError ? 'text-error' : 'text-outline'
                  }`}
                >
                  mail
                </span>
                <input
                  {...emailField}
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="nama@email.com"
                  aria-invalid={emailHasError}
                  aria-describedby={
                    errors.email
                      ? 'email-error'
                      : emailTypoSuggestion
                      ? 'email-suggestion'
                      : undefined
                  }
                  className={`appearance-none block w-full pl-11 pr-4 py-3 border ${
                    emailHasError
                      ? 'border-error ring-1 ring-red-200 bg-red-50/40 focus:border-error focus:ring-2 focus:ring-red-200'
                      : 'border-outline-variant bg-white focus:border-primary focus:ring-2 focus:ring-[#003527]/15'
                  } rounded-xl shadow-sm placeholder-gray-500 focus:outline-none text-sm text-on-surface transition-all`}
                />
              </div>

              {errors.email ? (
                <p id="email-error" className="mt-1.5 text-xs font-medium text-error">
                  {errors.email.message}
                </p>
              ) : emailTypoSuggestion ? (
                <p id="email-suggestion" className="mt-1.5 text-xs text-amber-800">
                  Maksud Anda{' '}
                  <button
                    type="button"
                    onClick={applyEmailSuggestion}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    {emailTypoSuggestion}
                  </button>
                  ?
                </p>
              ) : null}
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <span
                  className={`material-symbols-outlined text-[19px] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                    passwordHasError ? 'text-error' : 'text-outline'
                  }`}
                >
                  lock
                </span>
                <input
                  {...passwordField}
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  onKeyDown={handlePasswordKey}
                  onKeyUp={handlePasswordKey}
                  onBlur={(e) => {
                    onPasswordBlur(e);
                    setIsCapsLockOn(false);
                  }}
                  aria-invalid={passwordHasError}
                  aria-describedby={
                    errors.password
                      ? 'password-error'
                      : isCapsLockOn
                      ? 'password-capslock'
                      : undefined
                  }
                  className={`appearance-none block w-full pl-11 pr-12 py-3 border ${
                    passwordHasError
                      ? 'border-error ring-1 ring-red-200 bg-red-50/40 focus:border-error focus:ring-2 focus:ring-red-200'
                      : 'border-outline-variant bg-white focus:border-primary focus:ring-2 focus:ring-[#003527]/15'
                  } rounded-xl shadow-sm placeholder-gray-500 focus:outline-none text-sm text-on-surface transition-all`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors focus:outline-none focus:ring-2 focus:ring-[#003527]/25"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>

              {errors.password && (
                <p id="password-error" className="mt-1.5 text-xs font-medium text-error">
                  {errors.password.message}
                </p>
              )}

              {isCapsLockOn && (
                <p id="password-capslock" className="mt-1.5 text-xs font-medium text-amber-800">
                  Caps Lock aktif — cek huruf besar/kecil.
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading || cooldownSeconds > 0}
                className="w-full flex justify-center items-center py-3.5 px-4 rounded-xl shadow-md text-sm font-bold text-white bg-premium-charcoal hover:bg-[#1F2937]/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-55 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] tabular-nums"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined animate-spin text-[18px]">
                      progress_activity
                    </span>
                    Memproses...
                  </span>
                ) : cooldownSeconds > 0 ? (
                  `Tunggu ${formatCountdown(cooldownSeconds)}`
                ) : (
                  'Masuk'
                )}
              </button>
            </div>
          </form>

          <div className="mt-7 pt-6 border-t border-gray-200/80 text-center">
            <p className="text-sm text-on-surface-variant">
              Belum punya akun?{' '}
              <Link
                to="/register"
                state={emailValue?.trim() ? { email: emailValue.trim() } : undefined}
                className="font-bold text-primary hover:underline transition-colors ml-1"
              >
                Daftar sekarang
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
