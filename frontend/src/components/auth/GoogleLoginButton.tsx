import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import { useAuthStore } from '../../store/useAuthStore';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              width?: number;
              locale?: string;
            }
          ) => void;
        };
      };
    };
  }
}

interface GoogleLoginButtonProps {
  mode?: 'login' | 'register';
  onError?: (message: string) => void;
}

const GSI_SCRIPT_ID = 'google-identity-services';

export default function GoogleLoginButton({ mode = 'login', onError }: GoogleLoginButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  useEffect(() => {
    if (!clientId) return;

    let cancelled = false;

    const initGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          if (!credential) {
            const msg = 'Login Google gagal: credential tidak diterima.';
            onError?.(msg);
            toast.error(msg);
            return;
          }

          setIsLoading(true);
          try {
            const response = await api.post('/auth/google', { credential });
            setAuth(response.data.user, response.data.accessToken);
            toast.success(
              mode === 'register'
                ? 'Akun Google berhasil terhubung! Selamat datang di FiTrack.'
                : 'Berhasil masuk dengan Google!'
            );
            navigate('/');
          } catch (err: any) {
            const msg =
              err.response?.data?.message || 'Gagal masuk dengan Google. Silakan coba lagi.';
            onError?.(msg);
            toast.error(msg);
          } finally {
            setIsLoading(false);
          }
        },
      });

      const containerWidth = Math.min(Math.max(buttonRef.current.offsetWidth || 320, 220), 400);
      buttonRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: containerWidth,
        locale: 'id',
      });
    };

    const existingScript = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (window.google?.accounts?.id) {
      initGoogleButton();
    } else if (existingScript) {
      existingScript.addEventListener('load', initGoogleButton);
    } else {
      const script = document.createElement('script');
      script.id = GSI_SCRIPT_ID;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', initGoogleButton);
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      existingScript?.removeEventListener('load', initGoogleButton);
    };
  }, [clientId, mode, navigate, onError, setAuth]);

  return (
    <div className="space-y-4">
      <div className="relative flex items-center">
        <div className="flex-grow border-t border-gray-200/80" />
        <span className="shrink-0 mx-3 text-xs font-medium text-on-surface-variant">atau</span>
        <div className="flex-grow border-t border-gray-200/80" />
      </div>

      {clientId ? (
        <div className="relative flex flex-col items-center">
          <div
            ref={buttonRef}
            className={`w-full flex justify-center min-h-[44px] ${
              isLoading ? 'opacity-50 pointer-events-none' : ''
            }`}
          />
          {isLoading && (
            <p className="mt-2 text-xs text-on-surface-variant flex items-center gap-1.5">
              <span className="material-symbols-outlined animate-spin text-[14px]">
                progress_activity
              </span>
              Memverifikasi akun Google...
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled
          title="Tambahkan VITE_GOOGLE_CLIENT_ID di environment variable untuk mengaktifkan"
          className="w-full h-11 px-4 rounded-xl border border-outline-variant bg-surface-container-low/60 text-on-surface-variant text-sm font-medium flex items-center justify-center gap-2.5 opacity-70 cursor-not-allowed"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span>Lanjutkan dengan Google (belum dikonfigurasi)</span>
        </button>
      )}
    </div>
  );
}
