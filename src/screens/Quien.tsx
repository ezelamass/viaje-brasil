import { MEMBERS, TEAMS } from "../data/roster";
import { Face } from "../components/ui";
import { useApp } from "../state";
import { Marca } from "../components/Marca";

export default function Quien() {
  const { setMe } = useApp();
  return (
    <>
      <header className="hdr">
        <div className="quien-hero">
          <Marca size={52} animated />
          <div>
            <div className="kick">Floripa · 3 → 10 ene</div>
            <h1 className="hd ttl">¿Quién sos?</h1>
          </div>
        </div>
      </header>
      <main className="body stg quien" style={{ gap: 22, paddingTop: 22, paddingBottom: 40 }}>
        {TEAMS.map((t) => (
          <section key={t.id} className="col" style={{ gap: 10 }} aria-label={`Equipo ${t.name}`}>
            <div className="row" style={{ gap: 8 }}>
              <span className={`chip xs ${t.cls}`} aria-hidden="true" />
              <span className="label" style={{ color: "var(--ink)" }}>{t.name}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 6 }}>
              {MEMBERS.filter((m) => m.team_id === t.id).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMe(m.id)}
                  style={{ border: 0, background: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, font: "700 13px Inter,sans-serif", color: "var(--ink)", cursor: "pointer", padding: "4px 0" }}
                >
                  <span className={`chip ${t.cls}`} style={{ width: 60, height: 60, borderRadius: 30, fontSize: 20 }} aria-hidden="true">
                    <Face id={m.id} />
                  </span>
                  {m.name}
                </button>
              ))}
            </div>
          </section>
        ))}
        <div className="mut" style={{ textAlign: "center", fontSize: 13 }}>Un toque y entrás</div>
      </main>
    </>
  );
}
