import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  mountMarkdown,
  configureMarkdownImages,
  type ArchivedImageAsset,
  type ArchiveContext,
} from '../enhanced-renderer/renderer.js';
import { setRendererLocale } from '../enhanced-renderer/locale.js';
import { useUIStore } from '../store';
import { jsonResponseMarkdown } from '../json-response.js';
import { queryHighlightRegex } from '../utils';
import '../enhanced-renderer/enhanced-markdown.css';

interface MarkdownProps {
  readonly text: string;
  readonly className?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly raw?: unknown;
  readonly turn?: object;
  readonly resolveContext?: (turn: object) => ArchiveContext;
  readonly assets?: readonly ArchivedImageAsset[];
  readonly unavailableAssets?: boolean;
  readonly role?: 'user' | 'thinking' | 'ai';
  readonly collapsed?: boolean;
  readonly collection?: string;
  /** Search targets and live responses may render immediately. */
  readonly eager?: boolean;
  /** Highlight visible source text when a search opens this turn. */
  readonly highlightQuery?: string;
}

function highlightMatches(root: HTMLElement, query: string) {
  const regex = queryHighlightRegex(query);
  if (!regex) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (
      !node.parentElement?.closest(
        'button, input, select, textarea, svg, math, mark, mjx-container, .code-block-titlebar, [aria-hidden="true"]',
      ) &&
      regex.test(node.data)
    )
      nodes.push(node);
  }
  for (const node of nodes) {
    const fragment = document.createDocumentFragment();
    for (const [index, part] of node.data.split(regex).entries()) {
      if (index % 2) {
        const mark = document.createElement('mark');
        mark.textContent = part;
        fragment.append(mark);
      } else fragment.append(document.createTextNode(part));
    }
    node.replaceWith(fragment);
  }
}

/** A jump to later content must stay put when an earlier preview grows. */
function preserveFollowingContent(root: HTMLElement): (() => void) | undefined {
  let scroller = root.parentElement;
  while (scroller) {
    if (
      /(auto|scroll)/.test(getComputedStyle(scroller).overflowY) &&
      scroller.scrollHeight > scroller.clientHeight
    )
      break;
    scroller = scroller.parentElement;
  }
  if (!scroller) return;
  const viewport = scroller.getBoundingClientRect();
  const before = root.getBoundingClientRect();
  if (before.top >= viewport.top) return;
  let branch: Element = root;
  while (!branch.nextElementSibling && branch.parentElement && branch.parentElement !== scroller)
    branch = branch.parentElement;
  let anchor = branch.nextElementSibling;
  // Continuation groups use display:contents; anchor an actual rendered child.
  while (anchor && !anchor.getClientRects().length) {
    anchor =
      Array.from(anchor.querySelectorAll('*')).find((element) => element.getClientRects().length) ||
      anchor.nextElementSibling;
  }
  if (!anchor) return;
  const top = anchor.getBoundingClientRect().top;
  // Preserve already-visible following content, not an unseen part farther down
  // the conversation when the user is reading inside the current message.
  if (top >= viewport.bottom && before.bottom > viewport.top) return;
  const scrollParent = scroller;
  return () => {
    if (anchor.isConnected) scrollParent.scrollTop += anchor.getBoundingClientRect().top - top;
  };
}

/** A transient display adapter: archived source remains untouched for copy/export. */
export function Markdown({
  text,
  className,
  metadata,
  raw,
  turn,
  resolveContext,
  assets,
  unavailableAssets,
  role: messageRole,
  collapsed = false,
  eager = false,
  collection,
  highlightQuery,
}: MarkdownProps) {
  const role = messageRole ?? 'ai';
  const root = useRef<HTMLDivElement>(null);
  const restoreScroll = useRef<(() => void) | undefined>(undefined);
  const locale = useUIStore((state) => state.locale);
  const rich = useUIStore((state) => state.richRendering[role]);
  const imageLoadMode = useUIStore((state) => state.imageLoadMode);
  const display = useUIStore((state) => state.conversationDisplay);
  const [nearViewport, setNearViewport] = useState(false);
  const ready = eager || nearViewport || typeof IntersectionObserver === 'undefined';
  // Rendering a clipped 100,000-character reply still used to build its entire
  // math/diagram DOM. A bounded Markdown preview avoids that hidden work.
  const preview = text.length > 1800 ? `${text.slice(0, 1800)}…` : text;
  const source = collapsed ? preview : text;
  // Only conversation messages opt in. Note editors and other Markdown users
  // keep their existing interpretation; the original message is never changed.
  const displayed = useMemo(
    () =>
      ready && messageRole && display.jsonAsCode
        ? (jsonResponseMarkdown(source, role) ?? source)
        : source,
    [ready, messageRole, display.jsonAsCode, source, role],
  );

  useEffect(() => {
    if (ready || !root.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (root.current) restoreScroll.current = preserveFollowingContent(root.current);
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '320px 0px' },
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [ready]);

  useLayoutEffect(() => {
    if (!root.current || !ready) return;
    setRendererLocale(locale);
    const unmount = mountMarkdown(root.current, displayed, {
      metadata,
      raw,
      archiveContext: rich && !collapsed && turn ? resolveContext?.(turn) : undefined,
      assets: collapsed ? undefined : assets,
      unavailableAssets: !collapsed && unavailableAssets,
      // A remount for code presentation or search highlights also creates new
      // image controllers. Seed those with the current policy. Mode-only
      // changes configure the existing controllers in the effect below.
      imageMode: collapsed ? 'click' : useUIStore.getState().imageLoadMode,
      rich: rich && !collapsed,
      collection,
      codeDownloads: display.codeDownloads && !collapsed,
      codeWrap: display.codeWrap,
      codeLineNumbers: display.codeLineNumbers,
    });
    if (highlightQuery) highlightMatches(root.current, highlightQuery);
    restoreScroll.current?.();
    restoreScroll.current = undefined;
    return unmount;
  }, [
    displayed,
    metadata,
    raw,
    turn,
    resolveContext,
    assets,
    unavailableAssets,
    rich,
    locale,
    collapsed,
    ready,
    collection,
    display.codeDownloads,
    display.codeWrap,
    display.codeLineNumbers,
    highlightQuery,
  ]);
  useLayoutEffect(() => {
    if (root.current && ready)
      configureMarkdownImages(root.current, {
        mode: collapsed ? 'click' : imageLoadMode,
        collection,
      });
  }, [collapsed, ready, collection, imageLoadMode]);
  return (
    <div
      ref={root}
      className={`md-body message-content enhanced-markdown${className ? ` ${className}` : ''}`}
      data-render-mode={rich && !collapsed ? 'rich' : 'basic'}
      data-render-state={ready ? 'mounted' : 'deferred'}
      data-render-preview={collapsed || undefined}
    >
      {!ready ? <span className="markdown-deferred-preview">{preview}</span> : null}
    </div>
  );
}
