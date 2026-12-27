import { NavLink, useLocation } from 'react-router-dom';

const navItems = [
  { to: '/transaksi', icon: 'receipt_long', label: 'Transaksi' },
  { to: '/budget', icon: 'account_balance_wallet', label: 'Budget' },
  { to: '/', icon: 'dashboard', label: 'Beranda', exact: true },
  { to: '/tagihan', icon: 'calendar_today', label: 'Tagihan' },
  { to: '/tabungan', icon: 'savings', label: 'Tabungan' },
];

export default function MobileNav() {
  const { pathname } = useLocation();
  const activeIndex = navItems.findIndex((item) =>
    item.exact ? pathname === item.to : pathname.startsWith(item.to)
  );

  return (
    <div className="md:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 flex justify-center pointer-events-none">
      <nav
        aria-label="Navigasi utama"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        }}
        className="pointer-events-auto relative w-full max-w-[420px] border border-white/90 px-1.5 py-1.5 rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-black/[0.05]"
      >
        <div className="relative flex items-center">
          {/* Single shared sliding active capsule */}
          {activeIndex >= 0 && (
            <span
              aria-hidden="true"
              style={{
                width: `${100 / navItems.length}%`,
                transform: `translateX(${activeIndex * 100}%)`,
                backgroundColor: 'rgba(0, 53, 39, 0.94)',
                transition: 'transform 380ms cubic-bezier(0.32, 0.72, 0, 1)',
              }}
              className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-full shadow-[0_4px_12px_rgba(0,53,39,0.3)] motion-reduce:transition-none"
            />
          )}

          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) =>
                `relative z-10 flex flex-col items-center justify-center min-h-[48px] py-1.5 px-1 rounded-full transition-transform duration-150 active:scale-95 flex-1 min-w-0 ${
                  isActive
                    ? 'text-white'
                    : 'text-[#404944] hover:text-[#151c27]'
                }`
              }
            >
              {({ isActive }) => (
                <div className="flex flex-col items-center gap-0.5">
                  <span
                    className={`material-symbols-outlined text-[21px] leading-none transition-all duration-300 motion-reduce:transition-none ${
                      isActive
                        ? 'filled text-white scale-110 -translate-y-[1px]'
                        : 'text-[#404944] scale-100'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`text-[10px] leading-tight tracking-tight truncate max-w-full transition-colors duration-200 ${
                      isActive ? 'font-bold text-white' : 'font-semibold text-[#404944]'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

