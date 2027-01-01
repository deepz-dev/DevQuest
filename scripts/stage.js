import { vertexStride } from './voxel.js';
import {
    finishFragment, growFragment, lampLimit, moteFragment, moteVertex, screenVertex, shadowFragment,
    shadowVertex, shrinkFragment, skyFragment, skyVertex, solidFragment, solidVertex
} from './shaders.js';

const sunMapSize = 2048, fireMapSize = 768, moteLimit = 1200, glowSteps = 5;
const fov = .47, near = 4, far = 900;
const fireNear = .6, fireFar = 220;
const plain = [1, 1, 1, 1.5];

// Column-major 4 × 4 matrices.
export const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

function multiply(out, a, b) {
    for (let c = 0; c < 16; c += 4) {
        const x = b[c], y = b[c + 1], z = b[c + 2], w = b[c + 3];
        for (let r = 0; r < 4; r++) out[c + r] = a[r] * x + a[r + 4] * y + a[r + 8] * z + a[r + 12] * w;
    }
    return out;
}

/** Position, then turn about x, z and y in that order, then scale. */
export function place(out, at, turn, grow) {
    const ca = Math.cos(turn[0]), sa = Math.sin(turn[0]);
    const cb = Math.cos(turn[1]), sb = Math.sin(turn[1]);
    const cc = Math.cos(turn[2]), sc = Math.sin(turn[2]);
    const [x, y, z] = grow;
    out[0] = cb * cc * x; out[1] = sc * x; out[2] = -sb * cc * x; out[3] = 0;
    out[4] = (sb * sa - cb * sc * ca) * y; out[5] = cc * ca * y; out[6] = (sb * sc * ca + cb * sa) * y; out[7] = 0;
    out[8] = (cb * sc * sa + sb * ca) * z; out[9] = -cc * sa * z; out[10] = (cb * ca - sb * sc * sa) * z; out[11] = 0;
    out[12] = at[0]; out[13] = at[1]; out[14] = at[2]; out[15] = 1;
    return out;
}

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

function gaze(eye, target, up = [0, 1, 0]) {
    const back = unit(minus(eye, target)), right = unit(cross(up, back)), top = cross(back, right);
    return new Float32Array([
        right[0], top[0], back[0], 0, right[1], top[1], back[1], 0, right[2], top[2], back[2], 0,
        -dot(right, eye), -dot(top, eye), -dot(back, eye), 1
    ]);
}

function perspective(angle, aspect, n, f, shift = [0, 0]) {
    const s = 1 / Math.tan(angle / 2);
    return new Float32Array([s / aspect, 0, 0, 0, 0, s, 0, 0, -shift[0], -shift[1], (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
}

function parallel(span, n, f) {
    return new Float32Array([1 / span, 0, 0, 0, 0, 1 / span, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
}

const cubeFaces = [
    [[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]],
    [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]
];

function link(gl, vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, '#version 300 es\n' + source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        const logs = gl.getAttachedShaders(program).map(shader => gl.getShaderInfoLog(shader)).join('\n');
        throw new Error('Shader failed: ' + logs + gl.getProgramInfoLog(program));
    }
    const at = {};
    for (let i = 0; i < (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) || 0); i++) {
        const { name } = gl.getActiveUniform(program, i);
        at[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
    }
    return { program, at };
}

/** Compile programs and create everything that does not depend on the picture size. */
function equip(gl) {
    const kit = {
        solid: link(gl, solidVertex, solidFragment), shadow: link(gl, shadowVertex, shadowFragment),
        mote: link(gl, moteVertex, moteFragment), sky: link(gl, skyVertex, skyFragment),
        shrink: link(gl, screenVertex, shrinkFragment), grow: link(gl, screenVertex, growFragment),
        finish: link(gl, screenVertex, finishFragment),
        wide: gl.getExtension('EXT_color_buffer_float') ? gl.R11F_G11F_B10F : gl.RGBA8,
        samples: Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), screen: gl.createVertexArray(), meshes: new WeakMap()
    };
    const depthMap = (target, size) => {
        const map = gl.createTexture();
        gl.bindTexture(target, map);
        gl.texStorage2D(target, 1, gl.DEPTH_COMPONENT24, size, size);
        gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        return map;
    };
    const depthFrame = (target, map) => {
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, target, map, 0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        return frame;
    };
    kit.sunMap = depthMap(gl.TEXTURE_2D, sunMapSize);
    kit.sunFrame = depthFrame(gl.TEXTURE_2D, kit.sunMap);
    kit.fireMap = depthMap(gl.TEXTURE_CUBE_MAP, fireMapSize);
    kit.fireFrames = cubeFaces.map((_, i) => depthFrame(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, kit.fireMap));

    // One unit cube, drawn many times.
    const cube = [];
    for (let face = 0; face < 6; face++) {
        const axis = face >> 1, side = face & 1 ? -1 : 1, u = (axis + 1) % 3, v = (axis + 2) % 3;
        const ring = face & 1 ? [[0, 0], [0, 1], [1, 1], [1, 0]] : [[0, 0], [1, 0], [1, 1], [0, 1]];
        for (const c of [0, 1, 2, 0, 2, 3]) {
            const p = [0, 0, 0], n = [0, 0, 0];
            p[axis] = side / 2; p[u] = ring[c][0] - .5; p[v] = ring[c][1] - .5; n[axis] = side;
            cube.push(...p, ...n);
        }
    }
    kit.cube = gl.createVertexArray();
    gl.bindVertexArray(kit.cube);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW);
    for (const slot of [0, 1]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 24, slot * 12);
    }
    kit.moteBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, kit.moteBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, moteLimit * 32, gl.DYNAMIC_DRAW);
    for (const slot of [2, 3]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, (slot - 2) * 16);
        gl.vertexAttribDivisor(slot, 1);
    }
    gl.bindVertexArray(null);
    return kit;
}

/** Create the off-screen pictures for one output size. */
function allocate(gl, kit, width, height) {
    const owned = [];
    const picture = (w, h, format = kit.wide) => {
        w = Math.max(1, Math.round(w));
        h = Math.max(1, Math.round(h));
        const map = gl.createTexture(), frame = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, map);
        gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
        owned.push(() => { gl.deleteTexture(map); gl.deleteFramebuffer(frame); });
        return { map, frame, width: w, height: h };
    };
    const buffer = (format, attachment) => {
        const store = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, store);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, kit.samples, format, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, store);
        owned.push(() => gl.deleteRenderbuffer(store));
    };
    const scene = picture(width, height), half = picture(width / 2, height / 2), soft = picture(width / 4, height / 4);
    const glow = Array.from({ length: glowSteps }, (_, i) => picture(width / 4 / 2 ** i, height / 4 / 2 ** i));
    const raw = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, raw);
    buffer(kit.wide, gl.COLOR_ATTACHMENT0);
    buffer(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    owned.push(() => gl.deleteFramebuffer(raw));
    return { width, height, scene, half, soft, glow, raw, picture, free: () => owned.forEach(release => release()) };
}

/** Upload a mesh the first time it is drawn. */
function upload(gl, kit, mesh) {
    let ready = kit.meshes.get(mesh);
    if (!ready) {
        ready = { array: gl.createVertexArray(), count: mesh.index.length };
        gl.bindVertexArray(ready.array);
        ready.buffers = [gl.createBuffer(), gl.createBuffer()];
        gl.bindBuffer(gl.ARRAY_BUFFER, ready.buffers[0]);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.buffer, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ready.buffers[1]);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.SHORT, false, vertexStride, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, false, vertexStride, 6);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, vertexStride, 8);
        kit.meshes.set(mesh, ready);
    }
    return ready;
}

/** Where the eye sits for a view: `tall` is how many units fit between the top and bottom of the picture. */
function eyeOf(view) {
    const reach = view.tall / 2 / Math.tan(fov / 2);
    return [
        view.target[0] + reach * Math.sin(view.yaw) * Math.cos(view.pitch),
        view.target[1] + reach * Math.sin(view.pitch),
        view.target[2] + reach * Math.cos(view.yaw) * Math.cos(view.pitch)
    ];
}

/** Build the camera for a view. */
export function lensOf(view, aspect, out = identity()) {
    const eye = eyeOf(view), reach = view.tall / 2 / Math.tan(fov / 2);
    multiply(out, perspective(fov, aspect, Math.max(near, reach * .1), Math.max(far, reach * 4), view.shift), gaze(eye, view.target));
    return { lens: out, eye, reach };
}

/** Find where a world position lands in a picture of the given size. */
export function projectWith(lens, [x, y, z], width, height) {
    const w = lens[3] * x + lens[7] * y + lens[11] * z + lens[15];
    return {
        x: ((lens[0] * x + lens[4] * y + lens[8] * z + lens[12]) / w * .5 + .5) * width,
        y: (.5 - (lens[1] * x + lens[5] * y + lens[9] * z + lens[13]) / w * .5) * height,
        scale: height / (2 * Math.tan(fov / 2) * w)
    };
}

/** Settle every joint of a figure for this moment and return its world matrices. */
export function pose(actor, time) {
    const { figure } = actor;
    const live = actor.live ||= figure.joints.map(() => ({ at: [0, 0, 0], turn: [0, 0, 0], grow: [1, 1, 1], tint: null, matrix: identity() }));
    const byName = actor.byName ||= Object.fromEntries(figure.joints.map((joint, i) => [joint.name, live[i]]));
    for (const state of live) {
        state.at.fill(0);
        state.turn.fill(0);
        state.grow.fill(1);
        state.tint = null;
    }
    figure.move(byName, time + (actor.phase || 0), actor.mood);
    const root = actor.root ||= identity(), step = actor.step ||= identity();
    place(root, actor.at, [0, actor.turn || 0, 0], [actor.grow || 1, actor.grow || 1, actor.grow || 1]);
    figure.joints.forEach((joint, i) => {
        const state = live[i], sum = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
        const at = sum(joint.at, state.at), turn = sum(joint.turn, state.turn), parent = joint.parent < 0 ? root : live[joint.parent].matrix;
        if (!joint.free) {
            multiply(state.matrix, parent, place(step, at, turn, state.grow));
            return;
        }
        // Held things ride along with the hand but keep their own angle to the ground.
        multiply(state.matrix, root, place(step, [0, 0, 0], turn, state.grow));
        for (let k = 0; k < 3; k++) state.matrix[12 + k] = parent[k] * at[0] + parent[4 + k] * at[1] + parent[8 + k] * at[2] + parent[12 + k];
    });
    return live;
}

/** List every mesh to draw, with its place and tint at this moment. */
export function gather(scene, moment) {
    const items = [];
    for (const prop of scene.props) {
        if (!prop.matrix || prop.move) {
            prop.matrix ||= identity();
            const offset = prop.move?.(moment) || {};
            const at = offset.at || [0, 0, 0], turn = offset.turn || [0, 0, 0], grow = prop.grow || 1;
            place(prop.matrix, prop.at.map((n, i) => n + at[i]), (prop.turn || [0, 0, 0]).map((n, i) => n + turn[i]), [grow, grow, grow]);
            prop.shine = offset.tint;
        }
        items.push({ mesh: prop.mesh, matrix: prop.matrix, tint: prop.shine || prop.tint || plain, casts: prop.casts !== false, bedrock: prop.bedrock });
    }
    for (const actor of scene.cast) {
        const live = pose(actor, moment);
        actor.figure.joints.forEach((joint, i) => {
            if (joint.mesh && live[i].grow[1]) items.push({ mesh: joint.mesh, matrix: live[i].matrix, tint: live[i].tint || actor.tint || plain, casts: true });
        });
    }
    return items;
}

/** Find where the middle of an item's mesh sits in the world. */
const middleOf = ({ mesh: { centre: c }, matrix: m }) => [0, 1, 2].map(k => m[k] * c[0] + m[4 + k] * c[1] + m[8 + k] * c[2] + m[12 + k]);

/** Keep the items that could show in the picture, going by the sphere around each. */
export function inSight(items, lens) {
    // Each side of the picture is a plane, and whatever lies wholly beyond one of them is out of sight.
    const edges = [0, 1].flatMap(row => [1, -1].map(sign => [3, 7, 11, 15].map(k => lens[k] + sign * lens[k - 3 + row])));
    return items.filter(item => {
        const at = middleOf(item), { mesh, matrix: m } = item;
        const extent = mesh.radius * Math.max(...[0, 4, 8].map(k => Math.hypot(m[k], m[k + 1], m[k + 2])));
        return edges.every(([x, y, z, w]) => x * at[0] + y * at[1] + z * at[2] + w > -extent * Math.hypot(x, y, z));
    });
}

/** Create the renderer, or return null when the browser cannot provide WebGL2. */
export function createStage(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    let kit = equip(gl), targets = null, world = null, lost = false, still = false;
    let handle = 0, last = 0, time = 0, sharpness = 1, slow = 0, lag = 0, shake = 0;
    const wipe = { amount: 0, turn: 0, color: [0, 0, 0] };
    let sparks = [];
    const goal = { target: [0, 0, 0], yaw: 0, pitch: .2, tall: 60, shift: [0, 0] };
    const view = structuredClone(goal);
    const orbit = { yaw: 0, pitch: 0, speed: 0, held: false };
    const lean = { x: 0, y: 0, toX: 0, toY: 0 };
    const listeners = new Set();
    const lens = identity(), sunLens = identity(), scratch = identity(), motes = new Float32Array(moteLimit * 8);
    let pace = 3.2;

    /** List every solid thing in the world with its matrix and tint. */
    function drawItems(program, items, detailed) {
        for (const { mesh, matrix, tint } of items) {
            const ready = upload(gl, kit, mesh);
            gl.bindVertexArray(ready.array);
            gl.uniformMatrix4fv(program.at.uModel, false, matrix);
            if (detailed) gl.uniform4fv(program.at.uTint, tint);
            gl.drawElements(gl.TRIANGLES, ready.count, gl.UNSIGNED_INT, 0);
        }
    }

    /** Gather floating cubes from the world's own effects and any live sparks. */
    function drift(scene, moment) {
        let count = 0;
        const add = (x, y, z, size, color, glow = 0) => {
            if (count === moteLimit || size <= .01) return;
            motes.set([x, y, z, size, ((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, glow], count++ * 8);
        };
        for (const effect of scene.air || []) effect(moment, add);
        if (scene === world) for (const s of sparks) add(s.x, s.y, s.z, s.size * Math.min(1, s.life / s.span * 1.6), s.color, s.glow);
        return count;
    }

    /** Render one picture of a world. */
    function paint(scene, look, sight, target, moment, extras = {}) {
        const { solid, shadow, mote, sky, shrink, grow, finish } = kit;
        const aspect = target.width / target.height;
        const items = gather(scene, moment);
        const casters = items.filter(item => item.casts);
        // The diorama turns on a plate: its lights stay with the camera while it spins.
        const swing = scene.turntable ? look.yaw - scene.turntable.yaw : 0;
        const swung = v => {
            const c = Math.cos(swing), s = Math.sin(swing);
            return unit([v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s]);
        };
        const sunDir = swung(scene.sun.from), rimDir = swung(scene.rim.from);

        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.disable(gl.BLEND);
        gl.useProgram(shadow.program);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.5, 3);

        const centre = scene.sun.centre || [0, 12, 0], span = scene.sun.span || 50;
        const sunEye = centre.map((n, i) => n + sunDir[i] * 160);
        multiply(sunLens, parallel(span, 10, 320), gaze(sunEye, centre, Math.abs(sunDir[1]) > .99 ? [0, 0, 1] : [0, 1, 0]));
        gl.bindFramebuffer(gl.FRAMEBUFFER, kit.sunFrame);
        gl.viewport(0, 0, sunMapSize, sunMapSize);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(shadow.at.uLens, false, sunLens);
        drawItems(shadow, casters);

        const fire = scene.fire?.(moment) || null;
        if (fire) {
            gl.viewport(0, 0, fireMapSize, fireMapSize);
            const box = perspective(Math.PI / 2, 1, fireNear, fireFar);
            cubeFaces.forEach(([direction, up], i) => {
                if (i === 2 || i === 3) return; // Nothing stands above or below the fire.
                gl.bindFramebuffer(gl.FRAMEBUFFER, kit.fireFrames[i]);
                gl.clear(gl.DEPTH_BUFFER_BIT);
                multiply(scratch, box, gaze(fire.at, fire.at.map((n, k) => n + direction[k]), up));
                gl.uniformMatrix4fv(shadow.at.uLens, false, scratch);
                const facing = casters.filter(item => {
                    const { mesh, matrix } = item, p = middleOf(item).map((n, k) => n - fire.at[k]);
                    const reach = mesh.radius * Math.hypot(matrix[0], matrix[1], matrix[2]) * 1.42, ahead = dot(p, direction);
                    return ahead > -reach && p.every((n, k) => direction[k] || Math.abs(n) - ahead < reach);
                });
                drawItems(shadow, facing);
            });
        }
        gl.disable(gl.POLYGON_OFFSET_FILL);

        const { eye, reach } = lensOf(look, aspect, lens);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.raw);
        gl.viewport(0, 0, target.width, target.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        gl.useProgram(solid.program);
        const shared = program => {
            gl.uniformMatrix4fv(program.at.uLens, false, lens);
            gl.uniform3fv(program.at.uEye, eye);
            gl.uniform3fv(program.at.uSunDir, sunDir);
            gl.uniform3fv(program.at.uSunColor, scene.sun.color);
            gl.uniform3fv(program.at.uZenith, scene.ambient.sky);
            gl.uniform3fv(program.at.uNadir, scene.ambient.ground);
            gl.uniform3fv(program.at.uFogColor, scene.fog.color);
            gl.uniform3f(program.at.uFog, scene.fog.near + reach, scene.fog.far + reach, scene.fog.strength ?? 1);
        };
        shared(solid);
        const seen = inSight(items, lens);
        for (const item of seen) item.away = Math.hypot(...middleOf(item).map((n, k) => n - eye[k]));
        seen.sort((a, b) => a.away - b.away);
        gl.uniformMatrix4fv(solid.at.uSunLens, false, sunLens);
        gl.uniform1f(solid.at.uSunTexel, 1 / sunMapSize);
        gl.uniform3fv(solid.at.uRimDir, rimDir);
        gl.uniform3fv(solid.at.uRimColor, scene.rim.color);
        gl.uniform3fv(solid.at.uFireAt, fire ? fire.at : [0, 0, 0]);
        gl.uniform3fv(solid.at.uFireColor, fire ? fire.color : [0, 0, 0]);
        gl.uniform2f(solid.at.uFireRange, fireNear, fireFar);
        const lamps = (scene.lamps || []).slice(0, lampLimit);
        const lampAt = new Float32Array(lampLimit * 4).fill(1), lampColor = new Float32Array(lampLimit * 3);
        lamps.forEach((lamp, i) => {
            lampAt.set([...lamp.at, lamp.reach], i * 4);
            const pulse = lamp.pulse ? lamp.pulse(moment) : 1;
            lampColor.set(lamp.color.map(n => n * pulse), i * 3);
        });
        gl.uniform4fv(solid.at.uLampAt, lampAt);
        gl.uniform3fv(solid.at.uLampColor, lampColor);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, kit.sunMap);
        gl.uniform1i(solid.at.uSunMap, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, kit.fireMap);
        gl.uniform1i(solid.at.uFireMap, 1);
        drawItems(solid, seen, true);

        const count = drift(scene, moment);
        if (count) {
            gl.useProgram(mote.program);
            shared(mote);
            gl.uniform1f(mote.at.uTime, moment);
            gl.bindVertexArray(kit.cube);
            gl.bindBuffer(gl.ARRAY_BUFFER, kit.moteBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, motes, 0, count * 8);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count);
        }

        gl.depthFunc(gl.LEQUAL);
        gl.bindVertexArray(kit.screen);
        gl.useProgram(sky.program);
        const { top, mid, low, horizon, softness = .5, stars = 0, disc } = scene.sky;
        gl.uniform3fv(sky.at.uTop, top);
        gl.uniform3fv(sky.at.uMid, mid);
        gl.uniform3fv(sky.at.uLow, low);
        gl.uniform3f(sky.at.uLevels, horizon, softness, stars);
        const spot = disc ? [disc.x + look.shift[0] * .5 * (disc.follow ?? 0), disc.y, disc.size * (aspect < 1 ? .72 : 1), disc.halo] : [0, 0, 0, 0];
        gl.uniform4fv(sky.at.uDisc, spot);
        gl.uniform3fv(sky.at.uDiscColor, disc?.color || [0, 0, 0]);
        gl.uniform2f(sky.at.uSize, target.width, target.height);
        gl.uniform2f(sky.at.uDrift, sight.x, sight.y);
        gl.uniform1f(sky.at.uTime, moment);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.depthFunc(gl.LESS);

        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.raw);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.scene.frame);
        gl.blitFramebuffer(0, 0, target.width, target.height, 0, 0, target.width, target.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(kit.screen);
        gl.activeTexture(gl.TEXTURE0);
        const filter = (program, from, to, floor = 0) => {
            gl.useProgram(program.program);
            gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
            gl.viewport(0, 0, to.width, to.height);
            gl.bindTexture(gl.TEXTURE_2D, from.map);
            gl.uniform1i(program.at.uFrom, 0);
            const base = program === grow ? from : to;
            gl.uniform2f(program.at.uStep, .5 / base.width, .5 / base.height);
            if (program.at.uFloor) gl.uniform1f(program.at.uFloor, floor);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        filter(shrink, target.scene, target.half);
        filter(shrink, target.half, target.soft);
        filter(shrink, target.half, target.glow[0], .92);
        for (let i = 1; i < glowSteps; i++) filter(shrink, target.glow[i - 1], target.glow[i]);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        for (let i = glowSteps - 1; i > 0; i--) filter(grow, target.glow[i], target.glow[i - 1]);
        gl.disable(gl.BLEND);

        gl.useProgram(finish.program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, extras.frame || null);
        gl.viewport(0, 0, extras.width || canvas.width, extras.height || canvas.height);
        [target.scene, target.soft, target.glow[0]].forEach((picture, i) => {
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, picture.map);
        });
        gl.uniform1i(finish.at.uScene, 0);
        gl.uniform1i(finish.at.uSoft, 1);
        gl.uniform1i(finish.at.uGlow, 2);
        const tilt = scene.tilt || { centre: .45, clear: .3, fade: .35, strength: .8 };
        gl.uniform4f(finish.at.uTilt, tilt.centre + look.shift[1] * .5, tilt.clear, tilt.fade, extras.sharp ? 0 : tilt.strength);
        gl.uniform1f(finish.at.uBloom, scene.bloom ?? .5);
        gl.uniform1f(finish.at.uVignette, extras.vignette ?? scene.vignette ?? .4);
        gl.uniform1f(finish.at.uExposure, scene.exposure ?? 1);
        gl.uniform1f(finish.at.uWipe, extras.frame ? 0 : wipe.amount);
        gl.uniform3fv(finish.at.uWipeColor, wipe.color);
        gl.uniform1f(finish.at.uBlock, Math.max(28, canvas.clientWidth / 26) * canvas.width / Math.max(canvas.clientWidth, 1));
        gl.uniform2f(finish.at.uSize, extras.width || canvas.width, extras.height || canvas.height);
        gl.uniform1f(finish.at.uTime, moment);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindVertexArray(null);
    }

    function fit() {
        const ratio = Math.min(devicePixelRatio || 1, 1.75) * sharpness;
        const width = Math.max(2, Math.round(canvas.clientWidth * ratio)), height = Math.max(2, Math.round(canvas.clientHeight * ratio));
        if (targets?.width === width && targets.height === height) return;
        canvas.width = width;
        canvas.height = height;
        targets?.free();
        targets = allocate(gl, kit, width, height);
    }

    function advance(gap) {
        const ease = still ? 1 : 1 - Math.exp(-pace * gap);
        for (const key of ['yaw', 'pitch', 'tall']) view[key] += (goal[key] - view[key]) * ease;
        for (const key of ['target', 'shift']) goal[key].forEach((n, i) => { view[key][i] += (n - view[key][i]) * ease; });
        const settle = still ? 1 : 1 - Math.exp(-4 * gap);
        lean.x += (lean.toX - lean.x) * settle;
        lean.y += (lean.toY - lean.y) * settle;
        if (!orbit.held) {
            orbit.yaw += orbit.speed * gap;
            orbit.speed *= Math.exp(-2.6 * gap);
            orbit.pitch *= Math.exp(-1.2 * gap);
        }
        shake *= Math.exp(-7 * gap);
        sparks = sparks.filter(s => {
            s.life -= gap;
            s.x += s.dx * gap; s.y += s.dy * gap; s.z += s.dz * gap;
            s.dy -= s.pull * gap;
            s.dx *= 1 - .8 * gap; s.dz *= 1 - .8 * gap;
            return s.life > 0;
        });
        for (const actor of world.cast) actor.think?.(gap);
    }

    function current() {
        const swayed = world.sway ?? .05;
        return {
            target: view.target.map((n, i) => n + (shake > .01 ? Math.sin(time * 71 + i * 2.1) * shake : 0)),
            yaw: view.yaw + orbit.yaw + lean.x * swayed,
            pitch: Math.max(-.05, Math.min(1.2, view.pitch + orbit.pitch - lean.y * swayed * .5)),
            tall: view.tall, shift: view.shift
        };
    }

    function render() {
        fit();
        const swayed = world.sway ?? .05;
        paint(world, current(), { x: lean.x * swayed * .3, y: -lean.y * swayed * .15 }, targets, time);
        for (const listener of listeners) listener(time);
    }

    function loop(now) {
        handle = 0;
        if (lost || !world || document.hidden) return;
        const wait = last ? (now - last) / 1000 : .016, gap = Math.min(Math.max(wait, 0), .06);
        // Fast displays gain nothing from drawing a gently moving scene 144 times a second.
        if (wait < .0115 && !still) { handle = requestAnimationFrame(loop); return; }
        last = now;
        if (!still) time += gap;
        advance(gap);
        render();
        // Trade resolution for smoothness on slower graphics hardware.
        if (wait > .0235 && wait < .25) { slow++; lag += wait; } else if (slow) { lag -= lag / slow; slow--; }
        if (slow > 24 && sharpness > .5) {
            sharpness = Math.max(.5, sharpness * Math.min(.9, Math.max(.62, Math.sqrt(.0165 * slow / lag))));
            slow = lag = 0;
        }
        if (!still || wipe.amount > 0 || orbit.held) handle = requestAnimationFrame(loop);
    }

    function wake() {
        if (handle || !world || lost) return;
        last = 0;
        handle = requestAnimationFrame(loop);
    }

    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => {
        lost = false;
        targets = null;
        kit = equip(gl);
        wake();
    });
    document.addEventListener('visibilitychange', wake);
    new ResizeObserver(() => wake()).observe(canvas);

    const heading = () => { const turn = view.yaw + orbit.yaw; return turn - Math.round(turn / Math.PI / 2) * Math.PI * 2; };
    const jump = () => {
        for (const key of ['yaw', 'pitch', 'tall']) view[key] = goal[key];
        for (const key of ['target', 'shift']) view[key] = [...goal[key]];
    };

    /** Grow or shrink the wipe's cover from wherever it is. Resolves to false when another wipe takes over. */
    const slide = (to, span) => new Promise(done => {
        const from = wipe.amount, start = performance.now(), { turn } = wipe;
        const step = () => {
            if (turn !== wipe.turn) { done(false); return; }
            const part = still || document.hidden ? 1 : Math.min((performance.now() - start) / Math.max(span, 1), 1);
            wipe.amount = from + (to - from) * part;
            if (part < 1) requestAnimationFrame(step);
            else done(true);
        };
        wake();
        step();
    });

    return {
        get world() { return world; },
        get time() { return time; },
        get still() { return still; },
        /** Which way the camera currently faces, from -π to π. */
        get heading() { return heading(); },
        /** Replace the whole scene and cut straight to a view of it. */
        show(next, frame) {
            world = next;
            sparks = [];
            Object.assign(orbit, { yaw: 0, pitch: 0, speed: 0 });
            Object.assign(goal, structuredClone(frame));
            jump();
            wake();
        },
        /** Glide the camera to a new view. Higher speeds arrive sooner. */
        aim(frame, speed = 3.2) {
            Object.assign(goal, structuredClone(frame));
            pace = speed;
            wake();
        },
        /**
         * Cover the picture with blocks, swap what is behind them, then uncover it. A newer wipe takes over
         * from an unfinished one; the promise says whether this one ran to the end.
         */
        async wipe(color, swap, cover = 460, reveal = 620) {
            const turn = ++wipe.turn;
            if (still) { wipe.amount = 0; swap(); wake(); return true; }
            wipe.color = [(color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255];
            if (!await slide(1, cover * (1 - wipe.amount))) return false;
            // Let the fully covered frame reach the screen before the swap stalls it.
            await new Promise(done => setTimeout(done, 40));
            if (turn !== wipe.turn) return false;
            swap();
            return slide(0, reveal);
        },
        /** Call off a wipe that has not swapped anything yet, and clear the picture again. */
        unwipe() {
            wipe.turn++;
            if (wipe.amount) slide(0, 420 * wipe.amount);
        },
        /** Throw a handful of glowing cubes. */
        burst({ at, colors, count = 24, speed = 16, size = .9, pull = 26, span = .9, glow = 2, lift = .6 }) {
            if (still) return;
            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2, rise = Math.random() * lift + .1, push = speed * (.35 + Math.random() * .65);
                const life = span * (.5 + Math.random() * .5);
                sparks.push({
                    x: at[0], y: at[1], z: at[2], dx: Math.cos(angle) * push * (1 - rise * .5), dy: push * rise * 1.6, dz: Math.sin(angle) * push * (1 - rise * .5),
                    size: size * (.5 + Math.random() * .7), pull, life, span: life, glow, color: colors[i % colors.length]
                });
            }
        },
        shake(amount) { if (!still) shake = Math.max(shake, amount); },
        /** Turn the diorama directly, for dragging. */
        orbit(yaw, pitch, held) {
            orbit.held = held;
            orbit.yaw += yaw;
            orbit.pitch = Math.max(-.35, Math.min(.6, orbit.pitch + pitch));
            if (still) orbit.speed = 0;
            wake();
        },
        /** Let go of a drag with some momentum. */
        fling(speed) {
            orbit.held = false;
            orbit.speed = still ? 0 : speed;
            wake();
        },
        /** Swing back round to the front by the shortest way. */
        face() {
            view.yaw = heading();
            Object.assign(orbit, { yaw: 0, speed: 0 });
            wake();
        },
        lean(x, y) { lean.toX = still ? 0 : x; lean.toY = still ? 0 : y; },
        freeze(value) {
            still = value;
            if (still) { Object.assign(lean, { x: 0, y: 0, toX: 0, toY: 0 }); sparks = []; wipe.amount = 0; jump(); }
            wake();
        },
        redraw: wake,
        listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        /** Find where a world position lands on the page, in CSS pixels. */
        project(at) { return projectWith(lens, at, canvas.clientWidth, canvas.clientHeight); },
        /** Render any world to a separate canvas, for cards and item icons. */
        snapshot(scene, frame, width, height, { moment = 1.2, ...extras } = {}) {
            const target = allocate(gl, kit, width, height), output = target.picture(width, height, gl.RGBA8);
            const keep = new Float32Array(lens);
            paint(scene, { shift: [0, 0], ...frame }, { x: 0, y: 0 }, target, moment, { ...extras, frame: output.frame, width, height });
            lens.set(keep);
            const pixels = new Uint8ClampedArray(width * height * 4);
            gl.bindFramebuffer(gl.FRAMEBUFFER, output.frame);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            target.free();
            // WebGL rows run bottom to top.
            const upright = new Uint8ClampedArray(pixels.length), row = width * 4;
            for (let y = 0; y < height; y++) upright.set(pixels.subarray(y * row, (y + 1) * row), (height - 1 - y) * row);
            const picture = document.createElement('canvas');
            picture.width = width;
            picture.height = height;
            picture.getContext('2d').putImageData(new ImageData(upright, width, height), 0, 0);
            wake();
            return picture;
        }
    };
}
