import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import NotificationDropdown from './NotificationDropdown';
import ConfirmDialog from '../ui/ConfirmDialog';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../lib/axios';

interface HeaderProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}

export default function Header({ title, children }: HeaderProps) {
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
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    logout();
    navigate('/login');
  };

  return (
    <header className="flex justify-between items-center w-full px-4 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5 md:px-xl md:py-3.5 sticky top-0 bg-[#F7F6F0]/95 backdrop-blur-sm z-30 border-b border-gray-200/70 gap-3">
      <div className="min-w-0 flex-1 pr-2">
        <h1 className="font-headline text-xl md:text-2xl font-semibold text-on-surface truncate leading-tight">
          {title}
        </h1>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {children}
        {/* Lonceng Notifikasi Interaktif */}
        <NotificationDropdown />
        
        {/* Profile Dropdown Container */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            aria-expanded={isDropdownOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 cursor-pointer hover:bg-surface-container-low p-1 sm:pr-2 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary/25"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-premium-charcoal text-white flex items-center justify-center font-bold text-xs sm:text-sm shrink-0">
              {user?.nama?.[0]?.toUpperCase() ?? 'U'}
            </div>
            <span className="hidden sm:block font-body font-medium text-on-surface text-sm max-w-[160px] truncate">
              {user?.nama}
            </span>
            <span className={`material-symbols-outlined text-on-surface-variant text-[18px] transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`}>
              expand_more
            </span>
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen && (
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
