import { useEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch } from 'react'
import { formatQuantity } from '../lib/parseLine'
import { groupItems, itemsFrom } from '../lib/shop'
import type { ListState } from '../lib/storage'
import type { Action } from '../state/useShoppingList'
import { CategoryPicker } from './CategoryPicker'
import { ConfirmButton } from './ConfirmButton'
import { useFlyIn } from './useFlyIn'

interface Props {
  state: ListState
  dispatch: Dispatch<Action>
  /** Where each line was on the plan screen, keyed by line id, for the opening animation. */
  flyFrom: ReadonlyMap<string, DOMRect>
}

/** How long a freshly ticked item stays on screen before it hides, so the tick is seen. */
const LINGER_MS = 450

export function ShopView({ state, dispatch, flyFrom }: Props) {
  const { lines, checked, overrides, hideChecked } = state
  const listRef = useRef<HTMLElement>(null)
  useFlyIn(listRef, flyFrom)
  const items = useMemo(() => itemsFrom(lines, checked), [lines, checked])
  const allGroups = useMemo(() => groupItems(items, overrides), [items, overrides])
  const done = items.filter((i) => i.checked).length
  const allDone = done === items.length

  // Items ticked while hiding is on linger for a moment rather than vanishing under the thumb.
  const [lingering, setLingering] = useState<readonly string[]>([])
  useEffect(() => {
    if (lingering.length === 0) return
    const timer = setTimeout(() => setLingering([]), LINGER_MS)
    return () => clearTimeout(timer)
  }, [lingering])

  const toggle = (id: string, wasChecked: boolean) => {
    if (hideChecked && !wasChecked) setLingering((ids) => [...ids, id])
    dispatch({ type: 'toggle', id })
  }

  const groups = hideChecked
    ? allGroups
        .map((group) => ({
          ...group,
          items: group.items.filter((i) => !i.checked || lingering.includes(i.id)),
        }))
        .filter((group) => group.items.length > 0)
    : allGroups

  return (
    <div className="screen shop">
      <header className="top">
        <div>
          <h1>Shop</h1>
          <p className="muted small" aria-live="polite">
            {allDone ? 'All done 🎉' : `${done} of ${items.length} picked up`}
          </p>
        </div>
        <button type="button" className="ghost" onClick={() => dispatch({ type: 'backToPlan' })}>
          Edit list
        </button>
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={done}
          aria-label="Picked up"
        >
          <span style={{ width: `${items.length === 0 ? 0 : (done / items.length) * 100}%` }} />
        </div>
      </header>

      <main className="scroll" ref={listRef}>
        {done > 0 && (
          <div className="toolbar">
            <button
              type="button"
              className="pill"
              aria-pressed={hideChecked}
              onClick={() => dispatch({ type: 'setHideChecked', value: !hideChecked })}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
                {hideChecked && (
                  <path
                    d="M4 20L20 4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                )}
              </svg>
              {hideChecked ? `Show ticked (${done})` : 'Hide ticked'}
            </button>
          </div>
        )}
        {groups.length === 0 && <p className="empty muted">Everything is in the trolley.</p>}
        {groups.map((group, groupIndex) => {
          const groupTotal = allGroups.find((g) => g.category === group.category)?.items.length ?? 0
          const groupTicked = groupTotal - group.items.filter((i) => !i.checked).length
          return (
            <section
              key={group.category}
              className={`group${groupTicked === groupTotal ? ' done' : ''}`}
              data-category={group.category}
              style={{ '--enter-delay': `${groupIndex * 90}ms` } as CSSProperties}
              aria-labelledby={`group-${group.category}`}
            >
              <h3 id={`group-${group.category}`}>
                <span className="group-title">
                  <span className="group-emoji" aria-hidden="true">
                    {group.emoji}
                  </span>
                  {group.label}
                </span>
                <span className="group-count">
                  {groupTicked}/{groupTotal}
                </span>
              </h3>
              <ul className="items">
                {group.items.map((item) => {
                  const quantity = formatQuantity(item.quantity)
                  return (
                    <li
                      key={item.id}
                      className={`item${item.checked ? ' checked' : ''}`}
                      data-item-id={item.id}
                    >
                      <label className="item-main">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => toggle(item.id, item.checked)}
                        />
                        <span className="box" aria-hidden="true">
                          <svg width="14" height="14" viewBox="0 0 14 14">
                            <path
                              d="M2.5 7.5l3 3 6-6.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <span className="item-name">{item.name}</span>
                        {quantity !== '' && <span className="item-qty">{quantity}</span>}
                      </label>
                      <CategoryPicker
                        name={item.name}
                        value={group.category}
                        onChange={(category) =>
                          dispatch({ type: 'setCategory', name: item.name, category })
                        }
                      />
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </main>

      <div className="floating">
        <ConfirmButton
          className={allDone ? 'primary' : ''}
          confirmLabel={`Finish and keep ${items.length - done} for next time?`}
          needsConfirm={!allDone}
          onConfirm={() => dispatch({ type: 'cleanUp' })}
        >
          Clean up
        </ConfirmButton>
      </div>
    </div>
  )
}
