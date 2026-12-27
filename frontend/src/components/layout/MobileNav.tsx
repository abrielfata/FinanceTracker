import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/transaksi', icon: 'receipt_long', label: 'Transaksi' },
  { to: '/budget', icon: 'account_balance_wallet', label: 'Budget' },
  { to: '/', icon: 'dashboard', label: 'Beranda', exact: true },
  { to: '/tagihan', icon: 'calendar_today', label: 'Tagihan' },
  { to: '/tabungan', icon: 'savings', label: 'Tabungan' },
];


export default function MobileNav() {
  return (
    <div className="md:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 flex justify-center pointer-events-none">
      <nav
        aria-label="Navigasi utama"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        }}
        className="pointer-events-auto flex items-center justify-between gap-0.5 w-full max-w-[420px] border border-white/90 px-1.5 py-1.5 rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-black/[0.05]"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.exact}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center min-h-[48px] py-1.5 px-1 rounded-full transition-all duration-200 group flex-1 min-w-0 ${
                isActive
                  ? 'text-white'
                  : 'text-[#404944] hover:text-[#151c27]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    style={{
                      backgroundColor: 'rgba(0, 53, 39, 0.94)',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                    }}
                    className="absolute inset-0 rounded-full shadow-[0_4px_12px_rgba(0,53,39,0.3)] animate-fade-in -z-0"
                  />
                )}
                <div className="relative z-10 flex flex-col items-center gap-0.5">
                  <span
                    className={`material-symbols-outlined text-[21px] leading-none transition-transform duration-200 ${
                      isActive ? 'filled text-white' : 'text-[#404944]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`text-[10px] leading-tight tracking-tight truncate max-w-full ${
                      isActive ? 'font-bold text-white' : 'font-semibold text-[#404944]'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

