import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { getGreeting } from '../../utils/helpers';
import NotificationDropdown from './NotificationDropdown';
import ConfirmDialog from '../ui/ConfirmDialog';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../lib/axios';

interface HeaderProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
  previewName?: string;
}

export default function Header({ title, subtitle, children, previewName }: HeaderProps) {
  const { user, logout } = useAuthStore();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    logout();
    navigate('/login');
  };

  return (
    <header className="flex justify-between items-center w-full px-4 py-3 md:px-[44px] md:py-lg sticky top-0 bg-[#F7F6F0]/90 backdrop-blur-sm z-30 border-b border-transparent gap-3">
      <div className="min-w-0 flex-1 pr-2">
        {subtitle ? (
          <p className="font-body text-sm md:text-body-lg text-on-surface-variant line-clamp-2 sm:line-clamp-1 break-words">{subtitle}</p>
        ) : (
          <p className="font-body text-sm md:text-body-lg text-on-surface-variant line-clamp-1 break-words">
            {getGreeting()}, {(user?.nama ?? previewName)?.split(' ')[0] ?? 'Pengguna'}
          </p>
        )}
        <h1 className="font-headline text-2xl sm:text-3xl md:text-[48px] mt-1 text-on-surface line-clamp-1 break-words leading-tight">{title}</h1>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {children}
        {/* Lonceng Notifikasi Interaktif */}
        {previewName ? (
          <button type="button" aria-label="Notifikasi" className="relative w-10 h-10 rounded-full border border-premium-border bg-white flex items-center justify-center text-on-surface">
            <span className="material-symbols-outlined">notifications</span>
            <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-rose-500 border-2 border-white" />
          </button>
        ) : <NotificationDropdown />}
        
        {/* Profile Dropdown Container */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-label={`Profil ${user?.nama ?? previewName ?? 'Pengguna'}`}
            aria-expanded={previewName ? undefined : isDropdownOpen}
            disabled={Boolean(previewName)}
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-1.5 sm:gap-3 cursor-pointer hover:bg-surface-container-low p-1 sm:p-1.5 rounded-full transition-colors disabled:cursor-default disabled:opacity-100"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-premium-charcoal text-white flex items-center justify-center font-bold text-xs sm:text-base shrink-0">
              {(user?.nama?.[0] ?? previewName?.[0] ?? 'U').toUpperCase()}
            </div>
            <div className="hidden sm:block">
              <p className="font-body font-medium text-on-surface text-body-md leading-tight">{user?.nama ?? previewName}</p>
              <p className="font-body text-on-surface-variant text-xs">Pelajar</p>
            </div>
            <span className={`material-symbols-outlined text-on-surface-variant text-[18px] sm:text-[24px] transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`}>
              expand_more
            </span>
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen && !previewName && (
            <div className="absolute right-0 mt-2 w-60 bg-surface-container-lowest rounded-2xl shadow-premium border border-premium-border overflow-hidden animate-fade-in z-50 py-2">
              <Link
                to="/pengaturan"
                onClick={() => setIsDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-3 text-body-md font-medium text-on-surface hover:bg-surface-container-low transition-colors w-full"
              >
                <span className="material-symbols-outlined text-[20px] text-on-surface-variant">settings</span>
                Pengaturan Akun
              </Link>
              <button
                type="button"
                onClick={() => {
                  setIsDropdownOpen(false);
                  setShowLogoutConfirm(true);
                }}
                className="flex items-center gap-3 px-4 py-3 text-body-md font-medium text-error hover:bg-error-container/20 transition-colors w-full text-left"
              >
                <span className="material-symbols-outlined text-[20px] text-error">logout</span>
                Keluar Akun
              </button>
            </div>
          )}
        </div>
      </div>

      
      <ConfirmDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
        title="Keluar Akun"
        message="Yakin ingin keluar dari akun aplikasi FiTrack?"
        confirmText="Keluar"
      />
    </header>
  );
}
