export interface ArchivedImageAsset {
  readonly url: string;
  readonly label?: string;
  readonly source?: string;
  readonly query?: string;
  readonly ref?: string;
  readonly ref_id?: string;
}
export type ArchiveContext = Readonly<Record<string, unknown>>;
export function archiveContextFor(raw: unknown): (turn: object) => ArchiveContext;
type ImageResolver = (source: string, context: { readonly collection?: string }) =>
  string | null | Promise<string | null>;
export interface RenderOptions {
  readonly resolveImage?: ImageResolver;
  /** Basic mode retains Markdown but leaves math, diagrams and rich widgets as source. */
  readonly rich?: boolean;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly raw?: unknown;
  readonly archiveContext?: ArchiveContext;
  readonly imageMode?: 'click' | 'auto';
  readonly assets?: readonly ArchivedImageAsset[];
  readonly unavailableAssets?: boolean;
  readonly collection?: string;
  readonly codeDownloads?: boolean;
  readonly codeWrap?: boolean;
  readonly codeLineNumbers?: boolean;
}
/** Mount safe display content; returns cleanup for observers and asynchronous renders. */
export function mountMarkdown(
  container: HTMLElement,
  text: string,
  options?: RenderOptions,
): () => void;
export function configureMarkdownImages(
  container: HTMLElement,
  options: { readonly mode: 'click' | 'auto'; readonly collection?: string; readonly resolveImage?: ImageResolver },
): void;
