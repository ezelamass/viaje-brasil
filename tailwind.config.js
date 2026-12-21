/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#F6F1E7", ink: "#161412", mut: "#5F574E", acc: "#C8471F", accs: "#FBE3D8", sand2: "#EFE7D8",
        azul: "#1D5FD1", verde: "#12804A", amar: "#F7C61A",
      },
      fontFamily: { hd: ["Unbounded", "Inter", "sans-serif"], sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
