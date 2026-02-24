import React, { useState, useRef, useCallback } from 'react';

export interface HoverSelectOption {
  value: string;
  label: string;
}

export interface HoverSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: HoverSelectOption[];
  placeholder?: string;
  className?: string;
}

const HoverSelect: React.FC<HoverSelectProps> = ({
  value,
  onChange,
  options,
  placeholder,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (animTimerRef.current !== null) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    setIsClosing(false);
  }, []);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      setIsClosing(true);
      animTimerRef.current = setTimeout(() => {
        setOpen(false);
        setIsClosing(false);
      }, 100);
    }, 80);
  }, [cancelClose]);

  const handleMouseEnter = useCallback(() => {
    cancelClose();
    setOpen(true);
  }, [cancelClose]);

  const handleMouseLeave = useCallback(() => {
    scheduleClose();
  }, [scheduleClose]);

  const handleSelect = useCallback((val: string) => {
    onChange(val);
    setOpen(false);
    setIsClosing(false);
    cancelClose();
  }, [onChange, cancelClose]);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected?.label ?? placeholder ?? '';

  return (
    <div
      className={`relative ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Trigger */}
      <div className="flex h-9 items-center justify-between gap-2 rounded-lg border border-border bg-surface-inset px-3 cursor-default select-none">
        <span className={`text-xs truncate ${selected ? 'text-content-secondary' : 'text-content-tertiary'}`}>
          {displayLabel}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`shrink-0 text-content-tertiary transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>

      {/* Dropdown */}
      {open && (
        <div className={`absolute top-full left-0 mt-1 min-w-full z-50 bg-surface border border-border rounded-lg shadow-elevated overflow-hidden ${
          isClosing ? 'animate-popover-out' : 'animate-popover-in'
        }`}>
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <div
                key={option.value}
                onClick={() => handleSelect(option.value)}
                className={`px-3 py-2 text-xs cursor-pointer transition-colors ${
                  isSelected
                    ? 'text-accent bg-accent-bg font-medium'
                    : 'text-content-secondary hover:bg-surface-hover hover:text-content'
                }`}
              >
                {option.label}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default HoverSelect;
