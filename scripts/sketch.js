import { dice, vertexStride } from './voxel.js';
import { gather, inSight, lensOf, projectWith } from './stage.js';

const sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const nearest = 6, moment = 1.2;

const clamp = n => Math.min(1, Math.max(0, n));
const smooth = (low, high, n) => { const part = clamp((n - low) / (high - low)); return part * part * (3 - 2 * part); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = v => { const size = Math.hypot(...v) || 1; return v.map(n => n / size); };

/** Finish a linear color the way the shaders do, rolling off what would clip, and write it for CSS. */
function css(color, power = 1, alpha = 1) {
    let tones = color.map(n => Math.max(n * power, 0));
    const peak = Math.max(...tones);
    if (peak > .7) {
        const rolled = 1 - .09 / (peak - .4), keep = 1 / (.045 * (peak - rolled) + 1);
        tones = tones.map(n => rolled + (n * rolled / peak - rolled) * keep);
    }
    return `rgb(${tones.map(n => Math.round(255 * Math.min(n, 1) ** (1 / 2.2))).join(' ')}${alpha < 1 ? ` / ${alpha}` : ''})`;
}

/** Cut away whatever lies behind the camera, which would otherwise fold over the picture. */
function clip(corners, depthOf) {
    const kept = [];
    corners.forEach((a, i) => {
        const b = corners[(i + 1) % corners.length], here = depthOf(a) - nearest, there = depthOf(b) - nearest;
        if (here > 0) kept.push(a);
        if (here > 0 !== there > 0) kept.push(a.map((n, k) => n + (b[k] - n) * here / (here - there)));
    });
    return kept;
}

function drawSky(ctx, { top, mid, low, horizon, softness = .5, stars = 0, disc }, power, width, height) {
    const backdrop = ctx.createLinearGradient(0, 0, 0, height);
    backdrop.addColorStop(0, css(top, power));
    backdrop.addColorStop(1 - horizon, css(mid, power));
    backdrop.addColorStop(clamp(1 - horizon + softness), css(low, power));
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, width, height);
    const roll = dice(9);
    ctx.fillStyle = '#dcefff';
    for (let i = 0; stars && i < 90; i++) {
        const size = height * (.002 + roll() * .0025);
        ctx.globalAlpha = stars * (.2 + roll() * .7);
        ctx.fillRect(roll() * width, roll() * height * (1 - horizon), size, size);
    }
    ctx.globalAlpha = 1;
    if (!disc) return;
    const size = disc.size * height * (width < height ? .72 : 1), glow = ctx.createRadialGradient(0, 0, size, 0, 0, size * 4);
    glow.addColorStop(0, css(disc.color, power, disc.halo * .4));
    glow.addColorStop(1, css(disc.color, power, 0));
    ctx.save();
    ctx.translate(disc.x * width, (1 - disc.y) * height);
    ctx.fillStyle = glow;
    ctx.fillRect(-size * 4, -size * 4, size * 8, size * 8);
    ctx.rotate(.2);
    ctx.fillStyle = css(disc.color, power);
    ctx.fillRect(-size, -size, size * 2, size * 2);
    ctx.restore();
}

/**
 * Draw a world on a plain 2D canvas for browsers without WebGL2: light every face, sort them from far
 * to near and fill them in. It leaves out shadows, blur and movement, but shows the same heroes and realms.
 */
function draw(ctx, scene, view, width, height, { vignette = scene.vignette ?? .4 } = {}) {
    const { lens, eye, reach } = lensOf(view, width / height), { ambient, fog } = scene, power = scene.exposure ?? 1;
    const depthOf = ([x, y, z]) => lens[3] * x + lens[7] * y + lens[11] * z + lens[15];
    const haze = at => smooth(fog.near + reach, fog.far + reach, Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2])) * (fog.strength ?? 1);
    const swing = scene.turntable ? view.yaw - scene.turntable.yaw : 0, c = Math.cos(swing), s = Math.sin(swing);
    const [sun, rim] = [scene.sun, scene.rim].map(({ from: [x, y, z], color }) => ({ from: unit([x * c + z * s, y, z * c - x * s]), color }));
    const fire = scene.fire?.(moment), lamps = (scene.lamps || []).map(lamp => ({ ...lamp, pulse: lamp.pulse?.(moment) ?? 1 }));
    const shapes = [], paints = [], depths = [];

    for (const { mesh, matrix: m, tint, bedrock } of inSight(gather(scene, moment), lens)) {
        if (bedrock) continue; // Its one huge face can be neither sorted nor lit as a whole.
        const bytes = new DataView(mesh.buffer);
        const lit = sides.map(([x, y, z]) => {
            const normal = unit([m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]);
            const up = normal[1] * .5 + .5, facing = Math.max(dot(normal, sun.from), 0), edge = Math.max(dot(normal, rim.from), 0) ** 1.5;
            return { normal, soft: ambient.sky.map((n, k) => ambient.ground[k] * (1 - up) + n * up + rim.color[k] * edge), hard: sun.color.map(n => n * facing) };
        });
        for (let at = 0; at < mesh.buffer.byteLength; at += vertexStride * 4) {
            let corners = [], open = 0;
            for (let i = 0; i < 4; i++) {
                const o = at + i * vertexStride, x = bytes.getInt16(o, true), y = bytes.getInt16(o + 2, true), z = bytes.getInt16(o + 4, true);
                corners.push([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]);
                open += bytes.getUint8(o + 7);
            }
            const { normal, soft, hard } = lit[bytes.getUint8(at + 6) & 7], [first] = corners;
            if (dot(normal, first) >= dot(normal, eye)) continue;
            if (corners.some(corner => depthOf(corner) < nearest)) corners = clip(corners, depthOf);
            if (corners.length < 3) continue;

            const middle = [0, 1, 2].map(k => corners.reduce((sum, corner) => sum + corner[k], 0) / corners.length);
            const shade = .34 + .66 * open / 12, light = soft.map((n, k) => n * shade + hard[k] * (.7 + .3 * shade));
            if (fire) {
                const way = fire.at.map((n, k) => n - middle[k]), far = Math.hypot(...way);
                const glow = Math.max(dot(normal, way) / far * .85 + .15, 0) * (.55 + .45 * shade) / (1 + far * far * .0005);
                for (let k = 0; k < 3; k++) light[k] += fire.color[k] * glow;
            }
            for (const lamp of lamps) {
                const way = lamp.at.map((n, k) => n - middle[k]), far = Math.hypot(...way), near = 1 - far / lamp.reach;
                const glow = near > 0 ? Math.max(dot(normal, way) / far * .8 + .2, 0) * shade * near * near * lamp.pulse : 0;
                for (let k = 0; k < 3; k++) light[k] += lamp.color[k] * glow;
            }
            const shine = bytes.getUint8(at + 11) / 255, mist = haze(middle) * (1 - .55 * shine);
            paints.push(css(light.map((n, k) => {
                const base = (bytes.getUint8(at + 8 + k) / 255) ** 2.2, color = base * tint[k] * n + base * shine * tint[3];
                return color + (fog.color[k] - color) * mist;
            }), power));
            shapes.push(corners.map(corner => projectWith(lens, corner, width, height)));
            depths.push(depthOf(middle));
        }
    }
    for (const effect of scene.air || []) effect(moment, (x, y, z, size, color, glow = 0) => {
        const depth = depthOf([x, y, z]), at = projectWith(lens, [x, y, z], width, height), half = size * at.scale * .55;
        if (depth < nearest || half < .2) return;
        shapes.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([right, down]) => ({ x: at.x + right * half, y: at.y + down * half })));
        paints.push(css([16, 8, 0].map((shift, k) => ((color >> shift & 255) / 255) ** 2.2 * (ambient.sky[k] + sun.color[k] * .4 + glow)), power));
        depths.push(depth);
    });

    drawSky(ctx, scene.sky, power, width, height);
    ctx.lineWidth = .7;
    for (const i of Uint32Array.from(depths, (_, i) => i).sort((a, b) => depths[b] - depths[a])) {
        ctx.beginPath();
        for (const { x, y } of shapes[i]) ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fillStyle = ctx.strokeStyle = paints[i];
        ctx.fill();
        ctx.stroke();
    }
    if (!vignette) return;
    ctx.save();
    ctx.scale(width, height);
    const dim = ctx.createRadialGradient(.5, .5, .3, .5, .5, .66);
    dim.addColorStop(0, 'rgb(0 0 0 / 0)');
    dim.addColorStop(1, `rgb(0 0 0 / ${1 - (1 - vignette) ** (1 / 2.2)})`);
    ctx.fillStyle = dim;
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
}

/** A still stand-in for createStage with the same interface. */
export function createSketch(canvas) {
    const ctx = canvas.getContext('2d'), listeners = new Set();
    const view = { target: [0, 0, 0], yaw: 0, pitch: .2, tall: 60, shift: [0, 0] };
    let world = null, queued = 0, turned = 0;
    const look = () => ({ ...view, yaw: view.yaw + turned });

    function render() {
        queued = 0;
        const { clientWidth: width, clientHeight: height } = canvas;
        if (!world || !width || !height) return;
        const ratio = Math.min(devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        for (const actor of world.cast) actor.think?.(0);
        draw(ctx, world, look(), canvas.width, canvas.height);
        for (const listener of listeners) listener(0);
    }
    const redraw = () => { queued ||= requestAnimationFrame(render); };
    const aim = next => { Object.assign(view, structuredClone(next)); redraw(); };
    new ResizeObserver(redraw).observe(canvas);

    return {
        get world() { return world; },
        time: 0, still: true,
        get heading() { return view.yaw + turned; },
        show(next, frame) { world = next; turned = 0; aim(frame); },
        aim, redraw,
        async wipe(_, swap) { swap(); redraw(); return true; },
        orbit(yaw) { turned += yaw; redraw(); },
        face() { turned = 0; redraw(); },
        burst() {}, shake() {}, fling() {}, lean() {}, freeze() {}, unwipe() {},
        listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        project(at) {
            const { clientWidth: width, clientHeight: height } = canvas;
            return projectWith(lensOf(look(), width / height).lens, at, width, height);
        },
        snapshot(scene, frame, width, height, { vignette } = {}) {
            const picture = document.createElement('canvas');
            Object.assign(picture, { width, height });
            draw(picture.getContext('2d'), scene, { shift: [0, 0], ...frame }, width, height, { vignette });
            return picture;
        }
    };
}
