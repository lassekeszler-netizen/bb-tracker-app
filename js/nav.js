// Routing-Helfer ohne Zirkelbezug: app.js setzt den Renderer.
let renderFn = () => {};

export const setRenderer = (fn) => { renderFn = fn; };
export const rerender = () => renderFn();
export const go = (path) => { location.hash = `#/${path}`; };
