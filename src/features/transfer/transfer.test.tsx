import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { resolveBirthMoment } from "../../engine/time";
import type { Place, Profile } from "../../engine/types";
import { byteCapacity, encodeText } from "../../platform/qr/encode";
import { readMatrix } from "../../platform/qr/readMatrix";
import {
  type Carried,
  carry,
  decodeText,
  encodePeople,
  encodePerson,
  findSaved,
  looksLikeCode,
  PREFIX,
  resolveCarried,
  samePerson,
  TransferError,
  toProfile,
} from "./payload";
import TransferScreen from "./TransferScreen";

vi.mock("../../data/places", async (original) => ({
  ...(await original<typeof import("../../data/places")>()),
  loadGazetteer: () => Promise.resolve({}),
  searchPlaces: () => [],
}));

const place = (name: string, country: string, lat: number, lon: number, extra: Partial<Place> = {}): Place => ({
  name,
  country,
  lat,
  lon,
  source: "bundle",
  ...extra,
});
function person(
  id: string,
  name: string,
  when: [number, number, number, number, number],
  where: Place,
  extra: Partial<Profile> = {},
  offsetOverrideMin?: number,
): Profile {
  const [localY, localMo, localD, localH, localMi] = when;
  return {
    id,
    name,
    birth: resolveBirthMoment({
      localY,
      localMo,
      localD,
      localH,
      localMi,
      place: where,
      ...(offsetOverrideMin != null ? { offsetOverrideMin } : {}),
    }),
    handedness: "right",
    createdAt: 1,
    updatedAt: 1,
    ...extra,
  };
}

const RAHUL = person(
  "p-rahul",
  "Rahul",
  [1994, 3, 14, 7, 25],
  place("Bengaluru, Karnataka, IN", "IN", 12.9716, 77.5946, { admin1: "Karnataka" }),
  {
    tradition: "north",
  },
);
const PRIYA = person("p-priya", "Priya", [1996, 8, 22, 18, 40], place("Hyderabad, Telangana, IN", "IN", 17.385, 78.4867), {
  tradition: "telugu",
  handedness: "left",
  gender: "b",
});
const JOSE = person(
  "p-jose",
  "José María Ñáñez",
  [1988, 12, 31, 12, 0],
  place("São Paulo, BR", "BR", -23.5505, -46.63331, { source: "open-meteo" }),
  {
    timeUnknown: true,
  },
);
const DEVI = person("p-devi", "देवी शर्मा", [2001, 1, 5, 0, 5], place("वाराणसी", "IN", 25.31764, 82.97391, { source: "manual" }), {
  tradition: "north",
});
const KAMAKSHI = person(
  "p-kam",
  "Kāmākṣī",
  [1975, 6, 30, 23, 59],
  place("Kāñcīpuram, Tamil Nadu, IN", "IN", 12.83, 79.7, { source: "nominatim" }),
  {
    tradition: "tamil",
  },
);
const NEWYORK = person("p-ny", 'Ann O\'Neil "Annie"', [1969, 7, 20, 16, 17], place("New York, US", "US", 40.71427, -74.00597));
const KATHMANDU = person("p-ktm", "Sita", [1990, 2, 3, 4, 5], place("Kathmandu, NP", "NP", 27.70169, 85.3206));
const BOMBAY = person("p-bom", "Dadaji", [1925, 4, 9, 5, 30], place("Mumbai, Maharashtra, IN", "IN", 19.07283, 72.88261), {}, 291);
const EVERYONE = [RAHUL, PRIYA, JOSE, DEVI, KAMAKSHI, NEWYORK, KATHMANDU, BOMBAY];

describe("the payload", () => {
  it("round trip: people → text → people, for every kind of person", () => {
    for (const p of EVERYONE) {
      const sent = carry(p);
      const text = encodePerson(sent);
      expect(text.startsWith(PREFIX)).toBe(true);
      expect(text, p.name).toMatch(/^[\x20-\x7e]+$/); // plain ASCII, whatever the name
      expect(decodeText(text)).toEqual([sent]);
    }
    expect(decodeText(encodePeople(EVERYONE.map(carry)))).toEqual(EVERYONE.map(carry));
  });

  it("the received person has the same birth moment, zone and settings as the one sent", () => {
    for (const p of EVERYONE) {
      const [got] = decodeText(encodePerson(carry(p)));
      const back = toProfile(got as Carried, "new-id", 99);
      expect(back.id).toBe("new-id");
      expect(back.name).toBe(p.name);
      expect(back.birth.utcMs, p.name).toBe(p.birth.utcMs);
      expect(back.birth.zone).toBe(p.birth.zone);
      expect(back.birth.offsetMin).toBe(p.birth.offsetMin);
      expect(back.birth.offsetSource).toBe(p.birth.offsetSource);
      expect(back.birth.offsetOverrideMin).toBe(p.birth.offsetOverrideMin);
      expect([back.birth.localY, back.birth.localMo, back.birth.localD, back.birth.localH, back.birth.localMi]).toEqual([
        p.birth.localY,
        p.birth.localMo,
        p.birth.localD,
        p.birth.localH,
        p.birth.localMi,
      ]);
      expect(back.birth.place.name).toBe(p.birth.place.name);
      expect(back.birth.place.lat).toBeCloseTo(p.birth.place.lat, 5);
      expect(back.birth.place.lon).toBeCloseTo(p.birth.place.lon, 5);
      expect(back.birth.place.country).toBe(p.birth.place.country);
      expect(back.birth.place.source).toBe(p.birth.place.source);
      expect(back.birth.place.admin1).toBe(p.birth.place.admin1);
      expect(back.handedness).toBe(p.handedness);
      expect(back.tradition).toBe(p.tradition);
      expect(back.timeUnknown).toBe(p.timeUnknown);
      expect(back.gender).toBe(p.gender);
      expect(samePerson(back, p)).toBe(true);
    }
  });

  it("zones outside India, an unknown time, and a clock offset chosen by hand", () => {
    expect(carry(NEWYORK).zone).toBe("America/New_York");
    expect(resolveCarried(carry(NEWYORK)).offsetMin).toBe(-240);
    expect(resolveCarried(carry(KATHMANDU)).offsetMin).toBe(345);
    expect(carry(JOSE)).toMatchObject({ timeUnknown: true, h: 12, mi: 0, zone: "America/Sao_Paulo" });
    expect(encodePerson(carry(JOSE))).toContain(",-1,");
    expect(carry(BOMBAY).offsetOverrideMin).toBe(291);
    expect(resolveCarried(carry(BOMBAY))).toMatchObject({ offsetMin: 291, offsetSource: "override" });
    // a zone this device has never heard of: the place decides instead
    expect(resolveCarried({ ...carry(RAHUL), zone: "Asia/Nowhere_Yet" }).zone).toBe("Asia/Kolkata");
  });

  it("is small: one person fits a code a phone reads easily, and each code is one QR symbol that reads back", () => {
    for (const p of EVERYONE) {
      const text = encodePerson(carry(p));
      expect(text.length, p.name).toBeLessThanOrEqual(byteCapacity(10));
      const code = encodeText(text);
      const back = readMatrix(code.modules, code.size);
      expect(back.clean).toBe(true);
      expect(new TextDecoder().decode(back.bytes)).toBe(text);
    }
    expect(encodeText(encodePerson(carry(RAHUL))).version).toBeLessThanOrEqual(7);
    // a name in another script is packed (base64url of UTF-8) when that is shorter than \u escapes
    expect(encodePerson(carry(DEVI))).toMatch(/^VYOM1:B[A-Za-z0-9_-]+$/);
    expect(encodePerson(carry(RAHUL))).toMatch(/^VYOM1:J\[/);
  });

  it("reads a code out of a message, with curled quotes or words around it", () => {
    const code = encodePerson(carry(RAHUL));
    expect(decodeText(`Here is Rahul:\n${code}\nSee you soon`)).toEqual([carry(RAHUL)]);
    expect(decodeText(code.replace(/"([^"]*)"/g, "“$1”"))).toEqual([carry(RAHUL)]);
    expect(decodeText(`  ${encodePerson(carry(DEVI))} thanks`)).toEqual([carry(DEVI)]);
    expect(looksLikeCode(code)).toBe(true);
    expect(looksLikeCode("https://example.com")).toBe(false);
  });

  it("refuses what is not a code, a newer format, and damaged or impossible details", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return e instanceof TransferError ? e.code : `other: ${String(e)}`;
      }
      return "no error";
    };
    expect(code(() => decodeText("hello"))).toBe("NOT_A_CODE");
    expect(code(() => decodeText(""))).toBe("NOT_A_CODE");
    expect(code(() => decodeText("VYOM2:Jwhatever"))).toBe("NEWER");
    const good = encodePerson(carry(RAHUL));
    expect(code(() => decodeText(good.slice(0, 40)))).toBe("DAMAGED");
    expect(code(() => decodeText("VYOM1:X123"))).toBe("DAMAGED");
    expect(code(() => decodeText("VYOM1:B!!!"))).toBe("DAMAGED");
    expect(code(() => decodeText(good.replace("19940314", "19940231")))).toBe("DAMAGED"); // 31 February
    expect(code(() => decodeText(good.replace(",725,", ",2575,")))).toBe("DAMAGED"); // 25:75
    expect(code(() => decodeText(good.replace("12.9716", "112.9716")))).toBe("DAMAGED"); // latitude 112
    expect(code(() => decodeText(good.replace('"rnb"', '"xnb"')))).toBe("DAMAGED");
    expect(code(() => decodeText('VYOM1:J{"name":"x"}'))).toBe("DAMAGED");
    expect(code(() => decodeText(`VYOM1:J["${"x".repeat(200)}",19940314,725,"P",1,2,"Asia/Kolkata","rnb","IN"]`))).toBe("DAMAGED");
  });
});

describe("a person already saved", () => {
  it("is the same name (case, spacing and composed letters aside) and the same birth moment", () => {
    const incoming = toProfile(carry(RAHUL), "x", 5);
    expect(findSaved(incoming, [PRIYA, RAHUL])).toBe(RAHUL);
    expect(findSaved({ ...incoming, name: "  rahul " }, [RAHUL])).toBe(RAHUL);
    expect(findSaved({ ...incoming, name: "Rahul T" }, [RAHUL])).toBeUndefined();
    expect(findSaved({ ...incoming, birth: { ...incoming.birth, utcMs: incoming.birth.utcMs + 60_000 } }, [RAHUL])).toBeUndefined();
    expect(findSaved({ ...incoming, timeUnknown: true }, [RAHUL])).toBeUndefined();
    const composed = { ...KAMAKSHI, name: KAMAKSHI.name.normalize("NFD") };
    expect(samePerson(composed, KAMAKSHI)).toBe(true);
    expect(findSaved(incoming, [])).toBeUndefined();
  });
});

// ─── the screen ──────────────────────────────────────────────────────────────

function renderAt(path = "/transfer") {
  const router = createMemoryRouter(
    [
      { path: "/transfer", element: <TransferScreen /> },
      { path: "/patri/:id", element: <p>the chart</p> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

/** Read the QR picture on the screen back into its text: every dark module of the SVG path, minus the quiet zone. */
function textOfQr(svg: Element): string {
  const side = Number(svg.getAttribute("viewBox")?.split(" ")[2]);
  const size = side - 8;
  const modules = new Uint8Array(size * size);
  const d = svg.querySelector("path")?.getAttribute("d") ?? "";
  for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(m[3]); i++) modules[(Number(m[2]) - 4) * size + Number(m[1]) - 4 + i] = 1;
  }
  const back = readMatrix(modules, size);
  expect(back.clean).toBe(true);
  return new TextDecoder().decode(back.bytes);
}

beforeAll(() => {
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
  await db.delete();
  await db.open();
});

describe("Move to another phone: sending", () => {
  it("shows the active person's code, drawn dark on light with a quiet zone, and it reads back as that person", async () => {
    await upsertProfile(RAHUL);
    await upsertProfile(PRIYA);
    await saveSettings({ activeProfileId: RAHUL.id });
    renderAt();
    expect(await screen.findByRole("heading", { level: 1, name: "Move to another phone" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Send from this phone/ })).toBeChecked();
    const card = await screen.findByRole("region", { name: "The code to scan" });
    const qr = within(card).getByRole("img", { name: "QR code with the birth details of Rahul" });
    expect(qr.querySelector("rect")).toHaveAttribute("fill", "white");
    expect(qr.querySelector("path")).toHaveAttribute("fill", "black");
    expect(decodeText(textOfQr(qr))).toEqual([carry(RAHUL)]);
    // the band's little code is the same real code
    const small = document.querySelector(".tr-phone__qr");
    expect(small && textOfQr(small)).toBe(encodePerson(carry(RAHUL)));
    expect(screen.getByText(/Nothing goes through any server\. The code is the data itself/)).toBeInTheDocument();
    expect(screen.getByText(/anyone who photographs it has these birth details/)).toBeInTheDocument();
    expect(screen.getByText(/Turn this screen's brightness up/)).toBeInTheDocument();
  });

  it("several people: one code each, stepped through, and one line of text each", async () => {
    await upsertProfile(RAHUL);
    await upsertProfile(PRIYA);
    await saveSettings({ activeProfileId: RAHUL.id });
    renderAt();
    const who = await screen.findByRole("group", { name: "Who is going?" });
    expect(within(who).getByRole("checkbox", { name: "Rahul" })).toBeChecked();
    fireEvent.click(within(who).getByRole("checkbox", { name: "Priya" }));
    const card = screen.getByRole("region", { name: "The code to scan" });
    const first = within(card).getByRole("button", { name: /Show the next code\. This is (Rahul|Priya), 1 of 2/ });
    const one = textOfQr(first.querySelector("svg") as Element);
    fireEvent.click(within(card).getByRole("button", { name: "Next person" }));
    const second = within(card).getByRole("button", { name: /2 of 2/ });
    const two = textOfQr(second.querySelector("svg") as Element);
    expect(new Set([one, two])).toEqual(new Set([encodePerson(carry(RAHUL)), encodePerson(carry(PRIYA))]));
    // both codes are drawn at one size
    expect(first.querySelector("svg")?.getAttribute("viewBox")).toBe(second.querySelector("svg")?.getAttribute("viewBox"));
    const raw = document.querySelector(".tr-raw")?.textContent ?? "";
    expect(decodeText(raw)).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Copy the 2 codes as text" })).toBeInTheDocument();
    // unticking everyone leaves a plain line, not a broken picture
    fireEvent.click(within(who).getByRole("checkbox", { name: "Rahul" }));
    fireEvent.click(within(who).getByRole("checkbox", { name: "Priya" }));
    expect(screen.getByText("Choose at least one person to see a code.")).toBeInTheDocument();
  });

  it("copies the code as text", async () => {
    await upsertProfile(RAHUL);
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderAt();
    fireEvent.click(await screen.findByRole("button", { name: "Copy the code as text" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(encodePerson(carry(RAHUL))));
    expect(await screen.findByText("Copied the code.")).toBeInTheDocument();
  });

  it("everything by file: says what the file carries and opens the passphrase form", async () => {
    await upsertProfile(RAHUL);
    renderAt();
    const all = await screen.findByRole("region", { name: "Everything, by file" });
    expect(all).toHaveTextContent("One encrypted file carries the people, palm photos, the journal, life events and your settings.");
    fireEvent.click(within(all).getByRole("button", { name: "Make the encrypted file" }));
    const sheet = screen.getByRole("dialog", { name: "Make the encrypted file" });
    const [a, b] = sheet.querySelectorAll("input[type=password]");
    const go = within(sheet).getByRole("button", { name: "Encrypt and save" });
    expect(go).toBeDisabled();
    fireEvent.change(a as Element, { target: { value: "secret-1" } });
    fireEvent.change(b as Element, { target: { value: "secret-2" } });
    expect(within(sheet).getByRole("alert")).toHaveTextContent("The two passphrases differ.");
    fireEvent.change(b as Element, { target: { value: "secret-1" } });
    expect(go).toBeEnabled();
  });

  it("with nobody saved it opens on receiving, and sending offers to add a person", async () => {
    renderAt();
    await waitFor(() => expect(screen.getByRole("radio", { name: /Receive on this phone/ })).toBeChecked());
    fireEvent.click(screen.getByRole("radio", { name: /Send from this phone/ }));
    expect(await screen.findByText("Nobody is saved on this phone yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add birth details" })).toHaveAttribute("href", "/leaf/new");
  });
});

describe("Move to another phone: receiving by pasted text", () => {
  const paste = (text: string) => {
    fireEvent.change(screen.getByRole("textbox", { name: /aste the code/ }), { target: { value: text } });
    fireEvent.click(screen.getByRole("button", { name: "Read the pasted code" }));
  };

  it("where the browser cannot scan, it says so and offers pasting only", async () => {
    renderAt("/transfer?do=receive");
    expect(await screen.findByText("This browser cannot scan codes. Ask for the code as text and paste it here.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Scan with the camera" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Choose a photo of the code" })).toBeNull();
    expect(screen.getByRole("button", { name: "Read the pasted code" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Restore from a file" })).toBeInTheDocument();
  });

  it("reads the person back in the add-person wording, saves with a fresh id and opens the chart", async () => {
    const { router } = renderAt("/transfer?do=receive");
    await screen.findByRole("textbox", { name: /aste the code/ });
    paste(encodePerson(carry(RAHUL)));
    const review = await screen.findByRole("region", { name: "What will be added" });
    expect(within(review).getByRole("heading", { level: 3, name: "Rahul" })).toBeInTheDocument();
    expect(within(review).getByTestId("transfer-readback")).toHaveTextContent(
      "Born Monday 14 March 1994, 7:25 in the morning (07:25)in Bengaluru, Karnataka, IN",
    );
    fireEvent.click(within(review).getByRole("button", { name: "Add Rahul" }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/patri\/.+/));
    const saved = await db.profiles.toArray();
    expect(saved).toHaveLength(1);
    const p = saved[0] as Profile;
    expect(p.id).not.toBe(RAHUL.id);
    expect(router.state.location.pathname).toBe(`/patri/${p.id}`);
    expect(p.name).toBe("Rahul");
    expect(p.birth.utcMs).toBe(REFERENCE_PROFILE.birth.utcMs);
    expect(p.birth.zone).toBe("Asia/Kolkata");
    expect(p.birth.offsetMin).toBe(330);
    expect(p.tradition).toBe("north");
    expect((await db.settings.get("app"))?.value.activeProfileId).toBe(p.id);
  });

  it("an unknown birth time is read back as such", async () => {
    renderAt("/transfer?do=receive");
    await screen.findByRole("textbox", { name: /aste the code/ });
    paste(encodePerson(carry(JOSE)));
    expect(await screen.findByTestId("transfer-readback")).toHaveTextContent(
      "Born Saturday 31 December 1988, time of birth not known, noon is usedin São Paulo, BR",
    );
    fireEvent.click(screen.getByRole("button", { name: "Add José" }));
    await waitFor(async () => expect(await db.profiles.count()).toBe(1));
    expect((await db.profiles.toArray())[0]).toMatchObject({ name: "José María Ñáñez", timeUnknown: true });
  });

  it("someone already saved is skipped unless asked for; several codes are added together", async () => {
    await upsertProfile(RAHUL);
    const { router } = renderAt("/transfer?do=receive");
    await screen.findByRole("textbox", { name: /aste the code/ });
    paste(encodePerson(carry(RAHUL)));
    const review = await screen.findByRole("region", { name: "What will be added" });
    expect(within(review).getByText("Already on this phone")).toBeInTheDocument();
    const choice = within(review).getByRole("radiogroup", { name: "Rahul is already saved" });
    expect(within(choice).getByRole("radio", { name: "Skip" })).toBeChecked();
    expect(within(review).getByRole("button", { name: "Nothing new to add" })).toBeDisabled();
    expect(within(review).getByRole("link", { name: "Open Rahul's chart" })).toHaveAttribute("href", `/patri/${RAHUL.id}`);

    // the same code again is not listed twice
    paste(encodePerson(carry(RAHUL)));
    expect(await screen.findByRole("alert")).toHaveTextContent("That code is already in the list below.");
    expect(within(review).getAllByRole("listitem")).toHaveLength(1);

    // a second and third person arrive in one pasted message
    paste(`${encodePerson(carry(PRIYA))}\n${encodePerson(carry(DEVI))}`);
    await waitFor(() => expect(within(review).getAllByRole("listitem")).toHaveLength(3));
    expect(within(review).getByRole("button", { name: "Add 2 people" })).toBeEnabled();
    fireEvent.click(within(choice).getByRole("radio", { name: "Add anyway" }));
    fireEvent.click(within(review).getByRole("button", { name: "Add 3 people" }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/patri\/.+/));
    const saved = await db.profiles.toArray();
    expect(saved.map((p) => p.name).sort()).toEqual(["Priya", "Rahul", "Rahul", "देवी शर्मा"].sort());
    expect(new Set(saved.map((p) => p.id)).size).toBe(4);
  });

  it("text that is not a code, a newer code and a cut-off code each get a plain sentence", async () => {
    renderAt("/transfer?do=receive");
    await screen.findByRole("textbox", { name: /aste the code/ });
    paste("hello there");
    expect(await screen.findByRole("alert")).toHaveTextContent("This is not a Vyomaphala code. It starts with VYOM1:");
    paste("VYOM9:Jabc");
    expect(screen.getByRole("alert")).toHaveTextContent("This code was made by a newer Vyomaphala.");
    paste(encodePerson(carry(RAHUL)).slice(0, 30));
    expect(screen.getByRole("alert")).toHaveTextContent("Part of the code is missing or changed.");
    expect(screen.queryByRole("region", { name: "What will be added" })).toBeNull();
    expect(await db.profiles.count()).toBe(0);
  });

  it("the restore form warns that it replaces everything and needs a file and a passphrase", async () => {
    renderAt("/transfer?do=receive");
    fireEvent.click(await screen.findByRole("button", { name: "Restore from a file" }));
    const sheet = screen.getByRole("dialog", { name: "Restore from a file" });
    expect(sheet).toHaveTextContent("Restoring replaces everything in Vyomaphala on this phone with what is in the file.");
    expect(within(sheet).getByRole("button", { name: "Restore" })).toBeDisabled();
  });
});

describe("Move to another phone: receiving by camera and photo, with a detector", () => {
  it("offers both when the browser has a BarcodeDetector, and a photo of the code is read", async () => {
    const code = encodePerson(carry(PRIYA));
    class FakeDetector {
      static getSupportedFormats = () => Promise.resolve(["qr_code"]);
      detect = () => Promise.resolve([{ rawValue: code }]);
    }
    vi.stubGlobal("BarcodeDetector", FakeDetector);
    vi.stubGlobal("createImageBitmap", () => Promise.resolve({ close: () => undefined }));
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: () => Promise.reject(new DOMException("no", "NotAllowedError")) },
    });
    try {
      renderAt("/transfer?do=receive");
      expect(await screen.findByRole("button", { name: "Scan with the camera" })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText("A photo of the code"), {
        target: { files: [new File(["x"], "code.png", { type: "image/png" })] },
      });
      const review = await screen.findByRole("region", { name: "What will be added" });
      expect(within(review).getByRole("heading", { level: 3, name: "Priya" })).toBeInTheDocument();
      // a refused camera is explained in the palm screen's words, with pasting as the way on
      fireEvent.click(screen.getByRole("button", { name: "Scan the next code" }));
      expect(await screen.findByRole("heading", { name: "The camera is switched off for this app" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.getByRole("button", { name: "Scan the next code" })).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
      Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
    }
  });
});
