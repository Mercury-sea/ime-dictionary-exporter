import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { ShieldItem } from '@/lib/lexicon';
import { toShieldSpec } from '@/lib/shields';

type Props = {
  word: string;
  items: ShieldItem[];
  disabled: boolean;
  onEdit: (word: string, el: HTMLElement) => void;
};

function EyeOpenIcon() {
  return (
    <svg className="sp-eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeSlashIcon() {
  return (
    <svg className="sp-eye-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.6 5.7A10.6 10.6 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17.6 17.6 0 0 1-3.1 3.9" />
      <path d="M6.6 6.6A17.2 17.2 0 0 0 2 12s3.8 6.5 10 6.5a10.4 10.4 0 0 0 4.5-1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <line x1="3" y1="3" x2="21" y2="21" />
    </svg>
  );
}

export function ShieldBubble({ word, items, disabled, onEdit }: Props) {
  const specs = items.map(toShieldSpec);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [allClear, setAllClear] = useState(false);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [pos, setPos] = useState<{ top: number; left: number; arrowLeft: number; place: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    arrowLeft: 24,
    place: 'bottom'
  });

  const pillRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | undefined>(undefined);

  const allVisible = allClear || (specs.length > 0 && revealed.length === specs.length);

  function clearHideTimer() {
    if (hideTimer.current !== undefined) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = undefined;
    }
  }

  function closeAll() {
    clearHideTimer();
    setOpen(false);
    setPinned(false);
    setAllClear(false);
    setRevealed([]);
  }

  function updatePosition() {
    const anchor = pillRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const bw = 264;
    const bh = popRef.current?.offsetHeight || 136;
    const margin = 10;

    let left = rect.left + rect.width / 2 - 32;
    left = Math.max(margin, Math.min(left, window.innerWidth - bw - margin));

    let place: 'top' | 'bottom' = 'bottom';
    let top = rect.bottom + 9;
    if (top + bh > window.innerHeight - margin && rect.top - bh - 9 > margin) {
      place = 'top';
      top = rect.top - bh - 9;
    }

    const arrowLeft = Math.max(14, Math.min(bw - 24, rect.left + rect.width / 2 - left - 7));
    setPos({ top, left, arrowLeft, place });
  }

  function scheduleClose() {
    if (pinned) return;
    clearHideTimer();
    hideTimer.current = window.setTimeout(() => closeAll(), 180);
  }

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    const onResizeOrScroll = () => updatePosition();
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (target && (popRef.current?.contains(target) || pillRef.current?.contains(target))) return;
      closeAll();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll();
    };
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => () => clearHideTimer(), []);
  useEffect(() => {
    if (disabled && open) closeAll();
  }, [disabled, open]);

  if (!specs.length) {
    return (
      <div
        className="shield-pill-wrap"
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <button
          ref={pillRef}
          type="button"
          disabled={disabled}
          className="shield-pill is-empty"
          title="可在此设置希望被挤出输入法候选栏前排的屏蔽词"
          aria-label={'为 ' + word + ' 设置屏蔽词'}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) onEdit(word, e.currentTarget);
          }}
        >
          <span>可设屏蔽词</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="shield-pill-wrap"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <button
        ref={pillRef}
        type="button"
        disabled={disabled}
        className={'shield-pill' + (open ? ' is-active' : '') + (pinned ? ' is-pinned' : '')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={'查看 ' + word + ' 的 ' + specs.length + ' 个屏蔽项'}
        onMouseEnter={() => {
          if (disabled) return;
          clearHideTimer();
          setOpen(true);
        }}
        onMouseLeave={() => scheduleClose()}
        onClick={(e) => {
          e.stopPropagation();
          if (disabled) return;
          if (open && pinned) {
            closeAll();
          } else {
            clearHideTimer();
            setOpen(true);
            setPinned(true);
          }
        }}
      >
        <svg className="sp-ban-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
        </svg>
        <span>屏蔽 {specs.length}</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            className="shield-popover is-open"
            role="dialog"
            aria-label={word + ' 的屏蔽项'}
            data-place={pos.place}
            style={{ top: pos.top, left: pos.left, '--arrow-left': pos.arrowLeft + 'px' } as CSSProperties}
            onMouseEnter={() => clearHideTimer()}
            onMouseLeave={() => scheduleClose()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sp-head">
              <span className="sp-title">屏蔽项</span>
              <button
                type="button"
                className={'sp-reveal-btn' + (allVisible ? ' is-clear' : '')}
                aria-label={allVisible ? '恢复模糊' : '暂显清晰'}
                title={allVisible ? '恢复模糊' : '暂显清晰'}
                onClick={(e) => {
                  e.stopPropagation();
                  setAllClear(!allVisible);
                  setRevealed([]);
                }}
              >
                {allVisible ? <EyeOpenIcon /> : <EyeSlashIcon />}
              </button>
            </div>
            <div className="sp-items">
              {specs.map((spec, idx) => {
                const clear = allClear || revealed.includes(idx);
                return (
                  <button
                    key={spec.word}
                    type="button"
                    className={'sp-word' + (clear ? '' : ' is-blurred')}
                    title="点击切换清晰/模糊"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (allClear) {
                        setAllClear(false);
                        setRevealed(specs.map((_, i) => i).filter((i) => i !== idx));
                      } else if (revealed.includes(idx)) {
                        setRevealed(revealed.filter((i) => i !== idx));
                      } else {
                        setRevealed([...revealed, idx]);
                      }
                    }}
                  >
                    <span className="sp-word-text">{spec.word}</span>
                    {spec.codes && spec.codes.length > 0 && (
                      <code className="sp-word-code">{spec.codes.join(' · ')}</code>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="sp-foot">
              <span>点击单条可切换清晰</span>
              <button
                type="button"
                className="sp-edit-link"
                onClick={(e) => {
                  e.stopPropagation();
                  const anchor = pillRef.current;
                  closeAll();
                  if (anchor) onEdit(word, anchor);
                }}
              >
                去编辑 →
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
