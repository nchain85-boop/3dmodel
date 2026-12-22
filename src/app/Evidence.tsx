import { sources, ui } from '../content/content.ts';
import type { Fact } from '../content/schema.ts';

/** Says how far a statement can be trusted, and where it comes from. */
export function Evidence({ status, sourceIds }: Pick<Fact, 'status' | 'sourceIds'>) {
  return (
    <p className="evidence">
      <b className={status}>{ui.status[status]}</b>
      {sourceIds.length > 0 && `. ${sourceIds.length > 1 ? ui.sources : ui.source}: `}
      {sourceIds.map((id, i) => {
        const { author, title, url } = sources.get(id)!;
        return (
          <span key={id}>
            {i > 0 && '; '}
            <a href={url} target="_blank" rel="noreferrer">
              {author}, {title}
            </a>
          </span>
        );
      })}
    </p>
  );
}
