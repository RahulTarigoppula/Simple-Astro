import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EngineError } from "../engine/errors";
import { RouteError } from "./RouteError";
import { failureKind, installCrashGuards, loadScreen, recovery, reloadOnce } from "./RouteErrorRecovery";
import { RootBoundary } from "./RouteErrorRoot";

let fault: unknown = null;
function Screen() {
  if (fault) throw fault;
  return <p>the screen itself</p>;
}

const gone = async (): Promise<{ default: React.ComponentType }> => {
  throw new TypeError("Failed to fetch dynamically imported module: https://x.test/assets/PatriScreen-abc123.js");
};

function app(path = "/patri/x") {
  const router = createMemoryRouter(
    [
      {
        element: (
          <div>
            <nav>the shell</nav>
            <Outlet />
          </div>
        ),
        errorElement: <RouteError />,
        hydrateFallbackElement: <div aria-busy="true" />,
        children: [
          { index: true, element: <Screen /> },
          { path: "patri/:id", element: <Screen />, errorElement: <RouteError /> },
          { path: "gone", lazy: () => loadScreen(gone), errorElement: <RouteError /> },
          { path: "gone-raw", lazy: async () => ({ Component: (await gone()).default }), errorElement: <RouteError /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

let reload: ReturnType<typeof vi.fn>;
let clock = 1_000_000;

beforeEach(() => {
  fault = null;
  clock += 10 * 60_000;
  sessionStorage.clear();
  recovery.leaving = false;
  reload = vi.fn();
  vi.spyOn(recovery, "reload").mockImplementation(reload as () => void);
  vi.spyOn(recovery, "now").mockImplementation(() => clock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the error page", () => {
  it("a screen that throws shows a kind message, a way to try again and a way home, never a blank page", async () => {
    fault = new TypeError("Cannot read properties of undefined (reading 'birth')");
    const router = app();
    expect(await screen.findByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/could not be shown/);
    expect(alert).not.toHaveTextContent(/undefined|TypeError/);
    expect(screen.getByText(/Your saved people and settings are not affected/)).toBeInTheDocument();
    expect(screen.getByText(/For whoever helps you: TypeError/)).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();

    // the fault has passed: "Try again" draws the same screen, at the same address
    fault = null;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("the screen itself")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/patri/x");
  });

  it("the way home leads home", async () => {
    fault = new Error("boom");
    const router = app();
    const home = await screen.findByRole("link", { name: "Back home" });
    fault = null;
    await userEvent.click(home);
    expect(await screen.findByText("the screen itself")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
  });

  it("on the home screen itself the second way out is a reload, not a link back to where it failed", async () => {
    fault = new Error("boom");
    app("/");
    await userEvent.click(await screen.findByRole("button", { name: "Reload the app" }));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("link", { name: "Back home" })).toBeNull();
  });

  it("an engine refusal is shown in the engine's own plain words", async () => {
    fault = new EngineError("TIME_INVALID", "this clock time did not exist in America/New_York (a clock change skipped it)");
    app();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "This clock time did not exist in America/New_York (a clock change skipped it). Check the birth date, time and place",
    );
    expect(screen.queryByText(/For whoever helps you/)).toBeNull();
  });

  it("a browser that will not store anything is told so, with a reload", async () => {
    fault = Object.assign(new Error("IndexedDB API missing"), { name: "MissingAPIError" });
    app();
    expect(await screen.findByRole("alert")).toHaveTextContent(/private window/);
    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("a screen whose file is gone after a new version reloads the page once, by itself", async () => {
    app("/gone");
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("heading", { name: "Something went wrong" })).toBeNull();
  });

  it("without loadScreen the router shows an empty shell for a screen that failed to load (why loadScreen exists)", async () => {
    const router = app("/");
    await screen.findByText("the screen itself");
    await router.navigate("/gone-raw");
    await waitFor(() => expect(router.state.errors).not.toBeNull());
    expect(screen.getByText("the shell")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it("if the reload did not help, it is not tried again: the page explains and offers the reload", async () => {
    expect(reloadOnce()).toBe(true); // the automatic reload a moment ago
    recovery.leaving = false; // the page has come back
    reload.mockClear();
    app("/gone");
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be loaded/);
    expect(reload).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe("reloading once", () => {
  it("never offline, never twice within a minute, never when the tab cannot remember", () => {
    const online = vi.spyOn(navigator, "onLine", "get");
    online.mockReturnValue(false);
    expect(reloadOnce()).toBe(false);
    online.mockReturnValue(true);
    expect(reloadOnce()).toBe(true);
    expect(reloadOnce()).toBe(false);
    clock += 61_000;
    expect(reloadOnce()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);

    clock += 10 * 60_000;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(reloadOnce()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("tells a missing screen file from an ordinary failed request", () => {
    expect(failureKind(new TypeError("Failed to fetch dynamically imported module: /assets/a.js"))).toBe("chunk");
    expect(failureKind(new TypeError("error loading dynamically imported module: /assets/a.js"))).toBe("chunk");
    expect(failureKind(new TypeError("Importing a module script failed."))).toBe("chunk");
    expect(failureKind(new Error("Unable to preload CSS for /assets/a.css"))).toBe("chunk");
    // a place search with no signal is not a reason to reload the page
    expect(failureKind(new TypeError("Failed to fetch"))).toBe("other");
    expect(failureKind(Object.assign(new Error("x"), { name: "VersionError" }))).toBe("newer-data");
    expect(failureKind(Object.assign(new Error("x"), { name: "OpenFailedError", inner: { name: "InvalidStateError" } }))).toBe("storage");
    expect(failureKind(undefined)).toBe("other");
  });

  it("the page-wide guards reload once for a lazy file that is gone, and leave other failures alone", () => {
    installCrashGuards();
    const lost = new Event("vite:preloadError", { cancelable: true });
    window.dispatchEvent(lost);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(lost.defaultPrevented).toBe(true);

    clock += 10 * 60_000;
    const other = Object.assign(new Event("unhandledrejection", { cancelable: true }), { reason: new TypeError("Failed to fetch") });
    window.dispatchEvent(other);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(other.defaultPrevented).toBe(false);

    const gone = Object.assign(new Event("unhandledrejection", { cancelable: true }), {
      reason: new TypeError("Failed to fetch dynamically imported module: /assets/a.js"),
    });
    window.dispatchEvent(gone);
    expect(reload).toHaveBeenCalledTimes(2);
    expect(gone.defaultPrevented).toBe(true);
  });
});

describe("the root boundary", () => {
  it("an error outside every screen still draws a page, and trying again brings the app back", async () => {
    fault = new Error("the shell itself broke");
    render(
      <RootBoundary>
        <Screen />
      </RootBoundary>,
    );
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back home" })).toBeInTheDocument();
    fault = null;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("the screen itself")).toBeInTheDocument();
  });

  it("an error in the error page itself is caught too", () => {
    fault = new Error("boom");
    const Broken = () => {
      throw new Error("the error page broke");
    };
    const router = createMemoryRouter([{ path: "/", element: <Screen />, errorElement: <Broken /> }]);
    render(
      <RootBoundary>
        <RouterProvider router={router} />
      </RootBoundary>,
    );
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
  });
});
