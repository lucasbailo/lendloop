export const THEME_STORAGE_KEY = "theme";

/**
 * Applies a saved theme choice before the first paint, so a dark-mode user on
 * a light system never sees a light flash. With no saved choice, CSS follows
 * the system preference.
 */
export function ThemeScript() {
  const script = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
    THEME_STORAGE_KEY,
  )});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
