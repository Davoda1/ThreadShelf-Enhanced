import { StableLabel } from './StableLabel';
import { ReadAloud } from '../tts/ReadAloud';
import { speechSource, TtsScope } from '../tts/runtime';
import { t, useI18n, formatNumber } from '../i18n';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ThreadTurn, RoleFilters } from '../types';
import { Icons } from '../icons';
import { getProvider } from '../constants';
import {
  collLabel,
  shortPath,
  fmtModel,
  compactModel,
  fmtDate,
  copyText,
  buildThreadMarkdown,
  slugify,
  downloadFile,
} from '../utils';
import { toast, confirmDialog } from '../toast';
import { api } from '../api';
import { Markdown } from './Markdown';
import { ThreadContinuation } from './ThreadContinuation';
import { useCollectionLock } from '../import-jobs';
import { useUIStore } from '../store';
import { shouldHideJsonResponse } from '../json-response.js';
import { createReasoningReader, intermediateJsonTurnPositions } from '../intermediate-json.js';
import { archiveContextFor } from '../enhanced-renderer/renderer.js';

const THREADSHELF_CHAT_PREFIX = 'threadshelf://chat/';

interface ThreadReaderProps {
  readonly sourceFile: string;
  readonly collection: string;
  readonly conversationKey?: string;
  readonly title?: string;
  readonly matchIdx?: number;
  readonly provider?: string;
  readonly model?: string;
  readonly onBack: () => void;
  readonly onMenu: () => void;
  readonly query: string;
  readonly onSimilar?: (text: string) => void;
}

const COLLAPSE_AT = 1800;

function formatCount(n: number): string {
  return formatNumber(n);
}

function CopyBtn({ text }: { readonly text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void copyText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  };
  return (
    <button className="copy-turn" onClick={handleCopy}>
      <StableLabel current={copied ? t('copied') : t('copy')} labels={[t('copy'), t('copied')]} />
    </button>
  );
}

function getTurnRole(turn: ThreadTurn): 'user' | 'thinking' | 'ai' {
  if (turn.user !== undefined) return 'user';
  if (turn.thinking !== undefined) return 'thinking';
  return 'ai';
}

function getTurnText(turn: ThreadTurn): string {
  return turn.user ?? turn.thinking ?? turn.ai ?? '';
}

export function ThreadReader({
  sourceFile,
  collection,
  conversationKey,
  title: initialTitle,
  matchIdx,
  provider: providerKey,
  model: modelName,
  onBack,
  onMenu,
  query,
  onSimilar,
}: ThreadReaderProps) {
  useI18n();
  const jsonVisibility = useUIStore((state) => state.conversationDisplay.jsonVisibility);
  const hideIntermediateJson = useUIStore(
    (state) => state.conversationDisplay.hideIntermediateJson,
  );
  const [resolvedCollection, setResolvedCollection] = useState(collection);
  const collectionLock = useCollectionLock(resolvedCollection);
  const [originalIdentity, setOriginalIdentity] = useState<unknown>(undefined);
  const [originalConversation, setOriginalConversation] = useState<unknown>(undefined);
  const [turns, setTurns] = useState<ThreadTurn[] | null>(null);
  const resolveContext = useMemo(
    () => archiveContextFor(originalConversation),
    [originalConversation],
  );
  const readReasoning = useMemo(() => createReasoningReader(originalConversation), [originalConversation]);
  const intermediate = useMemo(
    () => intermediateJsonTurnPositions(turns || [], hideIntermediateJson),
    [turns, hideIntermediateJson],
  );
  const [createdInThreadShelf, setCreatedInThreadShelf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState<RoleFilters>({ user: true, thinking: false, ai: true });
  const [showThreadShelfTurns, setShowThreadShelfTurns] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const innerRef = useRef<HTMLDivElement>(null);
  const matchedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const resetId = window.setTimeout(() => {
      setTurns(null);
      setOriginalConversation(undefined);
      setOriginalIdentity(undefined);
      setCreatedInThreadShelf(false);
      setError(null);
      setExpanded(new Set());
    }, 0);

    const col = collection === '__all__' ? 'all' : collection;
    const controller = new AbortController();

    void api
      .thread(sourceFile, col, conversationKey, controller.signal)
      .then((d) => {
        setTurns(d.turns);
        setResolvedCollection(d.collection || collection);
        setOriginalConversation(d.raw);
        setOriginalIdentity(d.sourceIdentity);
        setCreatedInThreadShelf(d.createdInThreadShelf);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Unknown error');
      });

    return () => {
      window.clearTimeout(resetId);
      controller.abort();
    };
  }, [sourceFile, collection, conversationKey]);

  // Auto-open the thinking filter when the match is a reasoning turn. Kept
  // separate from the fetch effect so jumping between matches in the same
  // thread does not reset and refetch it.
  useEffect(() => {
    if (!turns || matchIdx == null) return undefined;
    const matchedTurn = turns[Number(matchIdx)];
    if (!matchedTurn || (getTurnRole(matchedTurn) !== 'thinking' && readReasoning(matchedTurn) === null)) return undefined;
    const id = window.setTimeout(() => {
      setVisible((v) => (v.thinking ? v : { ...v, thinking: true }));
    }, 0);
    return () => window.clearTimeout(id);
  }, [turns, matchIdx, readReasoning]);

  useEffect(() => {
    if (matchedRef.current && innerRef.current) {
      const top = matchedRef.current.offsetTop - 140;
      innerRef.current.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }, [turns]);

  const toggleRole = (r: keyof RoleFilters) => setVisible((v) => ({ ...v, [r]: !v[r] }));

  const toggleExpand = (i: number) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const jumpMatch = useCallback(() => {
    const matchedTurn = matchIdx == null ? undefined : turns?.[matchIdx];
    if (
      matchedTurn &&
      !matchedTurn.unavailableAssets &&
      !matchedTurn.assets?.length &&
      (intermediate.has(Number(matchIdx)) ||
        shouldHideJsonResponse(getTurnText(matchedTurn), getTurnRole(matchedTurn), jsonVisibility))
    ) {
      toast.info(t('The matched response is hidden by your conversation display settings.'));
      return;
    }
    if (matchedRef.current && innerRef.current) {
      innerRef.current.scrollTo({
        top: Math.max(0, matchedRef.current.offsetTop - 140),
        behavior: 'smooth',
      });
    }
  }, [turns, matchIdx, jsonVisibility, intermediate]);

  const copyThread = useCallback(() => {
    if (!turns) return;
    const text = turns
      .map((t) => {
        const role = getTurnRole(t);
        const label = { user: 'User', thinking: 'Thinking', ai: 'Response' }[role];
        return `${label}:\n${getTurnText(t).trim()}`;
      })
      .filter(Boolean)
      .join('\n\n');
    void copyText(text).then((ok) =>
      ok ? toast.success(t('Conversation copied.')) : toast.error(t('Clipboard unavailable.')),
    );
  }, [turns]);

  const copyMatched = useCallback(() => {
    if (turns && matchIdx != null) {
      const t = turns[matchIdx];
      if (t) void copyText(getTurnText(t));
    }
  }, [turns, matchIdx]);

  const conversationStats = turns
    ? turns.reduce(
        (acc, turn) => {
          const text = readReasoning(turn) ?? getTurnText(turn);
          acc.chars += text.length;
          acc.words += text.trim() ? text.trim().split(/\s+/).length : 0;
          return acc;
        },
        { chars: 0, words: 0 },
      )
    : { chars: 0, words: 0 };

  let title = initialTitle?.trim() || shortPath(sourceFile);
  if (turns && !initialTitle?.trim()) {
    const first = turns.find((t) => t.user !== undefined);
    if (first) {
      const txt = (first.user ?? '').trim();
      title = txt.length > 80 ? `${txt.slice(0, 77)}…` : txt || title;
    }
  }

  const queryClient = useQueryClient();
  const provColor = getProvider(providerKey).color;
  const detectedModel =
    fmtModel(modelName) || (turns ? fmtModel(turns.find((t) => t.model)?.model) : '');

  // A ThreadShelf-created conversation is addressable by its chat id, so it can
  // be deleted straight from search, not only from the Chats view.
  const threadShelfChatId = createdInThreadShelf
    ? conversationKey || sourceFile.replace(THREADSHELF_CHAT_PREFIX, '')
    : '';

  const deleteThreadShelfChat = async () => {
    if (!threadShelfChatId || collectionLock) return;
    const confirmed = await confirmDialog({
      title: t('Delete “{title}”?', { title }),
      message: t('The conversation and its search index entries will be permanently removed.'),
      confirmLabel: t('Delete chat'),
      danger: true,
    });
    if (!confirmed) return;
    try {
      await api.deleteGenerationThread(threadShelfChatId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['collections'] }),
        queryClient.invalidateQueries({ queryKey: ['files'] }),
        queryClient.invalidateQueries({ queryKey: ['search'] }),
      ]);
      toast.success(t('Conversation deleted.'));
      onBack();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Could not delete this chat.');
    }
  };

  const exportMarkdown = () => {
    if (!turns) return;
    const md = buildThreadMarkdown(title, turns, {
      model: detectedModel || modelName,
      sourceFile,
      collection: collLabel(collection),
    });
    downloadFile(`${slugify(title)}.md`, md);
    toast.success(t('Exported as Markdown.'));
  };

  const exportJson = () => {
    if (!turns) return;
    const portableTurns = turns.map((turn) =>
      turn.model ? { ...turn, model: fmtModel(turn.model) } : turn,
    );
    const payload = {
      title,
      sourceFile,
      collection,
      conversationKey: conversationKey || undefined,
      model: detectedModel || modelName || undefined,
      exportedAt: new Date().toISOString(),
      turns: portableTurns,
      raw: originalConversation,
      sourceIdentity: originalIdentity,
    };
    downloadFile(
      `${slugify(title)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    toast.success(t('Exported as JSON.'));
  };

  return (
    <div
      id="threadOverlay"
      className="thread"
      style={{ '--provider-color': provColor } as React.CSSProperties}
    >
      <div className="thread-bar">
        <button
          className="icon-btn mobile-menu-btn"
          onClick={onMenu}
          aria-label={t('Open sidebar')}
        >
          {Icons.menu}
        </button>
        <button id="threadClose" className="thread-back" onClick={onBack} title="Esc">
          {Icons.arrowLeft}
          <span>{t('Back')}</span>
        </button>
        <span className="title-preview" title={title}>
          {turns ? title : t('Loading…')}
        </span>
        {detectedModel && (
          <span className="bar-meta">
            <span className="pdot" style={{ background: provColor }} />
            <span className="bar-model">{detectedModel}</span>
          </span>
        )}
        <span className="path-crumb" title={sourceFile}>
          <span className="coll">{collLabel(collection)}</span>
          <span className="sl">/</span>
          <span>{shortPath(sourceFile)}</span>
        </span>
        <kbd>Esc</kbd>
      </div>

      {error && (
        <div className="banner err" style={{ margin: 16 }}>
          <span className="ico">{Icons.warn}</span>
          <div className="grow">{t(error)}</div>
        </div>
      )}

      {collectionLock && (
        <div className="banner" role="status">
          <span>{t('Collection replacement in progress. Changes are temporarily blocked.')}</span>{' '}
          <a href="/indexing">{t('View import progress')}</a>
        </div>
      )}

      <TtsScope sourceId={speechSource(resolvedCollection, sourceFile, conversationKey)} />
      {turns && (
        <div id="threadContent" className="thread-inner" ref={innerRef}>
          <div className="thread-hero">
            <h1>{title}</h1>
            <div className="meta-row">
              {detectedModel && (
                <>
                  <span className="item">
                    <span className="k">{t('model')}</span>
                    <span className="v">{detectedModel}</span>
                  </span>
                  <span className="sep">·</span>
                </>
              )}
              <span className="item">
                <span className="k">{t('turns')}</span>
                <span className="v">{turns.length}</span>
              </span>
              <span className="sep">·</span>
              <span className="item">
                <span className="k">{t('length')}</span>
                <span className="v">
                  {formatCount(conversationStats.words)} {t('words')}
                </span>
              </span>
              <span className="sep">·</span>
              <span className="item">
                <span className="k">{t('chars')}</span>
                <span className="v">{formatCount(conversationStats.chars)}</span>
              </span>
              <span className="sep">·</span>
              <span className="item">
                <span className="k">{t('file')}</span>
                <span className="v">{shortPath(sourceFile)}</span>
              </span>
              {matchIdx != null && (
                <>
                  <span className="sep">·</span>
                  <span className="item">
                    <span className="k">{t('match')}</span>
                    <span className="v match">
                      {t('turn #')}
                      {matchIdx}
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="thread-actions-bar">
            {matchIdx != null && (
              <button className="btn sm" onClick={jumpMatch}>
                {Icons.zap} {t('Jump to match')}{' '}
              </button>
            )}
            <button className="btn sm" onClick={copyThread}>
              {Icons.copy} {t('Copy conversation')}{' '}
            </button>
            <button className="btn sm" onClick={exportMarkdown}>
              {Icons.download} {t('Export .md')}{' '}
            </button>
            <button className="btn sm" onClick={exportJson}>
              {Icons.download} {t('Export .json')}{' '}
            </button>
            {matchIdx != null && (
              <button className="btn sm ghost" onClick={copyMatched}>
                {Icons.copy} {t('Copy matched turn')}{' '}
              </button>
            )}
            {threadShelfChatId && (
              <button
                id="deleteThreadShelfChat"
                className="btn sm ghost danger"
                disabled={Boolean(collectionLock)}
                onClick={() => void deleteThreadShelfChat()}
              >
                {Icons.trash} {t('Delete chat')}{' '}
              </button>
            )}
            <span style={{ flex: 1 }} />
            <div className="role-toggles" role="group">
              {[
                { id: 'user' as const, label: t('User') },
                { id: 'thinking' as const, label: t('Reasoning') },
                { id: 'ai' as const, label: t('Response') },
              ].map((r) => (
                <label key={r.id} className="role-toggle" data-role={r.id} data-on={visible[r.id]}>
                  <input
                    type="checkbox"
                    checked={visible[r.id]}
                    onChange={() => toggleRole(r.id)}
                  />
                  <span className="rt-dot" />
                  <span>{r.label}</span>
                </label>
              ))}
              {!createdInThreadShelf && turns.some((turn) => turn.createdInThreadShelf) && (
                <label
                  className="role-toggle"
                  data-role="threadshelf"
                  data-on={showThreadShelfTurns}
                  title={t(
                    'Turns generated locally in ThreadShelf as continuations of this imported thread',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={showThreadShelfTurns}
                    onChange={(event) => setShowThreadShelfTurns(event.target.checked)}
                  />
                  <span className="rt-dot" />
                  <span>{t('Continuations')}</span>
                </label>
              )}
            </div>
          </div>

          <div className="thread-body">
            {turns.map((turn, i) => {
              const sourceRole = getTurnRole(turn);
              const nativeReasoning = readReasoning(turn);
              const role = nativeReasoning === null ? sourceRole : 'thinking';
              const originalText = getTurnText(turn);
              const text = nativeReasoning ?? originalText;
              const isMatch = matchIdx != null && i === Number(matchIdx);
              const isReasoning = role === 'thinking';
              const isLong = text.length > COLLAPSE_AT;
              const isLongOpen = expanded.has(i) || isMatch;

              if (!showThreadShelfTurns && turn.createdInThreadShelf) return null;
              if (
                intermediate.has(i) ||
                (!turn.unavailableAssets &&
                  !turn.assets?.length &&
                  shouldHideJsonResponse(originalText, sourceRole, jsonVisibility))
              )
                return null;
              if (!visible[role] && !isReasoning) return null;

              if (!visible[role] && isReasoning) {
                const isOpen = expanded.has(i);
                return (
                  <div key={i} className="turn turn-stub" data-role="thinking">
                    <button
                      className="reasoning-stub"
                      data-open={isOpen}
                      onClick={() => toggleExpand(i)}
                    >
                      <span className="rs-r">R</span>
                      <span className="rs-label">{t('reasoning')}</span>
                      <span className="rs-idx">#{i}</span>
                      <span className="rs-chevron">{isOpen ? '−' : '+'}</span>
                    </button>
                    {isOpen && (
                      <Markdown
                        className="reasoning-stub-body"
                        text={text}
                        role="thinking"
                        metadata={turn.metadata}
                        raw={turn.raw}
                        turn={turn}
                        resolveContext={resolveContext}
                        assets={turn.assets}
                        unavailableAssets={turn.unavailableAssets}
                        collection={resolvedCollection}
                        eager
                      />
                    )}
                    {isOpen && (
                      <ReadAloud
                        text={text}
                        sourceId={speechSource(resolvedCollection, sourceFile, conversationKey)}
                        messageId={`${i}:thinking`}
                        role="thinking"
                        label={`${t('Reasoning')} · ${i + 1}`}
                      />
                    )}
                  </div>
                );
              }

              const initial = { user: 'U', thinking: 'R', ai: 'A' }[role];
              const roleTag = { user: t('user'), thinking: t('reasoning'), ai: t('response') }[
                role
              ];

              return (
                <div
                  key={i}
                  ref={isMatch ? matchedRef : null}
                  className="turn"
                  data-role={role}
                  data-matched={isMatch}
                  data-origin={turn.createdInThreadShelf ? 'threadshelf' : 'archive'}
                >
                  <div className="turn-avatar" title={roleTag}>
                    {initial}
                  </div>
                  <div className="turn-content">
                    <div className="turn-head">
                      <span className="role-tag">{roleTag}</span>
                      <span className="turn-idx">#{i}</span>
                      {role === 'ai' && fmtModel(turn.model) && (
                        <span className="turn-model" title={turn.model}>
                          {compactModel(turn.model)}
                        </span>
                      )}
                      {turn.createdInThreadShelf && !createdInThreadShelf && (
                        <span className="threadshelf-turn-badge">ThreadShelf</span>
                      )}
                      {fmtDate(turn.createdAt) && (
                        <time className="turn-date" dateTime={turn.createdAt}>
                          {fmtDate(turn.createdAt)}
                        </time>
                      )}
                      {isMatch ? (
                        <span className="match-pill">{t('● match')}</span>
                      ) : (
                        <CopyBtn text={originalText} />
                      )}
                      <ReadAloud
                        text={text}
                        sourceId={speechSource(resolvedCollection, sourceFile, conversationKey)}
                        messageId={`${i}:${role}`}
                        role={role}
                        label={`${t(role === 'ai' ? 'Response' : role === 'thinking' ? 'Reasoning' : 'User')} · ${i + 1}`}
                      />
                      {onSimilar && (
                        <button
                          className="copy-turn"
                          title={t('Search for similar passages')}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSimilar(originalText);
                          }}
                        >
                          {' '}
                          {t('similar')}{' '}
                        </button>
                      )}
                    </div>
                    <div className="turn-body" data-collapsed={isLong && !isLongOpen}>
                      <Markdown
                        text={text}
                        role={role}
                        metadata={turn.metadata}
                        raw={turn.raw}
                        turn={turn}
                        resolveContext={resolveContext}
                        assets={turn.assets}
                        unavailableAssets={turn.unavailableAssets}
                        collection={resolvedCollection}
                        collapsed={isLong && !isLongOpen}
                        eager={isMatch}
                        highlightQuery={isMatch ? query : undefined}
                      />
                    </div>
                    {isLong && (
                      <button className="show-more" onClick={() => toggleExpand(i)}>
                        {isLongOpen ? t('Show less') : t('Show more')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <ThreadContinuation
              baseTurnIndex={turns.length}
              sourceFile={sourceFile}
              collection={resolvedCollection}
              conversationKey={conversationKey}
              showThreadShelfTurns={showThreadShelfTurns}
            />

            <div className="thread-end" aria-hidden="true">
              <span className="dot" />
              <span>{t('End of conversation')}</span>
              <span className="dot" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
