import { ChevronLeft } from "lucide-react";
import { MEMBERS, TEAMS } from "../data/roster";
import { Face } from "../components/ui";
import { useApp } from "../state";
import { Marca } from "../components/Marca";

export default function Quien({ back }: { back?: () => void }) {
  const { setMe } = useApp();
  return (
    <>
      <header className="hdr">
        <div className="quien-hero">
          {back && (
            <button className="back" onClick={back} aria-label="Volver" type="button">
              <ChevronLeft />
            </button>
          )}
          {!back && <Marca size={52} animated />}
          <div>
            <div className="kick">Floripa · 3 → 10 ene</div>
            <h1 className="hd ttl">¿Quién sos?</h1>
          </div>
        </div>
      </header>
      {/* Las caras ocupan toda la pantalla: tres filas que se reparten el alto, fotos grandes y rectangulares. */}
      <main className="body quien">
        {TEAMS.map((t, ti) => (
          <section key={t.id} className={`q-team q-${t.id}`} aria-label={`Equipo ${t.name}`} style={{ animationDelay: `${ti * 60}ms` }}>
            <div className="q-name">
              <span className="q-dot" aria-hidden="true" />
              {t.name}
            </div>
            <div className="q-grid">
              {MEMBERS.filter((m) => m.team_id === t.id).map((m) => (
                <button key={m.id} className="q-card" onClick={() => setMe(m.id)} aria-label={`Soy ${m.name}`}>
                  <span className="q-ph">
                    <Face id={m.id} />
                  </span>
                  <span className="q-n">{m.name}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
        <div className="mut" style={{ textAlign: "center", fontSize: 13, flex: "none" }}>Un toque y entrás</div>
      </main>
    </>
  );
}
