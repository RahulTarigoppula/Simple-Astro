import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../data/db";
import { upsertProfile } from "../../data/repo";
import { REFERENCE_PROFILE } from "../../engine/patri";
import CaptureScreen from "./CaptureScreen";
import { detectHand, loadHandLandmarker } from "./mediapipe";

vi.mock("./mediapipe", () => ({
  loadHandLandmarker: vi.fn(() => Promise.resolve()),
  detectHand: vi.fn(() => Promise.resolve({ ok: false, reason: "no-hand" })),
}));

const ID = REFERENCE_PROFILE.id;
function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/hast/:id/capture", element: <CaptureScreen /> },
      { path: "/hast/:id", element: <p>the palm screen</p> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}
const setCamera = (getUserMedia: (() => Promise<never>) | undefined) =>
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: getUserMedia ? { getUserMedia } : undefined });

beforeEach(async () => {
  await db.delete();
  await db.open();
  await upsertProfile(REFERENCE_PROFILE);
  vi.mocked(loadHandLandmarker).mockImplementation(() => Promise.resolve());
  vi.stubGlobal("createImageBitmap", () => Promise.resolve({ width: 800, height: 600, close: () => undefined }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setCamera(undefined);
});

describe("palm capture without a camera", () => {
  it("no camera: says so and offers a photo; a photo with no hand in it is explained on the screen", async () => {
    setCamera(undefined);
    renderAt(`/hast/${ID}/capture?hand=right`);
    expect(await screen.findByRole("heading", { name: "No camera was found" })).toBeInTheDocument();
    expect(screen.getByText(/You can still get a reading from a photo you already have/)).toBeInTheDocument();
    const choose = await screen.findByRole("button", { name: "Choose a photo instead" });
    await waitFor(() => expect(choose).toBeEnabled());
    const input = document.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "cat.jpg", { type: "image/jpeg" })] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("No hand was found in this picture.");
    expect(detectHand).toHaveBeenCalled();
    // the way on is still there, and says what it now does
    expect(screen.getByRole("button", { name: "Choose another photo" })).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Back" }).length).toBeGreaterThan(0);
  });

  it("camera refused: says how to allow it, and offers a photo", async () => {
    setCamera(() => Promise.reject(new DOMException("no", "NotAllowedError")));
    renderAt(`/hast/${ID}/capture?hand=left`);
    expect(await screen.findByRole("heading", { name: "The camera is switched off for this app" })).toBeInTheDocument();
    expect(screen.getByText(/allow the camera in the browser or phone settings/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose a photo instead" })).toBeInTheDocument();
  });

  it("a camera that never answers still leaves the photo path open", async () => {
    setCamera(() => new Promise<never>(() => undefined));
    renderAt(`/hast/${ID}/capture?hand=right`);
    expect(await screen.findByRole("heading", { name: "Opening the camera…" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Choose a photo instead" })).toBeEnabled());
  });

  it("asked for a photo: the camera is never opened", async () => {
    const getUserMedia = vi.fn(() => new Promise<never>(() => undefined));
    setCamera(getUserMedia);
    renderAt(`/hast/${ID}/capture?hand=right&src=photo`);
    expect(await screen.findByRole("heading", { name: "Choose a photo of your palm" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "A photo of your right palm" })).toBeInTheDocument();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("when the hand finder cannot open, it says so and can be tried again", async () => {
    setCamera(undefined);
    vi.mocked(loadHandLandmarker).mockImplementationOnce(() => Promise.reject(new Error("offline")));
    renderAt(`/hast/${ID}/capture?hand=right`);
    expect(await screen.findByText(/The part that finds the hand could not open/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose a photo instead" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Choose a photo instead" })).toBeEnabled());
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});
