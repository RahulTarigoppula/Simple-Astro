import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../data/db";
import { saveSettings } from "../../data/repo";
import { getSpeechState, RATE_KEY, resetSpeechForTests, stop } from "../../platform/speech";
import { type FakeSynth, installFakeSpeech, removeFakeSpeech } from "../../test/fake-speech";
import { collectText, ReadAloud } from "./ReadAloud";

describe("collectText", () => {
  it("reads a section in order and leaves out what is not for reading", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <h2>Good for</h2>
      <ul><li>Study</li><li>A <b>long</b> walk</li></ul>
      <nav><a href="#/x">Elsewhere</a></nav>
      <p>Rāhu Kāla, <span>3:00 pm</span> to 4:30 pm. <button type="button">Details</button></p>
      <span aria-hidden="true">decoration</span>
      <p data-speak-skip="">Not this.</p>
      <div role="tablist"><span>Day</span></div>
      <svg><text>picture</text></svg>
      <details><summary>The astrology behind this</summary><p>Folded away.</p></details>
      <details open><summary>Open fold</summary><p>Shown!</p></details>
      <dl><div><dt>In love</dt><dd>You care deeply.</dd></div></dl>`;
    expect(collectText(root)).toEqual([
      "Good for.",
      "Study.",
      "A long walk.",
      "Rāhu Kāla, 3:00 pm to 4:30 pm.",
      "The astrology behind this.",
      "Open fold.",
      "Shown!",
      "In love.",
      "You care deeply.",
    ]);
    expect(collectText(null)).toEqual([]);
  });
});

describe("ReadAloud", () => {
  let synth: FakeSynth;
  beforeAll(() => {
    // jsdom has no <dialog> methods; the sheet only needs them to exist.
    for (const m of ["showModal", "close"] as const) {
      if (!(m in HTMLDialogElement.prototype)) {
        Object.defineProperty(HTMLDialogElement.prototype, m, {
          configurable: true,
          value(this: HTMLDialogElement) {
            this.open = m === "showModal";
          },
        });
      }
    }
  });
  beforeEach(async () => {
    await db.settings.clear();
    localStorage.clear();
    window.location.hash = "#/";
    synth = installFakeSpeech();
    resetSpeechForTests();
  });
  afterEach(() => {
    stop();
    removeFakeSpeech();
  });

  const button = (name = "Read the day aloud") => screen.getByRole("button", { name });

  it("is not there when the device cannot speak", () => {
    removeFakeSpeech();
    const { container } = render(<ReadAloud text="Hello." label="Read the day aloud" />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says nothing until it is pressed, then plays, pauses and goes on", () => {
    const text = vi.fn(() => ["Good. 57 of 100.", "Rāhu Kāla, 3:00 pm to 4:30 pm."]);
    render(<ReadAloud text={text} label="Read the day aloud" />);
    expect(text).not.toHaveBeenCalled();
    expect(synth.spoken).toHaveLength(0);
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("button", { name: "Reading speed and stop" })).toBeNull();

    fireEvent.click(button());
    expect(text).toHaveBeenCalledTimes(1);
    expect(synth.said()).toEqual(["Good."]);
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(button().parentElement).toHaveAttribute("data-state", "speaking");

    act(() => synth.finish());
    expect(synth.said()).toEqual(["Good.", "57 of 100."]);

    fireEvent.click(button());
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(button().parentElement).toHaveAttribute("data-state", "paused");

    fireEvent.click(button());
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(synth.said()).toEqual(["Good.", "57 of 100.", "57 of 100."]);

    act(() => synth.finish());
    act(() => synth.finish());
    expect(synth.said()[3]).toBe("Rahu Kaal, 3 p.m. to 4:30 p.m.");
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(button().parentElement).toHaveAttribute("data-state", "idle");
    expect(text).toHaveBeenCalledTimes(1);
  });

  it("opens speed and Stop from the caret", () => {
    render(<ReadAloud text="One. Two. Three." label="Read the day aloud" />);
    fireEvent.click(button());
    fireEvent.click(screen.getByRole("button", { name: "Reading speed and stop" }));
    const group = screen.getByRole("radiogroup", { name: "Speed" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Normal" })).toHaveAttribute("aria-checked", "true");
    synth.speaking = false;
    fireEvent.click(screen.getByRole("radio", { name: "Slow" }));
    expect(localStorage.getItem(RATE_KEY)).toBe("slow");
    expect(screen.getByRole("radio", { name: "Slow" })).toHaveAttribute("aria-checked", "true");
    expect(synth.spoken[synth.spoken.length - 1]).toMatchObject({ text: "One.", rate: 0.8 });

    fireEvent.click(screen.getByRole("button", { name: "Stop reading" }));
    expect(getSpeechState().status).toBe("idle");
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  it("opens the same sheet on a long press, without starting the voice", () => {
    vi.useFakeTimers();
    try {
      render(<ReadAloud text="One." label="Read the day aloud" />);
      fireEvent.pointerDown(button(), { button: 0 });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      fireEvent.pointerUp(button());
      fireEvent.click(button());
      expect(screen.getByRole("radiogroup", { name: "Speed" })).toBeInTheDocument();
      expect(synth.spoken).toHaveLength(0);
      expect(screen.getByRole("button", { name: "Stop reading" })).toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("only the button that was pressed shows as playing", () => {
    render(
      <>
        <ReadAloud text="First." label="Read the day aloud" />
        <ReadAloud text="Second." label="Read the match aloud" />
      </>,
    );
    fireEvent.click(button());
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(button("Read the match aloud")).toHaveAttribute("aria-pressed", "false");
  });

  it("stops when its screen goes away or its reading changes", () => {
    const view = render(<ReadAloud text="One. Two." label="Read the day aloud" resetKey="monday" />);
    fireEvent.click(button());
    view.rerender(<ReadAloud text="One. Two." label="Read the day aloud" resetKey="tuesday" />);
    expect(getSpeechState().status).toBe("idle");
    fireEvent.click(button());
    expect(getSpeechState().status).toBe("speaking");
    view.unmount();
    expect(getSpeechState().status).toBe("idle");
  });

  it("works with the desk sounds off, and stops when they are turned off", async () => {
    await saveSettings({ sound: true });
    render(<ReadAloud text="One. Two." label="Read the day aloud" />);
    fireEvent.click(button());
    expect(getSpeechState().status).toBe("speaking");
    await saveSettings({ sound: false });
    await waitFor(() => expect(getSpeechState().status).toBe("idle"));
    // sound is off: reading aloud is its own choice and still answers a press
    fireEvent.click(button());
    expect(getSpeechState().status).toBe("speaking");
  });
});
