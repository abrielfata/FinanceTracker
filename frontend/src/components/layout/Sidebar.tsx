import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/', icon: 'dashboard', label: 'Dashboard', exact: true },
  { to: '/transaksi', icon: 'receipt_long', label: 'Transaksi' },
  { to: '/budget', icon: 'account_balance_wallet', label: 'Budget' },
  { to: '/tagihan', icon: 'calendar_today', label: 'Tagihan' },
  { to: '/tabungan', icon: 'savings', label: 'Tabungan' },
];

interface SidebarProps {
  preview?: boolean;
}

export default function Sidebar({ preview = false }: SidebarProps) {
  return (
    <nav className="hidden md:flex flex-col h-screen fixed left-0 top-0 w-[var(--sidebar-width)] bg-surface border-r border-premium-border z-20">
      {/* Brand */}
      <div className="px-xl py-lg flex items-center gap-3">
        <span className="font-headline text-[28px] font-bold text-on-surface tracking-tight">FiTrack</span>
      </div>

      {/* Menu */}
      <div className="mt-9 flex-1 overflow-y-auto">
        <p className="px-xl mb-3 text-base font-bold text-on-surface-variant uppercase tracking-wider">
          Menu Utama
        </p>
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  `flex items-center gap-5 mx-3 my-1 px-4 py-5 rounded-2xl transition-all duration-200 ${
                    isActive || (preview && item.exact)
                      ? 'bg-premium-charcoal text-white shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`material-symbols-outlined text-[28px] ${isActive || (preview && item.exact) ? 'filled' : ''}`}>
                      {item.icon}
                    </span>
                    <span className="font-body font-medium text-[22px]">{item.label}</span>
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

