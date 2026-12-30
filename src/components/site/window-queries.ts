import { fixedPartsEvent } from "./fixed-parts";

/**
 * The website in browsers that hold fixed parts inside a size container (fixed-parts.tsx): its stylesheets with the
 * container queries of `.ws-site` as window queries. The website is as wide as the window, so both choose the same
 * rules, and without the container (site.css, data-ws-window) everything fixed stands at the edge of the window again.
 * Containers inside the website (a hero, a story) keep their own queries. The CMS canvas is narrower than its window
 * and keeps the container; it never loads this file.
 */

/** A stylesheet's text with window queries; addresses of files are completed, since they no longer start at its file. */
export function windowQueries(css: string, address: string): string {
  return css
    .replace(/@container ws-site(?![\w-])/g, "@media")
    .replace(/url\((["']?)([^"')]+)\1\)/g, (whole, quote: string, file: string) =>
      /^(#|data:|blob:)/.test(file) ? whole : `url(${quote}${new URL(file, address).href}${quote})`,
    );
}

const loaded = (link: HTMLLinkElement) =>
  link.sheet
    ? Promise.resolve()
    : new Promise<void>(done => {
        link.addEventListener("load", () => done(), { once: true });
        link.addEventListener("error", () => done(), { once: true });
      });

let running: Promise<void> | undefined;

/** Exchanges every stylesheet that has not been exchanged yet, all at once, so the page never shows a mixture. */
async function exchange() {
  const links = [
    ...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]:not([data-ws-exchanged])'),
  ].filter(link => new URL(link.href, location.href).origin === location.origin);
  if (!links.length) return;
  // A design that comes later (design switcher) is laid out by the container until its stylesheet is exchanged as well.
  document.documentElement.removeAttribute("data-ws-window");
  const sheets = await Promise.all(
    links.map(async link => {
      await loaded(link);
      const answer = await fetch(link.href);
      if (!answer.ok) throw new Error(`Stylesheet ${answer.status}`);
      return windowQueries(await answer.text(), link.href);
    }),
  );
  links.forEach((link, index) => {
    const style = document.createElement("style");
    style.textContent = sheets[index];
    link.after(style);
    link.dataset.wsExchanged = "";
    link.disabled = true;
  });
  document.documentElement.setAttribute("data-ws-window", "");
  window.dispatchEvent(new Event(fixedPartsEvent));
}

/** One exchange at a time; without the network everything stays as it is. */
export function exchangeStylesheets() {
  running = (running ?? Promise.resolve()).then(exchange).catch(() => {});
  return running;
}
