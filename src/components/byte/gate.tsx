import { useState, type FormEvent } from "react";
import { BOARD_PICKS, BOARDS, HEADER_LOOKS, boardById, type BoardId, type RingColor } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";
import { oldEnough, signIn, signUp } from "@/lib/byte/atproto";
import { Avatar } from "@/components/byte/mark";
import { cn } from "@/lib/cn";

const STARTER: { label: string; boards: BoardId[] }[] = [
  { label: "Gaming", boards: ["gaming"] },
  { label: "Arcade", boards: ["cuts"] },
  { label: "Comedy & Skits", boards: ["comedy", "skits"] },
  { label: "Music & Soundbytes", boards: ["music", "soundbytes"] },
  { label: "Movies & TV", boards: ["movies", "tv"] },
  { label: "Night", boards: ["night"] },
  { label: "Tech & AI", boards: ["gear", "ai"] },
  { label: "Art & Loops", boards: ["art", "loops"] },
];

export function Gate({
  onGuest,
  onEnter,
  onLocal,
}: {
  onGuest: () => void;
  onEnter: () => void;
  onLocal: (handle: string) => void;
}) {
  const { createAccount } = useByte();
  const [tab, setTab] = useState<"up" | "in">("up");
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [year, setYear] = useState("");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [localOk, setLocalOk] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setHint("");
    setLocalOk(false);
    try {
      if (tab === "in") await signIn(handle, password);
      else {
        const birth = birthIso(month, day, year);
        if (!birth) throw new Error("Enter a real birth date.");
        if (!oldEnough(birth)) throw new Error("You need to be 13 or older.");
        await signUp({ handle, email, password, birthDate: birth, pds: "https://bsky.social" });
      }
      onEnter();
    } catch (error) {
      setHint(error instanceof Error ? error.message : "Couldn't reach the network.");
      if (tab === "up") setLocalOk(true);
    } finally {
      setBusy(false);
    }
  }

  function localAccount() {
    const local = handle.trim().toLowerCase().replace(/^@/, "").split(".")[0]?.replace(/[^a-z0-9._]/g, "").slice(0, 18) || "byte";
    const error = createAccount({
      handle: local,
      name: local,
      pass: password.trim().length >= 4 ? password.trim() : "byte-local",
      avatar: "",
      ring: "violet",
    });
    if (error) {
      setHint(error);
      return;
    }
    onLocal(local);
  }

  return (
    <div className="byte-enter relative min-h-dvh bg-bg text-fg">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
        <div className="mb-6 flex justify-center">
          <span className="byte-header-pill text-lg">byte</span>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-5">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setTab("up")} className={cn("tap h-10 rounded-full text-sm font-bold", tab === "up" ? "bg-violet text-white" : "border border-line text-faint")}>
              Sign Up
            </button>
            <button type="button" onClick={() => setTab("in")} className={cn("tap h-10 rounded-full text-sm font-bold", tab === "in" ? "bg-violet text-white" : "border border-line text-faint")}>
              Log In with Bluesky
            </button>
          </div>
          <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
            <input value={handle} onChange={(event) => setHandle(event.target.value)} placeholder="name.bsky.social" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Handle" className="field-input px-4" />
            {tab === "up" && (
              <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Email" aria-label="Email" className="field-input px-4" />
            )}
            <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder={tab === "in" ? "App password" : "Password"} aria-label="Password" className="field-input px-4" />
            {tab === "up" && <BirthDate month={month} day={day} year={year} onMonth={setMonth} onDay={setDay} onYear={setYear} />}
            {hint && <p className="text-sm text-muted">{hint}</p>}
            <button type="submit" disabled={busy} className="tap h-12 rounded-full bg-violet text-base font-bold text-white disabled:opacity-40">
              {busy ? "Connecting" : tab === "in" ? "Log In with Bluesky" : "Create Account"}
            </button>
            {tab === "up" && localOk && (
              <button type="button" onClick={localAccount} className="tap h-12 rounded-full border border-line text-base font-bold text-white">
                Create Local Byte Account
              </button>
            )}
          </form>
          <button type="button" onClick={onGuest} className="tap mt-3 h-12 w-full rounded-full text-base font-semibold text-white">
            Continue as Guest
          </button>
        </div>
      </div>
    </div>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function digits(value: string, max: number) {
  return value.replace(/\D/g, "").slice(0, max);
}

function birthIso(month: string, day: string, year: string) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || year.length !== 4 || y < 1900 || y > new Date().getFullYear()) return "";
  if (!Number.isInteger(m) || m < 1 || m > 12) return "";
  if (!Number.isInteger(d) || d < 1 || d > 31) return "";
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return "";
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function BirthDate({
  month,
  day,
  year,
  onMonth,
  onDay,
  onYear,
}: {
  month: string;
  day: string;
  year: string;
  onMonth: (value: string) => void;
  onDay: (value: string) => void;
  onYear: (value: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs font-semibold text-faint">Birth date</legend>
      <div className="grid min-w-0 grid-cols-[minmax(0,1.35fr)_minmax(0,0.72fr)_minmax(0,1fr)] gap-2">
        <MonthSelect value={month} onChange={onMonth} />
        <input
          value={day}
          onChange={(event) => onDay(digits(event.target.value, 2))}
          inputMode="numeric"
          autoComplete="bday-day"
          placeholder="DD"
          aria-label="Birth day"
          maxLength={2}
          className="field-input px-2 text-center"
        />
        <input
          value={year}
          onChange={(event) => onYear(digits(event.target.value, 4))}
          inputMode="numeric"
          autoComplete="bday-year"
          placeholder="YYYY"
          aria-label="Birth year"
          maxLength={4}
          className="field-input px-2 text-center"
        />
      </div>
    </fieldset>
  );
}

function MonthSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const label = value ? MONTHS[Number(value) - 1] : "Mon";
  return (
    <div className="relative min-w-0">
      <button
        type="button"
        aria-label="Birth month"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="field-input flex items-center justify-between gap-1 px-3 text-left"
      >
        <span className={cn("truncate", value ? "text-white" : "text-faint")}>{label}</span>
        <span className="shrink-0 text-[10px] text-faint" aria-hidden="true">▼</span>
      </button>
      {open && (
        <ul className="absolute top-[calc(100%+4px)] left-0 z-30 max-h-52 w-full min-w-28 overflow-y-auto rounded-2xl border border-line bg-[#1A1226] py-1">
          {MONTHS.map((name, index) => {
            const id = String(index + 1);
            const on = value === id;
            return (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(id);
                    setOpen(false);
                  }}
                  className={cn(
                    "tap h-9 w-full px-3 text-left text-sm font-semibold",
                    on ? "bg-violet text-white" : "text-faint hover:bg-violet hover:text-white",
                  )}
                >
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function Wizard({ onDone, boardsOnly = false }: { onDone: () => void; boardsOnly?: boolean }) {
  const { createAccount, saveInterests, finishWizard, avatar, ring } = useByte();
  const [step, setStep] = useState(boardsOnly ? 1 : 0);
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [photo, setPhoto] = useState(avatar);
  const [pickedRing, setPickedRing] = useState<RingColor>(ring);
  const [starter, setStarter] = useState<string[]>([]);
  const [hint, setHint] = useState("");

  function toggleStarter(label: string) {
    setStarter((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]));
  }

  return (
    <div className="byte-enter min-h-dvh bg-bg text-fg">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-8 pb-8">
        <p className="text-xs font-semibold tracking-wide text-violet uppercase">Step {step + 1} of 3</p>
        {step === 0 && (
          <>
            <h1 className="mt-3 text-4xl leading-tight font-extrabold tracking-tight">Identity</h1>
            <p className="mt-2 text-sm text-muted">A handle, a name, and a face. The passcode stays on this phone.</p>
            <div className="mt-6 flex items-center gap-4">
              <Avatar name={name || handle || "you"} src={photo} ring={pickedRing} className="size-16 text-xl" />
              <label className="tap inline-flex h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm font-semibold">
                Upload photo
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    void cropSquare(file).then(setPhoto).catch(() => setHint("That photo couldn't be cropped."));
                  }}
                />
              </label>
            </div>
            <div className="mt-4 grid grid-cols-8 gap-2">
              {HEADER_LOOKS.map((look) => (
                <button
                  key={look.id}
                  type="button"
                  aria-label={look.id === "plain" ? "Default ring" : look.id}
                  aria-pressed={pickedRing === look.id}
                  onClick={() => setPickedRing(look.id)}
                  className={cn("h-8 rounded-full border-2", pickedRing === look.id ? "border-white" : "border-transparent")}
                  style={{ background: look.bg }}
                />
              ))}
            </div>
            <input value={handle} onChange={(event) => setHandle(event.target.value.slice(0, 18))} placeholder="@handle" aria-label="Handle" autoCapitalize="none" className="field-input mt-4 px-4" />
            <input value={name} onChange={(event) => setName(event.target.value.slice(0, 32))} placeholder="Display name" aria-label="Display name" className="field-input mt-3 px-4" />
            <input value={pass} onChange={(event) => setPass(event.target.value)} type="password" placeholder="Passcode" aria-label="Passcode" className="field-input mt-3 px-4" />
            {hint && <p className="mt-2 text-sm text-muted">{hint}</p>}
            <button
              type="button"
              className="tap mt-5 h-12 rounded-full bg-violet text-base font-bold text-white"
              onClick={() => {
                const error = createAccount({ handle, name, pass, avatar: photo, ring: pickedRing });
                setHint(error);
                if (!error) setStep(1);
              }}
            >
              Next
            </button>
          </>
        )}
        {step === 1 && (
          <>
            <h1 className="mt-3 text-4xl leading-tight font-extrabold tracking-tight">Pick Your Byte Boards</h1>
            <p className="mt-2 text-sm text-muted">Choose at least 3 boards to tune what shows up on your Home feed.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {STARTER.map((item) => {
                const on = starter.includes(item.label);
                return (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleStarter(item.label)}
                    className={cn(
                      "tap h-16 rounded-2xl border px-3 text-left text-sm font-bold transition-colors duration-150",
                      on ? "border-violet bg-violet text-white" : "border-line bg-surface text-faint hover:border-violet hover:bg-violet hover:text-white",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            {hint && <p className="mt-2 text-sm text-muted">{hint}</p>}
            <button
              type="button"
              className="tap mt-5 h-12 rounded-full bg-violet text-base font-bold text-white disabled:opacity-40"
              disabled={starter.length < 3}
              onClick={() => {
                if (starter.length < 3) {
                  setHint("Pick at least 3 boards.");
                  return;
                }
                const ids = STARTER.filter((item) => starter.includes(item.label)).flatMap((item) => item.boards);
                saveInterests(ids);
                setHint("");
                if (boardsOnly) {
                  finishWizard();
                  onDone();
                  return;
                }
                setStep(2);
              }}
            >
              {starter.length < 3 ? "Select 3 to Continue" : "Launch My Home Feed"}
            </button>
          </>
        )}
        {step === 2 && (
          <>
            <h1 className="mt-3 text-4xl leading-tight font-extrabold tracking-tight">How Byte works</h1>
            <div className="mt-6 rounded-3xl border border-line bg-surface p-5">
              <ul className="flex flex-col gap-4 text-base leading-snug">
                <li>Hold to record multi-cut Bytes</li>
                <li>Double-tap to Like</li>
                <li>Chain video replies into Strands</li>
              </ul>
            </div>
            <button
              type="button"
              className="tap mt-auto h-12 rounded-full bg-violet text-base font-bold text-white"
              onClick={() => {
                finishWizard();
                onDone();
              }}
            >
              Start Watching
            </button>
          </>
        )}
        <p className="sr-only">{BOARDS.length} boards</p>
      </div>
    </div>
  );
}

function cropSquare(file: File) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("crop"));
        return;
      }
      const side = Math.min(image.width, image.height);
      const sx = (image.width - side) / 2;
      const sy = (image.height - side) / 2;
      ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("crop"));
    };
    image.src = url;
  });
}
