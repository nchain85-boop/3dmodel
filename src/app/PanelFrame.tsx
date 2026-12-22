import { type ReactNode, useEffect, useRef } from 'react';
import { ui } from '../content/content.ts';
import { useApp } from './store.ts';

/** The right-hand panel: a title, scrolling content and buttons that stay in view. */
export function PanelFrame({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const { stop, panel, setPanel } = useApp();
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    heading.current?.focus();
    // The caption button comes back when the panel closes, and keyboard users continue from there.
    return () => void setTimeout(() => document.getElementById('open-panel')?.focus());
  }, []);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [stop, panel]);

  return (
    <aside className="panel" aria-labelledby="panel-name">
      <div className="panel-scroll" ref={scroller}>
        <h2 id="panel-name" ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {children}
        <div className="actions">
          {actions}
          <button type="button" className="quiet" onClick={() => setPanel('closed')}>
            {ui.close}
          </button>
        </div>
      </div>
    </aside>
  );
}
