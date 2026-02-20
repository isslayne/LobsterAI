import React from 'react';

export interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, isActive, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 h-9 text-[13px] ${
        isActive
          ? 'text-content bg-surface-hover'
          : 'text-content-secondary hover:text-content hover:bg-surface-hover'
      }`}
    >
      <span className="w-4 h-4 shrink-0">{icon}</span>
      {label}
    </button>
  );
};

export default NavItem;
