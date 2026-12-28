import React, { useState } from 'react';
import Header from '../components/layout/Header';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import LogoutButton from '../components/ui/LogoutButton';
import WhatsNewModal from '../components/ui/WhatsNewModal';
import { CURRENT_APP_VERSION } from '../config/changelog';
import { useAuthStore } from '../store/useAuthStore';
import api from '../lib/axios';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function Pengaturan() {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();

  const [nama, setNama] = useState(user?.nama || '');
  const [siklusTgl, setSiklusTgl] = useState(user?.siklusTgl?.toString() || '26');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState(false);

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => {});
    logout();
    navigate('/login');
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNama = nama.trim();
    if (cleanNama.length < 2) {
      toast.error('Nama minimal 2 karakter');
      return;
    }
    setIsSavingProfile(true);
    try {
      const res = await api.put('/users/profile', { nama: cleanNama, siklusTgl: parseInt(siklusTgl) });
      updateUser(res.data.user);
      setNama(res.data.user.nama);
      toast.success('Profil berhasil diperbarui!');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal memperbarui profil');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPassword(true);
    try {
      await api.put('/auth/password', { oldPassword, newPassword });
      toast.success('Password berhasil diperbarui!');
      setOldPassword('');
      setNewPassword('');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Gagal memperbarui password');
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <>
      <Header title="Pengaturan Akun" />
      <main className="px-4 sm:px-6 md:px-xl pt-4 md:pt-5 pb-xxl max-w-[1280px] mx-auto animate-fade-in">
        
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
          {/* Profile Section */}
          <div className="md:col-span-8 space-y-gutter">
            <div className="bg-surface-container-lowest rounded-3xl p-5 sm:p-lg border border-premium-border shadow-premium">
              <h3 className="font-headline text-headline-sm text-on-surface mb-5">Profil Saya</h3>
              
              <div className="flex items-center gap-4 sm:gap-5 mb-6">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-premium-charcoal text-white flex items-center justify-center font-bold text-xl sm:text-2xl shrink-0 shadow-sm">
                  {user?.nama?.[0]?.toUpperCase() ?? 'U'}
                </div>
                <div className="min-w-0">
                  <h4 className="font-body text-base sm:text-lg font-bold text-on-surface leading-snug break-words">{user?.nama}</h4>
                  <p className="font-body text-sm text-on-surface-variant truncate">{user?.email}</p>
                </div>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-5">
                {/* Group 1: Data Akun */}
                <div className="space-y-3.5">
                  <p className="text-xs font-bold text-primary">
                    Data akun
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="nama-profil" className="block text-sm font-medium text-on-surface-variant mb-1">Nama Lengkap</label>
                      <input 
                        id="nama-profil"
                        type="text" 
                        value={nama} 
                        onChange={(e) => setNama(e.target.value)}
                        className="w-full px-4 py-3 border border-outline-variant rounded-xl text-body-md focus:outline-none focus:ring-primary focus:border-primary transition-colors bg-white text-on-surface"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="email-profil" className="block text-sm font-medium text-on-surface-variant mb-1">Email</label>
                      <input 
                        id="email-profil"
                        type="email" 
                        value={user?.email || ''} 
                        disabled 
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-body-md bg-gray-100/80 text-on-surface-variant cursor-not-allowed"
                      />
                      <p className="mt-1.5 text-xs text-on-surface-variant">Email tidak dapat diubah saat ini.</p>
                    </div>
                  </div>
                </div>

                {/* Group 2: Preferensi Keuangan */}
                <div className="space-y-3 pt-4 border-t border-gray-200/80">
                  <p className="text-xs font-bold text-primary">
                    Preferensi keuangan
                  </p>
                  <div>
                    <label htmlFor="siklusTgl" className="block text-sm font-medium text-on-surface-variant mb-1">Tgl Siklus Keuangan</label>
                    <select 
                      id="siklusTgl"
                      value={siklusTgl} 
                      onChange={(e) => setSiklusTgl(e.target.value)}
                      className="w-full sm:max-w-xs px-4 py-3 border border-outline-variant rounded-xl text-body-md focus:outline-none focus:ring-primary focus:border-primary transition-colors bg-white text-on-surface"
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                        <option key={day} value={day}>Tanggal {day}</option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-xs text-on-surface-variant">Tanggal Anda biasa gajian. Grafik dan ringkasan akan menyesuaikan siklus ini.</p>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSavingProfile || (nama.trim() === (user?.nama || '').trim() && siklusTgl === user?.siklusTgl?.toString())}
                    className="py-3 px-6 rounded-xl text-body-sm font-bold text-white bg-premium-charcoal hover:bg-[#1F2937]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-2 transition-colors disabled:opacity-50"
                  >
                    {isSavingProfile ? 'Menyimpan...' : 'Simpan Profil'}
                  </button>
                </div>
              </form>
            </div>

            {/* Password Section */}
            <div className="bg-surface-container-lowest rounded-3xl p-5 sm:p-lg border border-premium-border shadow-premium">
              <h3 className="font-headline text-headline-sm text-on-surface mb-5">Ganti Password</h3>
              
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div>
                  <label htmlFor="oldPassword" className="block text-sm font-medium text-on-surface-variant mb-1">Password Lama</label>
                  <div className="relative">
                    <input 
                      id="oldPassword"
                      type={showOldPassword ? 'text' : 'password'}
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      className="w-full pl-4 pr-11 py-3 border border-outline-variant rounded-xl text-body-md focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary transition-colors bg-white text-on-surface"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowOldPassword((v) => !v)}
                      aria-label={showOldPassword ? 'Sembunyikan password lama' : 'Tampilkan password lama'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
                    >
                      <span className="material-symbols-outlined text-[19px]">
                        {showOldPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="newPassword" className="block text-sm font-medium text-on-surface-variant mb-1">Password Baru</label>
                  <div className="relative">
                    <input 
                      id="newPassword"
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="w-full pl-4 pr-11 py-3 border border-outline-variant rounded-xl text-body-md focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary transition-colors bg-white text-on-surface"
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
                    >
                      <span className="material-symbols-outlined text-[19px]">
                        {showNewPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSavingPassword || !oldPassword || !newPassword}
                    className="py-3 px-6 rounded-xl text-body-sm font-semibold text-on-surface bg-white border border-gray-300 hover:bg-surface-container-low hover:border-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSavingPassword ? 'Menyimpan...' : 'Perbarui Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Sidebar Settings: App Info & Danger Zone */}
          <div className="md:col-span-4 space-y-gutter">
            {/* Informasi Aplikasi */}
            <div className="bg-surface-container-lowest rounded-3xl p-6 sm:p-lg border border-premium-border shadow-premium">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">rocket_launch</span>
                </div>
                <div>
                  <h3 className="font-headline text-headline-sm font-semibold text-on-surface">Tentang Aplikasi</h3>
                  <span className="text-xs text-on-surface-variant font-medium">FiTrack v{CURRENT_APP_VERSION}</span>
                </div>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant mb-5">
                Ingin tahu fitur dan peningkatan terbaru? Anda dapat melihat catatan rilis kapan saja.
              </p>
              <button
                type="button"
                onClick={() => setShowWhatsNew(true)}
                className="w-full py-2.5 px-4 rounded-xl border border-premium-border bg-surface-container-lowest hover:bg-surface-container font-body text-body-sm font-semibold text-on-surface transition-colors flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">history</span>
                Catatan Rilis
              </button>
            </div>

            {/* Danger Zone */}
            <div className="bg-surface-container-lowest rounded-3xl p-5 sm:p-lg border border-error-container shadow-premium">
              <h3 className="font-headline text-headline-sm text-error mb-2">Zona Berbahaya</h3>
              <p className="font-body text-body-sm text-on-surface-variant mb-5">
                Keluar dari akun FiTrack di perangkat ini. Pastikan semua data sudah tersimpan.
              </p>
              
              <LogoutButton onClick={() => setShowLogoutConfirm(true)} label="Keluar Akun" className="w-full" />
            </div>
          </div>

        </div>
      </main>

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
        title="Keluar Akun"
        message="Yakin ingin keluar dari akun aplikasi FiTrack?"
        confirmText="Keluar"
      />

      <WhatsNewModal
        isOpen={showWhatsNew}
        onClose={() => setShowWhatsNew(false)}
      />
    </>
  );
}
