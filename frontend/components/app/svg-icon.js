/**
 * TaskFlow — Safe SVG icon builder (no innerHTML).
 */

export function createSvgIcon(paths, size = 16) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    paths.forEach((def) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", def.tag);
        Object.entries(def.attrs).forEach(([key, value]) => {
            el.setAttribute(key, value);
        });
        svg.appendChild(el);
    });

    return svg;
}
