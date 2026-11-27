import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorCard } from "./RouteError";
import { failureKind, recovery, reloadOnce } from "./RouteErrorRecovery";

interface State {
  err: unknown;
  failed: boolean;
  reloading: boolean;
}

/**
 * The last line of defence, around the whole app: an error thrown outside any screen (in the
 * router itself, the shell, the motion provider, or in the route error page) would otherwise leave
 * a blank page. It needs nothing from the router or the database, so it can always draw.
 */
export class RootBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { err: null, failed: false, reloading: false };

  static getDerivedStateFromError(err: unknown): Partial<State> {
    return { err, failed: true };
  }

  override componentDidCatch(err: unknown, info: ErrorInfo): void {
    console.error(err, info.componentStack);
    if (failureKind(err) === "chunk" && reloadOnce()) this.setState({ reloading: true });
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    if (this.state.reloading || (recovery.leaving && failureKind(this.state.err) === "chunk"))
      return <div className="desk" aria-busy="true" />;
    return (
      <ErrorCard
        err={this.state.err}
        again={() => this.setState({ err: null, failed: false })}
        home={
          <button
            type="button"
            className="v-btn v-btn--ghost"
            onClick={() => {
              // the address first, then the page starts again on the home screen
              window.location.hash = "#/";
              recovery.reload();
            }}
          >
            Back home
          </button>
        }
      />
    );
  }
}
