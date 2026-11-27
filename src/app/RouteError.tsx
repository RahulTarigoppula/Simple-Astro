import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useRouteError } from "react-router";
import { failureDetail, failureKind, failureWords, recovery, reloadOnce } from "./RouteErrorRecovery";

/** The card every failure is shown on: what happened in plain words, a way to try again, a way home. */
export function ErrorCard({ err, again, home }: { err: unknown; again: () => void; home: React.ReactNode }) {
  const kind = failureKind(err);
  const detail = failureDetail(err);
  // Only another go at the same screen can clear a passing fault; the rest need the page itself again.
  const reloads = kind === "chunk" || kind === "storage" || kind === "newer-data";
  return (
    <main className="screen v-screen" aria-label="Error">
      <div className="v-page">
        <div className="v-card v-empty" style={{ marginTop: "var(--space-8)" }}>
          <span className="v-empty__art" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5.5M12 16.5v.2" />
            </svg>
          </span>
          <h1 className="v-title">Something went wrong</h1>
          <p className="v-lede" role="alert">
            {failureWords(err)}
          </p>
          <div className="v-actions">
            <button type="button" className="v-btn" onClick={reloads ? () => recovery.reload() : again}>
              {reloads ? "Reload" : "Try again"}
            </button>
            {home}
          </div>
          <p className="v-small v-muted">Your saved people and settings are not affected.</p>
          {detail && kind !== "engine" ? (
            <p className="v-small v-muted" style={{ overflowWrap: "anywhere" }}>
              For whoever helps you: {detail}
            </p>
          ) : null}
        </div>
      </div>
    </main>
  );
}

/** One plain page for any failure in a screen: what happened, and two ways out. */
export function RouteError() {
  const err = useRouteError();
  const location = useLocation();
  const navigate = useNavigate();
  // A screen whose file is gone (a newer version has replaced it) is fetched again by one reload,
  // without the person having to read anything. If that was already tried, the page explains.
  // (React may draw this page twice for one error; the second time the reload is already under way.)
  const [reloading] = useState(() => failureKind(err) === "chunk" && (recovery.leaving || reloadOnce()));
  useEffect(() => {
    if (!reloading) console.error(err);
  }, [err, reloading]);
  if (reloading) return <div className="desk" aria-busy="true" />;
  const atHome = location.pathname === "/";
  return (
    <ErrorCard
      err={err}
      // going to the same address again clears the error and draws the screen afresh
      again={() => void navigate(`${location.pathname}${location.search}`, { replace: true })}
      home={
        atHome ? (
          <button type="button" className="v-btn v-btn--ghost" onClick={() => recovery.reload()}>
            Reload the app
          </button>
        ) : (
          <Link className="v-btn v-btn--ghost" to="/">
            Back home
          </Link>
        )
      }
    />
  );
}
