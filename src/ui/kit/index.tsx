import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { TRANSIT_COLORS } from '../../sim/catalog';
import type { ColorOption } from '../../sim/types';
import { IconClose } from '../Icons';

export type ButtonVariant = 'primary' | 'accent' | 'surface' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}

export function Button({
  variant = 'surface',
  size = 'md',
  fullWidth = false,
  icon,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`it-btn it-btn--${variant} it-btn--${size} ${fullWidth ? 'it-btn--full' : ''} ${className}`.trim()}
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md';
  active?: boolean;
  children: ReactNode;
}

export function IconButton({
  size = 'md',
  active = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`it-icon-btn it-icon-btn--${size} ${active ? 'is-active' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

interface ModalProps {
  id?: string;
  title: string;
  icon?: ReactNode;
  headerRight?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
  children: ReactNode;
}

export function Modal({
  id,
  title,
  icon,
  headerRight,
  onClose,
  closeLabel = 'Close',
  children,
}: ModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id={id}
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <div className="modal-header">
          <div className="modal-title">
            {icon}
            {title}
          </div>
          <div className="it-modal-right">
            {headerRight}
            <IconButton onClick={onClose} aria-label={closeLabel}>
              <IconClose size={16} />
            </IconButton>
          </div>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

interface CardProps {
  tone?: 'default' | 'highlight' | 'emerald' | 'gold' | 'danger';
  className?: string;
  id?: string;
  children: ReactNode;
}

export function Card({ tone = 'default', className = '', id, children }: CardProps) {
  return (
    <div id={id} className={`it-card it-card--${tone} ${className}`.trim()}>
      {children}
    </div>
  );
}

interface BadgeProps {
  tone?: 'cyan' | 'emerald' | 'gold' | 'coral' | 'muted';
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = 'cyan', className = '', children }: BadgeProps) {
  return <span className={`it-badge it-badge--${tone} mono ${className}`.trim()}>{children}</span>;
}

interface LayoutBoxProps {
  gap?: 1 | 2 | 3 | 4 | 5 | 6;
  className?: string;
  children: ReactNode;
}

export function Stack({ gap = 2, className = '', children }: LayoutBoxProps) {
  return <div className={`it-stack it-gap-${gap} ${className}`.trim()}>{children}</div>;
}

export function Cluster({ gap = 2, className = '', children }: LayoutBoxProps) {
  return <div className={`it-cluster it-gap-${gap} ${className}`.trim()}>{children}</div>;
}

interface SegmentedTabsProps<T extends string> {
  options: Array<{ id: T; label: string; icon?: ReactNode; badge?: string | number }>;
  value: T;
  onChange: (id: T) => void;
  idPrefix?: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  idPrefix,
}: SegmentedTabsProps<T>) {
  return (
    <div className="it-tabs" role="tablist">
      {options.map((opt) => (
        <button
          key={opt.id}
          id={idPrefix ? `${idPrefix}-${opt.id}` : undefined}
          type="button"
          role="tab"
          aria-selected={value === opt.id}
          className={`it-tab ${value === opt.id ? 'is-active' : ''}`}
          onClick={() => onChange(opt.id)}
        >
          {opt.icon}
          <span>{opt.label}</span>
          {opt.badge !== undefined && <span className="it-tab-badge mono">{opt.badge}</span>}
        </button>
      ))}
    </div>
  );
}

interface ColorSwatchPickerProps {
  colors?: ColorOption[];
  value: string;
  onChange: (hex: string) => void;
  idPrefix?: string;
  compact?: boolean;
}

export function ColorSwatchPicker({
  colors = TRANSIT_COLORS,
  value,
  onChange,
  idPrefix,
  compact = false,
}: ColorSwatchPickerProps) {
  const norm = value.toUpperCase();
  return (
    <div className={`it-swatches ${compact ? 'is-compact' : ''}`} role="radiogroup" aria-label="Color palette">
      {colors.map((c) => {
        const selected = c.hex.toUpperCase() === norm;
        return (
          <button
            key={c.id}
            id={idPrefix ? `${idPrefix}-${c.id}` : undefined}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={c.label}
            title={c.label}
            className={`it-swatch ${selected ? 'is-active' : ''}`}
            onClick={() => onChange(c.hex)}
          >
            <span style={{ background: c.hex }} />
          </button>
        );
      })}
    </div>
  );
}

interface StatBarProps {
  pct: number;
  color?: string;
  height?: number;
}

export function StatBar({ pct, color = 'var(--signal-cyan)', height = 6 }: StatBarProps) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="it-bar" style={{ height }}>
      <div className="it-bar-fill" style={{ width: `${clamped}%`, background: color }} />
    </div>
  );
}

interface UpgradeRowProps {
  id?: string;
  title: string;
  subtitle?: string;
  level: number;
  maxLevel?: number;
  levelLabel?: string;
  deltaText?: string;
  costText?: string;
  canAfford?: boolean;
  disabled?: boolean;
  maxed?: boolean;
  lockedText?: string;
  accentColor?: string;
  onUpgrade: () => void;
}

export function UpgradeRow({
  id,
  title,
  subtitle,
  level,
  maxLevel,
  levelLabel,
  deltaText,
  costText,
  canAfford = true,
  disabled = false,
  maxed = false,
  lockedText,
  accentColor = 'var(--signal-cyan)',
  onUpgrade,
}: UpgradeRowProps) {
  const pct = maxLevel && maxLevel > 0 ? Math.min(100, (level / maxLevel) * 100) : 0;
  return (
    <div id={id} className={`it-upgrade-row ${maxed ? 'is-maxed' : ''} ${lockedText ? 'is-locked' : ''}`}>
      <div className="it-upgrade-main">
        <div className="it-upgrade-head">
          <span className="it-upgrade-title">{title}</span>
          <span className="it-upgrade-lvl mono">
            {levelLabel ?? (maxLevel ? `Lv ${level}/${maxLevel}` : `Lv ${level}`)}
          </span>
        </div>
        {deltaText && <div className="it-upgrade-delta mono">{deltaText}</div>}
        {subtitle && <div className="it-upgrade-sub">{subtitle}</div>}
        {maxLevel && maxLevel > 0 && (
          <div className="it-upgrade-bar">
            <StatBar pct={pct} color={maxed ? 'var(--signal-emerald)' : accentColor} height={4} />
          </div>
        )}
      </div>
      <Button
        variant={maxed ? 'surface' : lockedText ? 'surface' : canAfford ? 'primary' : 'surface'}
        size="sm"
        className="it-upgrade-btn"
        disabled={disabled || maxed || Boolean(lockedText) || !canAfford}
        onClick={onUpgrade}
      >
        {maxed ? 'Maxed' : lockedText ?? costText ?? 'Upgrade'}
      </Button>
    </div>
  );
}
