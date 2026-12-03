import type { ReactNode } from 'react';
import { Info, Warn } from './Icons';

export function Empty({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3 className="h4">{title}</h3>
      {body && <p>{body}</p>}
      {action && <div className="mt-8">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="alert alert-err" role="alert">
      <Warn />
      <div>
        <strong>Couldn’t load this data.</strong> <span>{error.message}</span>
        {onRetry && <> <button className="copy-btn" style={{ color: 'inherit', textDecoration: 'underline' }} onClick={onRetry}>Try again</button></>}
      </div>
    </div>
  );
}

export function Alert({ kind = 'info', children }: { kind?: 'info' | 'ok' | 'warn' | 'err'; children: ReactNode }) {
  return <div className={`alert alert-${kind}`} role={kind === 'err' ? 'alert' : undefined}>{kind === 'warn' || kind === 'err' ? <Warn /> : <Info />}<div>{children}</div></div>;
}

export function Skel({ h = 16, w = '100%', r }: { h?: number; w?: number | string; r?: number }) {
  return <div className="skel" style={{ height: h, width: w, borderRadius: r }} />;
}
