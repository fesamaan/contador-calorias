export type Theme = "claro" | "escuro" | "auto";
export const THEMES: [Theme, string][] = [["claro", "Claro"], ["escuro", "Escuro"], ["auto", "Igual ao celular"]];

/** Roda antes de a tela aparecer, para o tema não piscar. A escolha fica guardada neste aparelho; sem escolha, vale o claro. */
export const THEME_SCRIPT = `(function(){
  var phone = matchMedia("(prefers-color-scheme: dark)");
  function apply(){
    var t; try { t = localStorage.getItem("tema"); } catch (e) {}
    var dark = t === "escuro" || (t === "auto" && phone.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? "#000" : "#e6eaef";
  }
  apply(); phone.addEventListener("change", apply); window.addEventListener("tema", apply);
})()`;

export function readTheme(): Theme {
  try { const t = localStorage.getItem("tema"); if (t === "escuro" || t === "auto") return t; } catch { /* armazenamento bloqueado */ }
  return "claro";
}
export function saveTheme(t: Theme) {
  try { localStorage.setItem("tema", t); } catch { /* armazenamento bloqueado */ }
  window.dispatchEvent(new Event("tema"));
}
