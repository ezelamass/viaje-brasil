// Minijuegos para jugar en persona: el celular solo reparte, toma el tiempo o hace de presentador.
// Al final de cada partida se anotan los ganadores y suman a la tabla individual de todo el viaje.
import { useEffect, useRef, useState } from "react";
import { Bomb, Check, ChevronDown, ChevronRight, Crown, Drama, Eye, EyeOff, Gift, HelpCircle, Plus, RotateCcw, Smartphone, Star, Timer, Trophy, WifiOff, X } from "lucide-react";
import { Header, MemberChip, Num, Sheet, uid } from "../components/ui";
import { haptic } from "../lib/motion";
import { celebrate } from "../lib/confetti";
import { errorText, useAddWins, useDeleteWins, useTrip, useWins } from "../data/hooks";
import { JUEGOS, SIN_REGLAS } from "../data/juegos";
import { ADIVINA_WORDS, BOMBA_PROMPTS, IMPOSTOR_CATS, TRIVIA } from "../data/minijuegos";
import { MEMBER_IDS, nameOf } from "../data/roster";
import { dealImpostor, leaders, maxImpostors, mmss, pick, randInt, shuffle, standings, type ImpostorRound } from "../lib/games";
import { useApp } from "../state";

type Game = "impostor" | "adivina" | "bomba" | "trivia";
type Reg = { game: string; winners: string[]; points: number } | null;

const MINI: { id: Game; name: string; icon: typeof Drama; hint: string }[] = [
  { id: "impostor", name: "Impostor", icon: Drama, hint: "Todos tienen la palabra menos uno" },
  { id: "adivina", name: "Adiviná", icon: Smartphone, hint: "El celu en la frente, 60 segundos" },
  { id: "bomba", name: "Bomba", icon: Bomb, hint: "Pasala antes de que explote" },
  { id: "trivia", name: "Trivia Brasil", icon: HelpCircle, hint: "El celu pregunta, gana el más rápido" },
];

export const GAME_NAMES = [...MINI.map((m) => m.name), "Beer pong", "Mímica", "Cata de tragos", "Carrera con vaso", "Esculturas de arena", "Vóley / fútbol-tenis", "Misión secreta", "Rally fotográfico", "Strike"];

export default function Juegos({ back, onVote }: { back: () => void; onVote: () => void }) {
  const [game, setGame] = useState<Game | null>(null);
  const [reg, setReg] = useState<Reg>(null);
  const open = (r: NonNullable<Reg>) => setReg(r);

  if (game) {
    const name = MINI.find((m) => m.id === game)!.name;
    const props = { back: () => setGame(null), register: (winners: string[], points: number) => open({ game: name, winners, points }) };
    return (
      <>
        {game === "impostor" && <Impostor {...props} />}
        {game === "adivina" && <Adivina {...props} />}
        {game === "bomba" && <Bomba {...props} />}
        {game === "trivia" && <Trivia {...props} />}
        {reg && <RegisterSheet init={reg} onClose={() => setReg(null)} />}
      </>
    );
  }

  return (
    <>
      <Header kicker="En persona, el celu ayuda" title="Juegos" back={back} />
      <main className="body stg">
        <Tabla />
        <button className="btn btn-dark" style={{ height: 48, fontSize: 15 }} onClick={() => open({ game: "", winners: [], points: 3 })}>
          <Plus aria-hidden="true" />
          Anotar ganador
        </button>
        <h2 className="hd sec">Jugar con el celu</h2>
        <div className="grid2">
          {MINI.map((m) => (
            <button key={m.id} className="card mini" onClick={() => setGame(m.id)}>
              <span className="kic" aria-hidden="true">
                <m.icon size={20} />
              </span>
              <span className="hd" style={{ fontSize: 17 }}>{m.name}</span>
              <span className="mut" style={{ fontSize: 12.5, lineHeight: 1.35 }}>{m.hint}</span>
            </button>
          ))}
        </div>
        <h2 className="hd sec">Reglas del grupo</h2>
        <div className="card" style={{ padding: "0 14px", gap: 0 }}>
          {JUEGOS.map((j) => (
            <details className="acc" key={j.title}>
              <summary>
                <span>{j.title}</span>
                <ChevronDown aria-hidden="true" />
              </summary>
              <div className="rules">
                {j.body}
                {j.vote && (
                  <button className="btn" style={{ height: 44, fontSize: 14, marginTop: 6 }} onClick={onVote}>
                    <Star aria-hidden="true" />
                    Votar plato
                  </button>
                )}
              </div>
            </details>
          ))}
          {SIN_REGLAS.map((t) => (
            <div key={t} style={{ minHeight: 54, display: "flex", alignItems: "center", fontWeight: 700 }}>{t}</div>
          ))}
        </div>
      </main>
      {reg && <RegisterSheet init={reg} onClose={() => setReg(null)} />}
    </>
  );
}

// ---------- Tabla individual ----------

function Prize() {
  const prize = useTrip().data?.prize;
  return (
    <div className="row prize">
      <Gift size={18} aria-hidden="true" />
      <span style={{ flex: 1 }}>
        <b>Premio al primero:</b> {prize || "a definir entre todos"}
      </span>
    </div>
  );
}

/** Vista corta para la pestaña Equipos: quién va primero y el premio. */
export function TablaMini({ onOpen }: { onOpen: () => void }) {
  const wins = useWins();
  const rows = standings(wins.data ?? [], MEMBER_IDS);
  const top = leaders(rows);
  return (
    <button className="card" onClick={onOpen} aria-label="Juegos y tabla individual">
      <div className="row between" style={{ width: "100%" }}>
        <span className="hd" style={{ fontSize: 18 }}>Juegos · Tabla individual</span>
        <ChevronRight size={20} aria-hidden="true" />
      </div>
      {top.length ? (
        <div className="row" style={{ width: "100%" }}>
          <Crown size={22} className="late" style={{ color: "#C99A00" }} aria-hidden="true" />
          <div className="row" style={{ gap: 4 }}>
            {top.slice(0, 4).map((r) => (
              <MemberChip key={r.member} id={r.member} />
            ))}
          </div>
          <span style={{ flex: 1, fontWeight: 700, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{top.map((r) => nameOf(r.member)).join(", ")}</span>
          <span className="pill dark">{top[0].points} pts</span>
        </div>
      ) : (
        <span className="mut">Nadie sumó todavía. Impostor, Adiviná, Bomba, Trivia y más.</span>
      )}
    </button>
  );
}

function Tabla() {
  const { me, showToast } = useApp();
  const wins = useWins();
  const del = useDeleteWins();
  const [all, setAll] = useState(false);
  const rows = standings(wins.data ?? [], MEMBER_IDS);
  const shown = all ? rows : rows.slice(0, 5);
  const recent = (wins.data ?? []).slice(0, 6);
  return (
    <section className="card" style={{ gap: 10 }} aria-label="Tabla individual">
      <div className="row between">
        <span className="hd" style={{ fontSize: 20 }}>Tabla individual</span>
        <Trophy size={26} className="sway" style={{ color: "var(--acc)" }} aria-hidden="true" />
      </div>
      <Prize />
      <ol className="tbl">
        {shown.map((r) => (
          <li key={r.member} className={`${r.member === me ? "me" : ""} ${r.rank === 1 && r.points > 0 ? "lider" : ""}`}>
            <span className="hd rk">{!r.points ? "–" : r.rank === 1 ? <Crown size={18} style={{ color: "#C99A00" }} aria-label="Primero" /> : r.rank}</span>
            <MemberChip id={r.member} />
            <span style={{ flex: 1, fontWeight: 700 }}>{nameOf(r.member)}</span>
            <span className="mut" style={{ fontSize: 12 }}>{r.wins ? `${r.wins} ${r.wins === 1 ? "victoria" : "victorias"}` : ""}</span>
            <span className="hd" style={{ fontSize: 20, minWidth: 34, textAlign: "right" }}><Num value={r.points} /></span>
          </li>
        ))}
      </ol>
      <button className="pill" style={{ alignSelf: "center", height: 34 }} onClick={() => setAll(!all)} aria-expanded={all}>
        {all ? "Ver menos" : "Ver los 12"}
      </button>
      {recent.length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          <span className="label">Últimas</span>
          {recent.map((w) => (
            <div key={w.id} className="row" style={{ fontSize: 13.5, minHeight: 30 }}>
              <span style={{ flex: 1 }}>
                <b>{nameOf(w.member)}</b> ganó {w.game} <span className="mut">· +{w.points}</span>
              </span>
              {w.created_by === me && (
                <button
                  className="pill"
                  style={{ height: 28 }}
                  aria-label={`Borrar victoria de ${nameOf(w.member)} en ${w.game}`}
                  onClick={() => del.mutate({ ids: [w.id] }, { onSuccess: () => showToast("Victoria borrada") })}
                >
                  <X aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------- Anotar ganadores ----------

function RegisterSheet({ init, onClose }: { init: NonNullable<Reg>; onClose: () => void }) {
  const { me, showToast } = useApp();
  const add = useAddWins();
  const undo = useDeleteWins();
  const [game, setGame] = useState(init.game);
  const [winners, setWinners] = useState<string[]>(init.winners);
  const [points, setPoints] = useState(init.points);
  const [err, setErr] = useState<string | null>(null);
  // Ids fijos por formulario: reintentar después de un error no anota dos veces.
  const ids = useRef<Record<string, string>>({});
  const idOf = (m: string) => (ids.current[m] ??= uid());
  const toggle = (m: string) => setWinners((w) => (w.includes(m) ? w.filter((x) => x !== m) : [...w, m]));

  const submit = async () => {
    setErr(null);
    if (!game.trim()) return setErr("¿Qué juego?");
    if (!winners.length) return setErr("Elegí quién ganó.");
    const rows = winners.map((m) => ({ id: idOf(m), game: game.trim().slice(0, 40), member: m, points, created_by: me! }));
    try {
      await add.mutateAsync(rows);
      onClose();
      const who = winners.length === 1 ? nameOf(winners[0]) : `${winners.length} ganadores`;
      celebrate();
      showToast(`+${points} a ${who}`, () => undo.mutate({ ids: rows.map((r) => r.id) }));
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <Sheet as="form" label="Anotar ganador" onClose={onClose} onSubmit={submit}>
      <div className="hd" style={{ fontSize: 21 }}>¿Quién ganó?</div>
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      <div className="col" style={{ gap: 6 }}>
        <span className="label">Juego</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {GAME_NAMES.map((g) => (
            <button key={g} type="button" className="pill" aria-pressed={game === g} style={{ height: 34 }} onClick={() => setGame(g)}>
              {g}
            </button>
          ))}
        </div>
        <input className="field" value={game} onChange={(e) => setGame(e.target.value)} placeholder="u otro juego" aria-label="Nombre del juego" maxLength={40} />
      </div>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">Ganadores ({winners.length})</span>
        <div className="who">
          {MEMBER_IDS.map((m) => (
            <button key={m} type="button" aria-pressed={winners.includes(m)} onClick={() => toggle(m)}>
              <MemberChip id={m} off={!winners.includes(m)} />
              <span>{nameOf(m)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">Puntos para cada uno</span>
        <div className="row" style={{ gap: 6 }} role="radiogroup" aria-label="Puntos">
          {[1, 2, 3, 5].map((v) => (
            <button key={v} type="button" role="radio" aria-checked={points === v} className="pill" aria-pressed={points === v} style={{ height: 42, flex: 1, justifyContent: "center", fontSize: 15 }} onClick={() => setPoints(v)}>
              +{v}
            </button>
          ))}
        </div>
      </div>
      <button className="btn" type="submit" disabled={add.isPending}>
        <Trophy aria-hidden="true" />
        Anotar
      </button>
    </Sheet>
  );
}

// ---------- Selector de jugadores (compartido) ----------

function Players({ value, onChange, min }: { value: string[]; onChange: (v: string[]) => void; min: number }) {
  const toggle = (m: string) => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m]);
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="row between">
        <span className="label">Juegan {value.length}</span>
        <button type="button" className="pill" style={{ height: 30 }} onClick={() => onChange(value.length === MEMBER_IDS.length ? [] : [...MEMBER_IDS])}>
          {value.length === MEMBER_IDS.length ? "Ninguno" : "Todos"}
        </button>
      </div>
      <div className="who">
        {MEMBER_IDS.map((m) => (
          <button key={m} type="button" aria-pressed={value.includes(m)} onClick={() => toggle(m)}>
            <MemberChip id={m} off={!value.includes(m)} />
            <span>{nameOf(m)}</span>
          </button>
        ))}
      </div>
      {value.length < min && <span className="mut" style={{ fontSize: 13 }}>Elegí al menos {min}.</span>}
    </div>
  );
}

type GameProps = { back: () => void; register: (winners: string[], points: number) => void };

// ---------- Impostor ----------

function Impostor({ back, register }: GameProps) {
  const [players, setPlayers] = useState<string[]>([...MEMBER_IDS]);
  const [cat, setCat] = useState(IMPOSTOR_CATS[0].id);
  const [count, setCount] = useState(1);
  const [round, setRound] = useState<ImpostorRound | null>(null);
  const [turn, setTurn] = useState(0);
  const [seen, setSeen] = useState(false);
  const [reveal, setReveal] = useState(false);
  const category = IMPOSTOR_CATS.find((c) => c.id === cat)!;
  const maxN = maxImpostors(players.length);

  const deal = () => {
    setRound(dealImpostor(players, category.words, Math.min(count, maxN)));
    setTurn(0);
    setSeen(false);
    setReveal(false);
  };

  if (!round)
    return (
      <>
        <Header kicker="Pasá el celu" title="Impostor" back={back} />
        <main className="body stg">
          <div className="card rules" style={{ paddingBottom: 14 }}>
            <p>Cada uno mira su palabra a escondidas. Todos tienen la misma, menos el impostor, que solo sabe la categoría.</p>
            <p>Por turno, cada uno dice <b>una palabra</b> relacionada. Después de dos vueltas, votan a quién echan. Si echan al impostor, ganan los demás; si no, gana el impostor (o si adivina la palabra).</p>
          </div>
          <Players value={players} onChange={setPlayers} min={3} />
          <div className="col" style={{ gap: 6 }}>
            <span className="label">Categoría</span>
            <div className="row wrap" style={{ gap: 6 }}>
              {IMPOSTOR_CATS.map((c) => (
                <button key={c.id} type="button" className="pill" aria-pressed={cat === c.id} style={{ height: 36 }} onClick={() => setCat(c.id)}>
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          {maxN > 1 && (
            <div className="row" style={{ gap: 6 }}>
              <span className="label" style={{ flex: 1 }}>Impostores</span>
              {[1, 2].map((n) => (
                <button key={n} type="button" className="pill" aria-pressed={count === n} style={{ height: 36, width: 52, justifyContent: "center" }} onClick={() => setCount(n)}>
                  {n}
                </button>
              ))}
            </div>
          )}
          <button className="btn" disabled={players.length < 3} onClick={deal}>
            <Drama aria-hidden="true" />
            Repartir
          </button>
        </main>
      </>
    );

  const n = round.order.length;
  const who = round.order[turn];
  const imp = round.impostors.includes(who);
  const multi = round.impostors.length > 1;

  // Todos vieron: a jugar en persona.
  if (turn >= n)
    return (
      <>
        <Header kicker={`${category.name} · ${n} jugadores`} title="Impostor" back={() => setRound(null)} />
        <main className="body stg">
          <div className="card big-card">
            <span className="label">Arranca</span>
            <div className="row" style={{ justifyContent: "center" }}>
              <MemberChip id={round.starter} size="" />
              <span className="hd" style={{ fontSize: 30 }}>{nameOf(round.starter)}</span>
            </div>
            <span className="mut" style={{ textAlign: "center" }}>Una palabra cada uno, en ronda. Dos vueltas y votan.</span>
          </div>
          {!reveal ? (
            <button className="btn btn-dark" onClick={() => setReveal(true)}>
              <Eye aria-hidden="true" />
              Revelar {multi ? "impostores" : "impostor"}
            </button>
          ) : (
            <>
              <div className="flip"><div className="card big-card">
                <span className="label">{multi ? "Los impostores eran" : "El impostor era"}</span>
                <div className="row" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                  {round.impostors.map((i) => (
                    <span key={i} className="row" style={{ gap: 6 }}>
                      <MemberChip id={i} size="" />
                      <span className="hd" style={{ fontSize: 26 }}>{nameOf(i)}</span>
                    </span>
                  ))}
                </div>
                <span className="label" style={{ marginTop: 6 }}>La palabra</span>
                <span className="hd" style={{ fontSize: 26, textAlign: "center" }}>{round.word}</span>
              </div></div>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-gh" style={{ flex: 1, fontSize: 14, height: "auto", minHeight: 54, padding: "8px 10px" }} onClick={() => register(round.order.filter((p) => !round.impostors.includes(p)), 1)}>
                  Lo descubrieron
                </button>
                <button className="btn" style={{ flex: 1, fontSize: 14, height: "auto", minHeight: 54, padding: "8px 10px" }} onClick={() => register(round.impostors, 3)}>
                  Ganó {multi ? "el impostor" : nameOf(round.impostors[0])}
                </button>
              </div>
            </>
          )}
          <button className="btn btn-gh" onClick={deal}>
            <RotateCcw aria-hidden="true" />
            Otra ronda
          </button>
        </main>
      </>
    );

  return (
    <>
      <Header kicker={`${turn + 1} de ${n}`} title="Impostor" back={() => setRound(null)} />
      <main className="body stg">
        {!seen ? (
          <>
            <div className="card big-card">
              <span className="label">Pasale el celu a</span>
              <div className="row" style={{ justifyContent: "center" }}>
                <MemberChip id={who} size="" />
                <span className="hd" style={{ fontSize: 32 }}>{nameOf(who)}</span>
              </div>
              <span className="mut" style={{ textAlign: "center" }}>Que nadie más mire.</span>
            </div>
            <button className="btn" onClick={() => { haptic(20); setSeen(true); }}>
              <Eye aria-hidden="true" />
              Soy {nameOf(who)}, ver
            </button>
          </>
        ) : (
          <>
            <div className="flip" key={`s${turn}`}>
            <div className={`card big-card secret ${imp ? "imp" : ""}`} aria-live="polite">
              {imp ? (
                <>
                  <Drama size={40} aria-hidden="true" />
                  <span className="hd" style={{ fontSize: 30 }}>Sos el impostor</span>
                  <span>Categoría: <b>{category.name}</b>{multi ? " · hay otro impostor" : ""}</span>
                </>
              ) : (
                <>
                  <span className="label">Tu palabra</span>
                  <span className="hd" style={{ fontSize: 34, textAlign: "center" }}>{round.word}</span>
                  <span className="mut">{category.name}</span>
                </>
              )}
            </div>
            </div>
            <button className="btn btn-dark" onClick={() => { setSeen(false); setTurn(turn + 1); }}>
              <EyeOff aria-hidden="true" />
              Listo, tapar y pasar
            </button>
          </>
        )}
      </main>
    </>
  );
}

// ---------- Adiviná (celu en la frente) ----------

function useCountdown(running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(0);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && left === 0) end.current();
  }, [running, left]);
  return [left, setLeft] as const;
}

function buzz(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sin vibración */
  }
}

function Adivina({ back, register }: GameProps) {
  const [player, setPlayer] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [deck, setDeck] = useState<string[]>(() => shuffle(ADIVINA_WORDS));
  const [phase, setPhase] = useState<"setup" | "play" | "done">("setup");
  const [hits, setHits] = useState<string[]>([]);
  const [passes, setPasses] = useState(0);
  const [flash, setFlash] = useState<{ k: number; ok: boolean } | null>(null);
  const [left, setLeft] = useCountdown(phase === "play", () => {
    buzz([200, 100, 200]);
    setPhase("done");
  });

  const word = deck[0];
  const next = () => setDeck((d) => (d.length > 1 ? d.slice(1) : shuffle(ADIVINA_WORDS)));
  const start = () => {
    setHits([]);
    setPasses(0);
    setLeft(60);
    setPhase("play");
  };
  const finishTurn = () => {
    if (player) setScores((s) => ({ ...s, [player]: (s[player] ?? 0) + hits.length }));
    setPlayer(null);
    setPhase("setup");
  };
  const best = Math.max(0, ...Object.values(scores));
  const top = Object.keys(scores).filter((k) => scores[k] === best && best > 0);

  if (phase === "play")
    return (
      <div className="hu" role="application" aria-label="Adiviná">
        <div className="hu-top">
          <span className="hd">{mmss(left)}</span>
          <span>{hits.length} ✓</span>
        </div>
        {flash && <div key={flash.k} className={`hu-flash ${flash.ok ? "ok" : "no"}`} aria-hidden="true" />}
        <div className="hu-word hd" key={word}>{word}</div>
        <div className="hu-btns">
          <button onClick={() => { buzz(40); setFlash({ k: Date.now(), ok: false }); setPasses(passes + 1); next(); }} aria-label="Paso">Paso</button>
          <button className="ok" onClick={() => { buzz(80); setFlash({ k: Date.now(), ok: true }); setHits([...hits, word]); next(); }} aria-label="Acertó">Acertó</button>
        </div>
      </div>
    );

  return (
    <>
      <Header kicker="Celu en la frente" title="Adiviná" back={back} />
      <main className="body stg">
        {phase === "done" ? (
          <div className="card big-card pop">
            <span className="label">{player ? nameOf(player) : "Turno"} adivinó</span>
            <span className="big"><Num value={hits.length} /></span>
            <span className="mut" style={{ textAlign: "center", fontSize: 13 }}>{hits.join(" · ") || "Nada"}{passes ? ` · ${passes} pasadas` : ""}</span>
            <button className="btn" style={{ width: "100%" }} onClick={finishTurn}>
              <Check aria-hidden="true" />
              Guardar turno
            </button>
          </div>
        ) : (
          <>
            <div className="card rules" style={{ paddingBottom: 14 }}>
              <p>Uno se pone el celu en la frente, mirando a los demás. Los otros le explican la palabra sin decirla. Tiene 60 segundos.</p>
              <p>Los que miran tocan <b>Acertó</b> (derecha) o <b>Paso</b> (izquierda).</p>
            </div>
            <div className="col" style={{ gap: 6 }}>
              <span className="label">¿Quién adivina ahora?</span>
              <div className="who">
                {MEMBER_IDS.map((m) => (
                  <button key={m} type="button" aria-pressed={player === m} onClick={() => setPlayer(m)}>
                    <MemberChip id={m} off={player !== m} />
                    <span>{nameOf(m)}{scores[m] != null ? ` · ${scores[m]}` : ""}</span>
                  </button>
                ))}
              </div>
            </div>
            <button className="btn" disabled={!player} onClick={start}>
              <Timer aria-hidden="true" />
              Arrancar 60 s
            </button>
          </>
        )}
        {top.length > 0 && phase === "setup" && (
          <button className="btn btn-dark" onClick={() => register(top, 3)}>
            <Trophy aria-hidden="true" />
            Terminar: ganó {top.map(nameOf).join(" y ")} ({best})
          </button>
        )}
      </main>
    </>
  );
}

// ---------- Bomba ----------

function Bomba({ back, register }: GameProps) {
  const [prompt, setPrompt] = useState(() => pick(BOMBA_PROMPTS));
  const [phase, setPhase] = useState<"ready" | "tick" | "boom">("ready");
  const fuse = useRef<number>();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (phase !== "tick") return;
    // El tiempo es secreto: entre 20 y 60 segundos. Nadie sabe cuándo explota.
    const ms = (20 + randInt(41)) * 1000;
    const t0 = Date.now();
    fuse.current = window.setTimeout(() => {
      buzz([400, 100, 400]);
      setPhase("boom");
    }, ms);
    const beat = window.setInterval(() => setTick(Date.now() - t0), 250);
    return () => {
      window.clearTimeout(fuse.current);
      window.clearInterval(beat);
    };
  }, [phase]);

  return (
    <>
      <Header kicker="Pasala rápido" title="Bomba" back={back} />
      <main className="body stg">
        {phase === "ready" && (
          <div className="card rules" style={{ paddingBottom: 14 }}>
            <p>En ronda: el que tiene el celu dice algo de la consigna y lo pasa. No se repite. Explota en un momento al azar: el que la tiene en la mano, pierde y queda afuera.</p>
            <p>El último que queda, gana.</p>
          </div>
        )}
        <div className={`card big-card ${phase === "tick" ? "ticking" : ""} ${phase === "boom" ? "boom" : ""}`} style={phase === "tick" ? { animationDuration: `${Math.max(0.25, 1 - tick / 60000)}s` } : undefined}>
          {phase === "boom" ? (
            <>
              <Bomb size={56} aria-hidden="true" />
              <span className="hd" style={{ fontSize: 40 }}>¡BOOM!</span>
              <span>El que la tiene, afuera.</span>
            </>
          ) : (
            <>
              <span className="label">Consigna</span>
              <span className="hd" style={{ fontSize: 26, textAlign: "center" }}>{prompt}</span>
            </>
          )}
        </div>
        {phase === "ready" && (
          <>
            <button className="btn btn-gh" onClick={() => setPrompt(pick(BOMBA_PROMPTS.filter((p) => p !== prompt)))}>
              <RotateCcw aria-hidden="true" />
              Otra consigna
            </button>
            <button className="btn" onClick={() => setPhase("tick")}>
              <Bomb aria-hidden="true" />
              Encender
            </button>
          </>
        )}
        {phase === "boom" && (
          <button className="btn" onClick={() => { setPrompt(pick(BOMBA_PROMPTS.filter((p) => p !== prompt))); setPhase("ready"); }}>
            <RotateCcw aria-hidden="true" />
            Siguiente ronda
          </button>
        )}
        {phase !== "tick" && (
          <button className="btn btn-dark" onClick={() => register([], 3)}>
            <Trophy aria-hidden="true" />
            Anotar al último en pie
          </button>
        )}
      </main>
    </>
  );
}

// ---------- Trivia ----------

function Trivia({ back, register }: GameProps) {
  const [players, setPlayers] = useState<string[]>([...MEMBER_IDS]);
  const [deck, setDeck] = useState<typeof TRIVIA | null>(null);
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [score, setScore] = useState<Record<string, number>>({});
  const best = Math.max(0, ...Object.values(score));
  const top = Object.keys(score).filter((k) => score[k] === best && best > 0);

  if (!deck)
    return (
      <>
        <Header kicker="El celu pregunta" title="Trivia Brasil" back={back} />
        <main className="body stg">
          <div className="card rules" style={{ paddingBottom: 14 }}>
            <p>Uno lee la pregunta en voz alta. El primero que grita la respuesta correcta se lleva el punto: tocá su cara.</p>
          </div>
          <Players value={players} onChange={setPlayers} min={2} />
          <button className="btn" disabled={players.length < 2} onClick={() => { setDeck(shuffle(TRIVIA)); setI(0); setScore({}); setShow(false); }}>
            <HelpCircle aria-hidden="true" />
            Empezar ({TRIVIA.length} preguntas)
          </button>
        </main>
      </>
    );

  const q = deck[i];
  const next = () => {
    setShow(false);
    setI(i + 1);
  };
  const finished = i >= deck.length;

  return (
    <>
      <Header kicker={finished ? "Fin" : `Pregunta ${i + 1} de ${deck.length}`} title="Trivia Brasil" back={() => setDeck(null)} />
      <main className="body stg">
        {!finished && (
          <>
            <div className="card big-card">
              <span className="hd" style={{ fontSize: 23, textAlign: "center", lineHeight: 1.2 }}>{q.q}</span>
              {show ? <span className="hd ans" style={{ fontSize: 20, color: "var(--acc)", textAlign: "center" }}>{q.a}</span> : (
                <button className="pill" style={{ height: 36 }} onClick={() => setShow(true)}>
                  <Eye aria-hidden="true" /> Ver respuesta
                </button>
              )}
            </div>
            <span className="label">¿Quién la sacó?</span>
            <div className="who">
              {players.map((m) => (
                <button key={m} type="button" onClick={() => { buzz(40); setScore((s) => ({ ...s, [m]: (s[m] ?? 0) + 1 })); next(); }}>
                  <MemberChip id={m} />
                  <span>{nameOf(m)} · {score[m] ?? 0}</span>
                </button>
              ))}
            </div>
            <button className="btn btn-gh" onClick={next}>
              Nadie, siguiente
            </button>
          </>
        )}
        {(finished || i >= 5) && top.length > 0 && (
          <button className="btn btn-dark" onClick={() => register(top, 3)}>
            <Trophy aria-hidden="true" />
            Terminar: ganó {top.map(nameOf).join(" y ")} ({best})
          </button>
        )}
        {finished && !top.length && <div className="mut">Nadie sumó. Revancha.</div>}
      </main>
    </>
  );
}
