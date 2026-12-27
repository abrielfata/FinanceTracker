import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const navItems = [
  { to: '/', icon: 'dashboard', label: 'Dashboard', exact: true },
  { to: '/transaksi', icon: 'receipt_long', label: 'Transaksi' },
  { to: '/budget', icon: 'account_balance_wallet', label: 'Budget' },
  { to: '/tagihan', icon: 'calendar_today', label: 'Tagihan' },
  { to: '/tabungan', icon: 'savings', label: 'Tabungan' },
];

export default function Sidebar() {
  const { pathname } = useLocation();
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);

  const activeIndex = navItems.findIndex((item) =>
    item.exact ? pathname === item.to : pathname.startsWith(item.to)
  );

  useEffect(() => {
    const measure = () => {
      const el = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
      if (el && el.offsetHeight > 0) {
        setIndicator({ top: el.offsetTop, height: el.offsetHeight });
      } else {
        setIndicator(null);
      }
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeIndex]);

  return (
    <nav className="hidden md:flex flex-col h-screen fixed left-0 top-0 w-[260px] bg-surface border-r border-premium-border z-20">
      {/* Brand */}
      <div className="px-xl py-lg flex items-center gap-3">
        <span className="font-headline text-xl font-bold text-on-surface tracking-tight">FiTrack</span>
      </div>

      {/* Menu */}
      <div className="mt-md flex-1 overflow-y-auto">
        <p className="px-xl mb-sm text-label-caps text-on-surface-variant uppercase tracking-wider">
          Menu Utama
        </p>
        <ul className="relative space-y-1 px-4">
          {/* Shared sliding active pill */}
          {indicator && (
            <span
              aria-hidden="true"
              style={{
                transform: `translateY(${indicator.top}px)`,
                height: `${indicator.height}px`,
                transition: 'transform 340ms cubic-bezier(0.32, 0.72, 0, 1), height 240ms ease',
              }}
              className="pointer-events-none absolute left-4 right-4 top-0 rounded-xl bg-premium-charcoal shadow-sm motion-reduce:transition-none"
            />
          )}

          {navItems.map((item, idx) => (
            <li
              key={item.to}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              className="relative z-10"
            >
              <NavLink
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  `group flex items-center gap-3 p-3 rounded-xl transition-colors duration-200 active:scale-[0.98] ${
                    isActive
                      ? 'text-white'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`material-symbols-outlined transition-transform duration-200 motion-reduce:transition-none ${
                        isActive
                          ? 'filled scale-105'
                          : 'group-hover:translate-x-0.5'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="font-body font-medium text-body-md">{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

