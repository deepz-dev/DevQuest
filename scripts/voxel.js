// Cells sit on an integer grid. Packing three 10-bit coordinates into one key keeps lookups fast.
const bias = 512;
const keyOf = (x, y, z) => ((x + bias) << 20) | ((y + bias) << 10) | (z + bias);
const stepOf = [1 << 20, 1 << 10, 1];

/** Bytes per mesh vertex: position (3 × int16), face code, occlusion, then RGB and glow. */
export const vertexStride = 12;

/** Make a 0xRRGGBB color give off light. Strength runs from 0 to 1. */
export const lit = (color, strength = 1) => (color & 0xffffff) + Math.round(strength * 15) * 0x1000000;

/** Blend two 0xRRGGBB colors. */
export function blend(a, b, amount) {
    const channel = shift => Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount) << shift;
    return channel(16) | channel(8) | channel(0);
}

/** A repeatable pseudo-random stream for scattering details. */
export function dice(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let n = Math.imul(state ^ (state >>> 15), 1 | state);
        n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
        return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * A figure built from unit cubes. Cell i spans i to i + 1, so x = -1 and x = 0 meet at the centre line.
 * Any color argument may also be a function of (x, y, z) that returns a color, or null to leave a gap.
 */
export class Sculpture {
    constructor() { this.cells = new Map(); }

    has(x, y, z) { return this.cells.has(keyOf(x, y, z)); }

    put(x, y, z, color) {
        const value = typeof color === 'function' ? color(x, y, z) : color;
        if (value !== null && value !== undefined) this.cells.set(keyOf(x, y, z), value);
        return this;
    }

    cut(x0, y0, z0, x1 = x0, y1 = y0, z1 = z0) {
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
            this.cells.delete(keyOf(x, y, z));
        }
        return this;
    }

    /** Fill inclusive bounds. `round` shaves that many cells off every edge. */
    box(x0, y0, z0, x1, y1, z1, color, round = 0) {
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
            const shave = Math.max(0, round - Math.min(x - x0, x1 - x))
                + Math.max(0, round - Math.min(y - y0, y1 - y))
                + Math.max(0, round - Math.min(z - z0, z1 - z));
            if (shave <= round) this.put(x, y, z, color);
        }
        return this;
    }

    /** Recolor cells that already exist inside inclusive bounds. */
    paint(x0, y0, z0, x1, y1, z1, color) {
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
            if (this.has(x, y, z)) this.put(x, y, z, color);
        }
        return this;
    }

    /** Fill an ellipsoid. */
    ball(cx, cy, cz, rx, ry, rz, color) {
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
            for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
                for (let z = Math.floor(cz - rz); z <= cz + rz; z++) {
                    const d = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2;
                    if (d <= 1) this.put(x, y, z, color);
                }
        return this;
    }

    /** Fill one horizontal elliptical slice, optionally leaving a hole. */
    disc(cx, y, cz, rx, rz, color, hole = 0) {
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) {
            const d = Math.hypot((x + .5 - cx) / rx, (z + .5 - cz) / rz);
            if (d <= 1 && d >= hole) this.put(x, y, z, color);
        }
        return this;
    }

    /** Draw a straight run of cells between two points. */
    line(x0, y0, z0, x1, y1, z1, color, size = 1) {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
        for (let i = 0; i <= steps; i++) {
            const x = Math.round(x0 + (x1 - x0) * i / steps);
            const y = Math.round(y0 + (y1 - y0) * i / steps);
            const z = Math.round(z0 + (z1 - z0) * i / steps);
            this.box(x, y, z, x + size - 1, y + size - 1, z + size - 1, color);
        }
        return this;
    }

    /** Extrude pixel art. Rows read top to bottom; unknown characters are gaps. */
    stamp(rows, x, top, z, colors, depth = 1) {
        rows.forEach((row, r) => [...row].forEach((mark, c) => {
            if (!(mark in colors)) return;
            for (let d = 0; d < depth; d++) this.put(x + c, top - r, z + d, colors[mark]);
        }));
        return this;
    }

    /** Copy every cell to the other side of the centre line. */
    mirror() {
        for (const [key, color] of [...this.cells]) {
            const x = (key >> 20) - bias, y = ((key >> 10) & 1023) - bias, z = (key & 1023) - bias;
            this.cells.set(keyOf(-1 - x, y, z), color);
        }
        return this;
    }

    /** Return a copy reflected across the centre line, to turn a right arm into a left one. */
    flipped() {
        const twin = new Sculpture();
        for (const [key, color] of this.cells) {
            twin.cells.set(keyOf(-1 - ((key >> 20) - bias), ((key >> 10) & 1023) - bias, (key & 1023) - bias), color);
        }
        return twin;
    }

    /** Merge another sculpture at an offset. */
    add(other, dx = 0, dy = 0, dz = 0) {
        for (const [key, color] of other.cells) {
            this.cells.set(keyOf((key >> 20) - bias + dx, ((key >> 10) & 1023) - bias + dy, (key & 1023) - bias + dz), color);
        }
        return this;
    }

    /**
     * Skin the sculpture: hidden faces are dropped, corners are darkened where cubes crowd together,
     * and each face records which of its four edges are exposed so the shader can round them.
     * Floors can leave out their undersides, which are never seen.
     */
    mesh({ undersides = true } = {}) {
        const { cells } = this;
        const keys = [], codes = [];
        for (const key of cells.keys()) {
            for (let face = 0; face < 6; face++) {
                if (face === 3 && !undersides) continue;
                if (!cells.has(key + (face & 1 ? -stepOf[face >> 1] : stepOf[face >> 1]))) { keys.push(key); codes.push(face); }
            }
        }
        const count = keys.length;
        const buffer = new ArrayBuffer(count * 4 * vertexStride);
        const shorts = new Int16Array(buffer), bytes = new Uint8Array(buffer);
        const index = new Uint32Array(count * 6);
        const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
        const at = [0, 0, 0], shade = [0, 0, 0, 0];
        for (let f = 0; f < count; f++) {
            const key = keys[f], face = codes[f], color = cells.get(key);
            const axis = face >> 1, u = (axis + 1) % 3, v = (axis + 2) % 3, back = face & 1;
            const du = stepOf[u], dv = stepOf[v], next = key + (back ? -stepOf[axis] : stepOf[axis]);
            at[0] = (key >> 20) - bias;
            at[1] = ((key >> 10) & 1023) - bias;
            at[2] = (key & 1023) - bias;
            for (let i = 0; i < 3; i++) {
                if (at[i] < low[i]) low[i] = at[i];
                if (at[i] + 1 > high[i]) high[i] = at[i] + 1;
            }
            const open = (cells.has(key - du) ? 0 : 1) | (cells.has(key + du) ? 0 : 2) | (cells.has(key - dv) ? 0 : 4) | (cells.has(key + dv) ? 0 : 8);
            for (let c = 0; c < 4; c++) {
                // Walk the corners anticlockwise as seen from outside.
                const first = c === 1 || c === 2 ? 1 : 0, second = c > 1 ? 1 : 0;
                const cu = back ? second : first, cv = back ? first : second;
                const su = cu ? du : -du, sv = cv ? dv : -dv;
                const a = cells.has(next + su) ? 1 : 0, b = cells.has(next + sv) ? 1 : 0;
                shade[c] = a && b ? 0 : 3 - a - b - (cells.has(next + su + sv) ? 1 : 0);
                const vertex = f * 4 + c, slot = vertex * vertexStride, half = slot >> 1;
                shorts[half + axis] = at[axis] + (back ? 0 : 1);
                shorts[half + u] = at[u] + cu;
                shorts[half + v] = at[v] + cv;
                bytes[slot + 6] = face | open << 3;
                bytes[slot + 7] = shade[c];
                bytes[slot + 8] = color >> 16;
                bytes[slot + 9] = color >> 8;
                bytes[slot + 10] = color;
                bytes[slot + 11] = (color >> 24) * 17;
            }
            // Split along the lighter diagonal so a dark corner stays in its corner.
            const flip = shade[0] + shade[2] < shade[1] + shade[3] ? 1 : 0, base = f * 4, slot = f * 6;
            index[slot] = index[slot + 3] = base + flip;
            index[slot + 1] = base + 1 + flip;
            index[slot + 2] = index[slot + 4] = base + 2 + flip;
            index[slot + 5] = base + (3 + flip) % 4;
        }
        const centre = low.map((n, i) => (n + high[i]) / 2);
        return {
            buffer, index, low, high, centre,
            radius: count ? Math.hypot(...high.map((n, i) => n - centre[i])) : 0
        };
    }
}
