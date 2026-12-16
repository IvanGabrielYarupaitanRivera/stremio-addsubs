/** Hoja de estilos comun del sistema Boleto (ver DESIGN.md). */
export const BOLETO_CSS = `  :root {
    --cream: #FDF3DC;
    --white: #FFFFFF;
    --ink: #111111;
    --blue: #2447FF;
    --yellow: #FFD23F;
    --red: #C9331A;
    --muted: #4D4636;
    --mono: ui-monospace, "Cascadia Mono", Consolas, monospace;
  }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body {
    margin: 0;
    background: var(--cream);
    color: var(--ink);
    font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
    line-height: 1.5;
  }
  .wrap { max-width: 760px; margin: 0 auto; padding: 34px 18px 60px; }
  .ribbon {
    display: inline-block; margin: 0;
    background: var(--ink); color: var(--cream);
    font-family: var(--mono); font-size: 11px; letter-spacing: .16em; text-transform: uppercase;
    padding: 6px 12px;
  }
  h1 {
    margin: 16px 0 10px;
    font-size: clamp(40px, 9vw, 56px); line-height: .95; font-weight: 900;
    letter-spacing: -0.03em; text-transform: uppercase;
  }
  h1 em { color: var(--blue); font-style: normal; }
  .lede { margin: 0 0 26px; font-size: 17px; max-width: 52ch; }
  .lede strong { font-weight: 800; }

  .card {
    background: var(--white);
    border: 2.5px solid var(--ink);
    box-shadow: 7px 7px 0 var(--ink);
  }
  .card + .card { margin-top: 26px; }
  .card-head {
    display: flex; justify-content: space-between; align-items: center; gap: 10px;
    padding: 10px 16px;
    background: var(--yellow);
    border-bottom: 2.5px solid var(--ink);
  }
  .card-head h2 {
    margin: 0;
    font-size: 13px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase;
  }
  .badge {
    flex: none;
    font-family: var(--mono); font-size: 12px; font-weight: 600;
    background: var(--ink); color: var(--cream);
    padding: 3px 9px; white-space: nowrap;
  }
  .card-body { padding: 16px; }
  .help { margin: 0 0 14px; font-size: 15px; }
  .help.small { font-size: 14px; color: var(--muted); margin: 12px 0 0; }

  .langs {
    display: grid; grid-template-columns: repeat(auto-fill, minmax(164px, 1fr)); gap: 10px;
  }
  .chip {
    position: relative; display: flex; align-items: center; gap: 10px;
    min-height: 48px; padding: 10px 12px;
    background: var(--white); color: var(--ink);
    border: 2px solid var(--ink);
    font-size: 15px; font-weight: 700; cursor: pointer; user-select: none;
    transition: background-color .12s ease-out, color .12s ease-out, transform .09s ease-out;
  }
  .chip input {
    position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0;
  }
  .tick {
    width: 20px; height: 20px; flex: none;
    border: 2px solid var(--ink); background: var(--white);
    display: grid; place-items: center;
    transition: background-color .1s ease-out;
  }
  .tick::after {
    content: ""; width: 9px; height: 5px;
    border-left: 2px solid #fff; border-bottom: 2px solid #fff;
    transform: rotate(-45deg) translate(1px, -1px) scale(0);
    transition: transform .1s ease-out;
  }
  .chip:has(input:checked) { background: var(--ink); color: var(--cream); }
  .chip input:checked + .tick { background: var(--blue); }
  .chip input:checked + .tick::after { transform: rotate(-45deg) translate(1px, -1px) scale(1); }
  .chip:not(:has(input:checked)):hover { background: var(--yellow); }
  .chip:active { transform: translate(1px, 1px); }
  .chip:has(input:focus-visible) { outline: 3px solid var(--blue); outline-offset: 2px; }

  .notice {
    min-height: 1.4em; margin: 12px 0 0;
    color: var(--red); font-weight: 700; font-size: 14px;
  }
  .chosen {
    display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px;
    margin: 6px 0 0; font-size: 13px; color: var(--muted);
  }
  .chosen b { font-family: var(--mono); font-weight: 600; color: var(--ink); }

  .group-label {
    margin: 18px 0 0; font-size: 13px; font-weight: 800;
    letter-spacing: .06em; text-transform: uppercase;
  }
  .group-help { margin: 2px 0 0; font-size: 13px; color: var(--muted); }
  .opts { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 0; }
  .opt { position: relative; }
  .opt input {
    position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0;
  }
  .opt span {
    display: inline-flex; align-items: center; min-height: 44px; padding: 8px 14px;
    background: var(--white); color: var(--ink);
    border: 2px solid var(--ink); font-size: 14px; font-weight: 700;
    cursor: pointer; user-select: none;
    transition: background-color .12s ease-out, color .12s ease-out, transform .09s ease-out;
  }
  .opt:hover span { background: var(--yellow); }
  .opt input:checked + span { background: var(--ink); color: var(--cream); }
  .opt input:checked + span::before {
    content: ""; width: 8px; height: 8px; margin-right: 8px;
    background: var(--yellow);
  }
  .opt input:focus-visible + span { outline: 3px solid var(--blue); outline-offset: 2px; }
  .opt:active span { transform: translate(1px, 1px); }

  .url {
    margin: 0 0 14px; padding: 12px;
    background: var(--cream); border: 2px solid var(--ink);
    font-family: var(--mono); font-size: 13px; line-height: 1.4;
    word-break: break-all; user-select: all;
  }
  .actions { display: flex; gap: 12px; flex-wrap: wrap; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 48px; padding: 12px 18px;
    border: 2.5px solid var(--ink); background: var(--white); color: var(--ink);
    font: inherit; font-size: 14px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase;
    text-decoration: none; cursor: pointer;
    box-shadow: 4px 4px 0 var(--ink);
    transition: transform .12s ease-out, box-shadow .12s ease-out, background-color .12s ease-out;
  }
  .btn:hover { transform: translate(-1px, -1px); box-shadow: 5px 5px 0 var(--ink); }
  .btn:active { transform: translate(3px, 3px); box-shadow: 1px 1px 0 var(--ink); }
  .btn:focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
  .btn.primary { background: var(--blue); color: #fff; }
  .btn.primary:hover { background: #1c3ae0; }
  .btn[aria-disabled="true"] { opacity: .5; pointer-events: none; }

  footer {
    display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap;
    margin-top: 30px; font-size: 12px; font-weight: 700;
    letter-spacing: .06em; text-transform: uppercase;
  }
  footer a, .help a { color: var(--blue); font-weight: 700; }

  @media (max-width: 520px) {
    .langs { grid-template-columns: 1fr 1fr; gap: 8px; }
    .chip { font-size: 14px; padding: 8px 10px; }
    .card-head h2 { font-size: 12px; }
    .actions .btn { flex: 1 1 auto; }
    .opt span { font-size: 13px; padding: 7px 11px; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { transition: none !important; animation: none !important; }
  }`;
