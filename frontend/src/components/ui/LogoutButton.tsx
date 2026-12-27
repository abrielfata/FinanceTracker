interface LogoutButtonProps {
  onClick?: () => void;
  label?: string;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
}

export default function LogoutButton({
  onClick,
  label = 'Keluar',
  className = '',
  type = 'button',
}: LogoutButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center gap-2 h-11 px-4 rounded-full bg-[#ef4444] hover:bg-[#dc2626] active:translate-y-px text-white text-sm font-semibold shadow-sm transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/40 focus-visible:ring-offset-2 ${className}`}
    >
      <span className="material-symbols-outlined text-[19px]">logout</span>
      <span>{label}</span>
    </button>
  );
}
