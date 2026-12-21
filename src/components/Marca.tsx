// Marca «Verde-Amarelo»: el losango y el círculo de la bandera, con la banda blanca
// como el horizonte de Floripa. Un solo SVG para el ícono, la pantalla de carga y el encabezado.

type Props = { size?: number; bg?: boolean; animated?: boolean; className?: string; title?: string };

export function Marca({ size = 48, bg = true, animated = false, className = "", title }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`marca ${animated ? "anim" : ""} ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <clipPath id="marca-c">
          <circle cx="60" cy="60" r="25" />
        </clipPath>
      </defs>
      {bg && <rect className="m-bg" width="120" height="120" rx="30" fill="#00843D" />}
      <path className="m-rombo" d="M60 15 L105 60 L60 105 L15 60 Z" fill="#FFDF00" stroke="#0A2A5E" strokeWidth="4" strokeLinejoin="round" />
      <circle className="m-sol" cx="60" cy="60" r="25" fill="#1351B4" stroke="#0A2A5E" strokeWidth="4" />
      <g clipPath="url(#marca-c)">
        <path className="m-banda" d="M30 66 Q60 46 92 60" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" pathLength={1} />
        <circle className="m-estrella" cx="68" cy="72" r="2.6" fill="#FFFFFF" />
        <circle className="m-estrella" cx="52" cy="76" r="1.8" fill="#FFFFFF" />
        <circle className="m-estrella" cx="74" cy="44" r="1.8" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

/** Logotipo: símbolo + «Floripa» + la insignia del año. */
export function Logo({ size = 40, light = false }: { size?: number; light?: boolean }) {
  return (
    <span className={`logo ${light ? "light" : ""}`} style={{ fontSize: size * 0.62 }}>
      <Marca size={size} />
      <span className="logo-w">Floripa</span>
      <span className="logo-y">27</span>
    </span>
  );
}
