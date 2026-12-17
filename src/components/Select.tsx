import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icons';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface Props {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  placeholder?: string;
}

interface MenuPos {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  above: boolean;
}

/**
 * Custom listbox dropdown. Native <select> popups are painted by the OS and
 * ignore the page palette on Windows (dark text on dark rows), so every
 * dropdown in the app goes through this component instead.
 */
export function Select({ value, options, onChange, disabled, className, ariaLabel, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [pos, setPos] = useState<MenuPos | null>(null);

  const selectedIdx = options.findIndex((o) => o.value === value);
  const selected = selectedIdx >= 0 ? options[selectedIdx] : null;

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Size the list to its widest label so long options (Wavelog version
    // names, CSV headers) stay readable instead of being truncated.
    let labelW = 0;
    try {
      const probe = document.createElement('canvas').getContext('2d');
      if (probe) {
        probe.font = '600 13.5px "Inter Variable", "Noto Sans SC Variable", sans-serif';
        for (const opt of options) labelW = Math.max(labelW, probe.measureText(opt.label).width);
      }
    } catch {
      // measurement is a nicety; fall back to the trigger width
    }
    const width = Math.max(r.width, Math.min(vw - 16, Math.max(168, labelW + 62)));
    const left = Math.max(8, Math.min(vw - width - 8, r.left));
    const desired = options.length * 38 + 10;
    const below = vh - r.bottom - 10;
    const above = r.top - 10;
    const goAbove = below < Math.min(desired, 200) && above > below;
    const maxHeight = Math.max(120, Math.min(340, goAbove ? above : below));
    const top = goAbove ? Math.max(8, r.top - Math.min(desired, maxHeight) - 6) : r.bottom + 6;
    setPos({ left, top, width, maxHeight, above: goAbove });
  }, [options]);

  const close = useCallback((focus = false) => {
    setOpen(false);
    if (focus) triggerRef.current?.focus();
  }, []);

  const openMenu = useCallback(() => {
    if (disabled || !options.length) return;
    const idx = Math.max(0, options.findIndex((o) => o.value === value));
    setActive(idx);
    place();
    setOpen(true);
  }, [disabled, options, value, place]);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      close();
    };
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const row = menuRef.current.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const move = (delta: number) => {
    if (!options.length) return;
    let next = active;
    for (let i = 0; i < options.length; i++) {
      next = (next + delta + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    setActive(next);
  };

  const pick = (idx: number) => {
    const opt = options[idx];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    close(true);
  };

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) openMenu();
      else if (e.key === 'Enter' || e.key === ' ') pick(active);
      else move(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close(true);
    }
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(Math.max(0, options.length - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      close(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`${className || 'input select'} select-trigger${open ? ' is-open' : ''}`}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => {
          if (open) close();
          else openMenu();
        }}
        onKeyDown={onTriggerKey}
      >
        <span className={`select-trigger__label${selected ? '' : ' is-placeholder'}`}>
          {selected ? selected.label : placeholder || ''}
        </span>
        <Icon name="chevronDown" size={14} />
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            id={listId}
            className="select-menu"
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            style={{
              left: pos.left,
              top: pos.top,
              width: pos.width,
              maxHeight: pos.maxHeight,
            }}
            onKeyDown={onMenuKey}
          >
            {options.map((opt, i) => {
              const isSel = opt.value === value;
              return (
                <div
                  key={`${opt.value}-${i}`}
                  data-idx={i}
                  role="option"
                  aria-selected={isSel}
                  aria-disabled={opt.disabled || undefined}
                  className={`select-menu__item${i === active ? ' is-active' : ''}${isSel ? ' is-selected' : ''}${opt.disabled ? ' is-disabled' : ''}`}
                  onPointerEnter={() => !opt.disabled && setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(i)}
                >
                  <span className="select-menu__label">{opt.label}</span>
                  {isSel && <Icon name="check" size={14} />}
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
