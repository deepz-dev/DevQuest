import { hairs, liveries, ranks, sculptHero, skins } from './heroes.js';
import { buildCamp, buildRealm } from './realms.js';
import { createSketch } from './sketch.js';
import { createStage } from './stage.js';

export const classOrder = ['mage', 'warrior', 'shaman', 'knight', 'paladin', 'wanderer'];

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const pause = time => new Promise(done => setTimeout(done, time));
const breathe = () => new Promise(done => { const { port1, port2 } = new MessageChannel(); port1.onmessage = done; port2.postMessage(0); });

/** Two ways to sit round a fire: a wide arc, and a ring for narrow screens. Each spot is x, z and turn. */
const formations = {
    arc: { spots: [[-82, 10, .75], [-50, -12, .5], [-19, -27, .12], [19, -27, -.12], [52, -12, -.45], [84, 10, -.7]], wide: 210, tall: 76, centre: [1, 25, 0], pitch: .16 },
    ring: { spots: [[-39, 2, .5], [-23, 60, .25], [-20, -48, .1], [22, -48, -.1], [27, 60, -.25], [43, 0, -.45]], wide: 116, tall: 124, centre: [1, 16, 4], pitch: .48 }
};
/** How much of a realm to show: all of it beside the sheet, closer in on a card or a small screen. */
const compact = rect => rect.width < 620 || rect.height < 380;
const realmBox = { wide: 77, tall: 75, centre: [0, 24, 0], pitch: .2 };
const cardBox = { wide: 62, tall: 59, centre: [0, 24, 0], pitch: .16 };
const campLooks = { mage: [1, 1], warrior: [2, 6], shaman: [3, 0], knight: [0, 0], paladin: [4, 0], wanderer: [0, 3] };

/** Run everything three-dimensional: the campfire, the realms and the heroes in them. */
export function createWorld(canvas, { onStrike = () => {} } = {}) {
    let stage = null;
    try { stage = createStage(canvas); } catch { /* Fall through to the plain canvas. */ }
    if (!stage) {
        // A canvas keeps its first context for life, so the fallback needs a fresh one.
        const spare = canvas.cloneNode();
        canvas.replaceWith(spare);
        canvas = spare;
        stage = createSketch(canvas);
    }
    const pointer = { x: 0, y: 0, at: -1e9 }, usual = new Map(), cast = {};
    let camp = null, hero = null, home = null, spot = null, area = null, formation = 'arc', hovered = null, chosen = null, notice = null;

    function strike(actor) {
        const { figure, turn } = actor, [x, y, z] = figure.strike, c = Math.cos(turn), s = Math.sin(turn);
        const at = [actor.at[0] + x * c + z * s, actor.at[1] + y, actor.at[2] + z * c - x * s];
        stage.burst({ at, colors: figure.spark, count: figure.heavy ? 54 : 40, speed: figure.heavy ? 30 : 22, size: 1.1, span: 1.1 });
        if (figure.heavy) stage.shake(1.5);
        onStrike(actor.key);
    }

    /** Where a hero looks: at a point of interest, at the pointer, or idly around. */
    function interest(actor) {
        const away = Math.atan2(Math.sin(stage.heading - actor.turn), Math.cos(stage.heading - actor.turn));
        const other = actor !== chosen && actor !== hero && chosen;
        if (other) {
            const turn = Math.atan2(other.at[0] - actor.at[0], other.at[2] - actor.at[2]) - actor.turn;
            return [clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1.05, 1.05), 0];
        }
        const target = notice && notice.until > performance.now() ? notice : performance.now() - pointer.at < 4000 ? pointer : null;
        if (target && Math.abs(away) < 1.7) {
            const eyes = stage.project([actor.at[0], actor.at[1] + actor.figure.height * .72, actor.at[2]]);
            const reach = Math.min(innerWidth, 900);
            return [clamp(away * .55 + (target.x - eyes.x) / reach * 1.7, -.85, .85), clamp((target.y - eyes.y) / reach * 1.1, -.34, .34)];
        }
        if (actor === chosen || actor === hero) return [clamp(away, -.8, .8), 0];
        return [Math.sin(stage.time * .23 + actor.phase * 2) * .38, Math.sin(stage.time * .31 + actor.phase) * .06];
    }

    function think(actor, gap) {
        const { mood, goal } = actor, ease = stage.still ? 1 : 1 - Math.exp(-5 * gap);
        const far = Math.hypot(goal.at[0] - actor.at[0], goal.at[2] - actor.at[2]);
        actor.at[0] += (goal.at[0] - actor.at[0]) * ease;
        actor.at[2] += (goal.at[2] - actor.at[2]) * ease;
        actor.at[1] = goal.at[1] + (stage.still ? 0 : Math.abs(Math.sin(stage.time * 11)) * Math.min(1, far / 8) * 2.4);
        actor.turn += (goal.turn - actor.turn) * ease;
        const [yaw, pitch] = interest(actor);
        mood.look[0] += (yaw - mood.look[0]) * ease;
        mood.look[1] += (pitch - mood.look[1]) * ease;
        mood.shake = Math.max(0, mood.shake - gap * .75);
        if (!actor.playing || stage.still) return;
        mood.act += gap / 1.35;
        if (!actor.struck && mood.act > .43) { actor.struck = true; strike(actor); }
        if (mood.act >= 1) { mood.act = 0; actor.playing = false; }
    }

    function makeActor(key, look, at, turn = 0, phase = 0) {
        const actor = { key, figure: sculptHero(key, look), at: [...at], turn, phase, mood: { look: [0, 0], act: 0, shake: 0 }, goal: { at: [...at], turn } };
        actor.think = gap => think(actor, gap);
        return actor;
    }

    /** Swap a figure for another cut of the same class. */
    function wear(actor, figure) {
        actor.figure = figure;
        actor.live = actor.byName = null;
        stage.redraw();
    }

    /** Aim the camera so a box of world units fills a rectangle of the page. */
    function frame(rect, { wide, tall, centre, pitch }, yaw = 0) {
        const width = Math.max(innerWidth, 1), height = Math.max(innerHeight, 1);
        return {
            target: [...centre], yaw, pitch,
            tall: height / Math.max(Math.min(rect.width / wide, rect.height / tall), .01),
            shift: [(rect.left + rect.width / 2) / width * 2 - 1, 1 - (rect.top + rect.height / 2) / height * 2]
        };
    }

    /** Pick whichever formation shows the heroes larger in the space they are given. */
    function settle(rect) {
        const room = ({ wide, tall }) => Math.min(rect.width / wide, rect.height / tall);
        formation = rect.width >= 560 && room(formations.arc) >= room(formations.ring) * .8 ? 'arc' : 'ring';
        classOrder.forEach((key, i) => {
            const actor = cast[key], [x, z, turn] = formations[formation].spots[i];
            if (!actor || actor === chosen) return;
            actor.goal = { at: [x, 0, z], turn };
        });
        return frame(rect, formations[formation]);
    }

    async function pitchCamp() {
        camp = buildCamp();
        for (const [i, key] of classOrder.entries()) {
            await breathe();
            const [skin, hair] = campLooks[key], [x, z, turn] = formations[formation].spots[i];
            const actor = cast[key] = makeActor(key, { skin: skins[skin], hair: hairs[hair], style: 0, livery: liveries[key][0], rank: ranks[3] }, [x, 0, z], turn, i * 1.7);
            usual.set(key, actor.figure);
            camp.cast.push(actor);
        }
    }
    const ready = pitchCamp();

    /** Send everyone back to their usual place, looks and light. */
    function rest() {
        chosen = hovered = null;
        Object.assign(camp, { heat: 1, warmth: 1, tint: null });
        for (const key of classOrder) {
            if (cast[key].figure !== usual.get(key)) wear(cast[key], usual.get(key));
            Object.assign(cast[key].mood, { act: 0, shake: 0 });
            cast[key].playing = false;
            cast[key].tint = null;
        }
    }

    /** Ease a value of the camp over time, or set it at once when motion is off. */
    function ease(name, to, span) {
        const from = camp[name], start = performance.now(), scene = camp;
        if (stage.still) { camp[name] = to; stage.redraw(); return; }
        const token = scene['easing ' + name] = {};
        const step = () => {
            if (scene['easing ' + name] !== token) return;
            const part = Math.min((performance.now() - start) / span, 1);
            scene[name] = from + (to - from) * (1 - (1 - part) ** 2);
            if (part < 1) requestAnimationFrame(step);
        };
        step();
    }

    const world = {
        ready,
        get canvas() { return canvas; },
        get still() { return stage.still; },
        /** 'camp', 'realm', or null before the first scene. */
        get place() { return spot; },
        listen: listener => stage.listen(listener),

        /**
         * Show the campfire. `rect` runs once the scene is hidden: it may change the page, and returns the
         * space the heroes should fill. A `color` covers the change when leaving a realm.
         */
        async openCamp(rect, { color = null, entrance = false } = {}) {
            await ready;
            const arrive = () => {
                rest();
                hero = null;
                spot = 'camp';
                area = rect();
                const view = settle(area);
                for (const actor of camp.cast) { actor.at = [...actor.goal.at]; actor.turn = actor.goal.turn; }
                if (entrance && !stage.still) {
                    // Open on moonlit silhouettes, then light the fire.
                    camp.heat = .02;
                    camp.warmth = .02;
                    stage.show(camp, { ...view, tall: view.tall * 1.32, pitch: view.pitch + .13, yaw: .16 });
                    stage.aim(view, 1.5);
                    setTimeout(() => {
                        if (spot !== 'camp') return;
                        ease('heat', 1, 900);
                        ease('warmth', 1, 700);
                        stage.burst({ at: [0, 6, 0], colors: [0xffe08a, 0xff9a3c, 0xff6a2a], count: 60, speed: 26, size: 1.2, span: 1.4, pull: 14, glow: 2.4, lift: 1 });
                    }, 620);
                } else stage.show(camp, view);
            };
            if (color !== null) return stage.wipe(color, arrive);
            arrive();
            return true;
        },

        /** Reframe the current scene when the page around it changes shape. */
        fit(rect) {
            area = rect;
            if (spot === 'camp' && !chosen) stage.aim(settle(rect));
            if (spot === 'realm') stage.aim(frame(rect, compact(rect) ? cardBox : realmBox), 6);
        },

        /** Lean in while a profile loads: a hotter fire and everyone watching it. */
        summon(rect) {
            area = rect;
            const view = settle(rect);
            stage.aim({ ...view, tall: view.tall * .86, target: [view.target[0], view.target[1] - 1, view.target[2]] }, 2);
            ease('heat', 1.45, 500);
            ease('warmth', 1.25, 500);
            notice = null;
        },

        /** Feed the fire, for a key press or a finished download. */
        feed(count = 5, colors = [0x39d353, 0x26a641, 0xffc24d]) {
            if (spot === 'camp') stage.burst({ at: [0, 12, 0], colors, count, speed: 9, size: 1.15, span: 1.5, pull: -7, glow: 1.6, lift: 1 });
        },

        /** Everyone glances at a point on the page for a moment. */
        glance(x, y, time = 1600) { notice = { x, y, until: performance.now() + time }; },

        /** Show a problem: the fire drops, and heroes shake their heads when nobody by that name exists. */
        fail(kind) {
            if (spot !== 'camp') return;
            const low = { offline: .1, limit: .42, service: .5, empty: .7, missing: .85 }[kind] ?? .6;
            ease('heat', low, 600);
            ease('warmth', Math.max(.22, low), 600);
            stage.aim(settle(area), 2.4);
            if (kind === 'missing' && !stage.still) for (const actor of camp.cast) actor.mood.shake = 1;
        },

        /** Return the fire and camera to normal, and stay here if a realm was about to open. */
        calm(rect) {
            stage.unwipe();
            rest();
            area = rect;
            ease('heat', 1, 500);
            ease('warmth', 1, 500);
            stage.aim(settle(rect), 2.4);
        },

        /** The matching hero steps forward and becomes this person's own version. */
        async choose(key, look, rect, skip) {
            const actor = cast[key];
            chosen = actor;
            area = rect;
            const arc = formation === 'arc', front = arc ? [actor.goal.at[0] * .34, 0, 40] : [0, 0, 82];
            // In a ring two heroes sit nearest the viewer, so they move aside.
            if (!arc) for (const { goal } of camp.cast) if (goal.at[2] > 40) goal.at = [goal.at[0] * 1.5, 0, 40];
            actor.goal = { at: front, turn: 0 };
            camp.tint = look.livery.glow;
            ease('heat', 1.7, 300);
            stage.aim(frame(area, arc
                ? { wide: 120, tall: 82, centre: [front[0] * .8, 25, 24], pitch: .12 }
                : { wide: 66, tall: 84, centre: [0, 26, 76], pitch: .32 }), 3.4);
            if (stage.still) { wear(actor, sculptHero(key, look)); return; }
            await Promise.race([pause(430), skip]);
            if (chosen !== actor) return;
            stage.burst({ at: [actor.at[0], 26, actor.at[2] + 4], colors: actor.figure.spark, count: 70, speed: 26, size: 1.3, span: 1.1, pull: 8, lift: .9 });
            wear(actor, sculptHero(key, look));
            actor.playing = true;
            actor.struck = false;
            await Promise.race([pause(1450), skip]);
        },

        /** Move into a hero's own realm. The realm is built while blocks cover the picture. */
        enterRealm({ classKey, look, levels }, rect) {
            return stage.wipe(look.livery.cloth, () => {
                const realm = buildRealm(classKey, look, levels);
                home = { levels, livery: look.livery };
                hero = makeActor(classKey, look, [0, 1, 0]);
                realm.cast.push(hero);
                chosen = null;
                spot = 'realm';
                area = rect();
                stage.show(realm, frame(area, compact(area) ? cardBox : realmBox));
            });
        },

        /** Play a signature move: the hero in a realm, or one of the six at the fire. */
        perform(key) {
            const actor = spot === 'realm' ? hero : cast[key];
            if (!actor || actor.playing) return;
            actor.struck = false;
            if (!stage.still) { actor.mood.act = 0; actor.playing = true; return; }
            // Without motion, hold the pose at its height for a moment instead.
            actor.mood.act = .36;
            onStrike(actor.key);
            stage.redraw();
            setTimeout(() => { actor.mood.act = 0; stage.redraw(); }, 1100);
        },

        /** Light one hero at the fire, as when choosing a character. */
        point(key) {
            if (spot !== 'camp' || chosen || hovered === key) return;
            hovered = key;
            classOrder.forEach((name, i) => {
                const actor = cast[name], [x, z, turn] = formations[formation].spots[i], active = name === key;
                actor.tint = !key || active ? null : [.62, .66, .78, 1.1];
                actor.goal = { at: active ? [x * .94, 0, z + 7] : [x, 0, z], turn: active ? turn * .35 : turn };
            });
            stage.redraw();
        },

        /** Give the hero in the realm a different look. The banners, roofs and lights wear the same dye. */
        restyle(look) {
            if (!hero) return;
            wear(hero, sculptHero(hero.key, look));
            if (look.livery !== home.livery) {
                home.livery = look.livery;
                Object.assign(stage.world, buildRealm(hero.key, look, home.levels), { cast: [hero] });
            }
            // The sparks start behind the hero, so the new look stays in plain view.
            stage.burst({ at: [0, 28, -9], colors: hero.figure.spark, count: 30, speed: 24, size: 1, span: .8, pull: 10 });
        },

        turn(yaw, pitch, held) { if (spot === 'realm') stage.orbit(yaw, pitch, held); },
        release(speed) { stage.fling(speed); },
        face() { stage.face(); },
        freeze(value) {
            stage.freeze(value);
            if (value && camp) { for (const actor of camp.cast) actor.playing = false; if (hero) hero.playing = false; }
        },

        /** Follow the pointer with the camera and the heroes' eyes. */
        follow(x, y) {
            Object.assign(pointer, { x, y, at: performance.now() });
            stage.lean(x / innerWidth * 2 - 1, y / innerHeight * 2 - 1);
        },

        /** Page rectangles around each hero at the fire, for their name tags and hit areas. */
        figures() {
            if (spot !== 'camp') return [];
            return classOrder.map(key => {
                const { at, figure } = cast[key], foot = stage.project([at[0], 0, at[2] + 8]), top = stage.project([at[0], figure.height + 6, at[2]]);
                return { key, x: foot.x, foot: foot.y, top: top.y, wide: foot.scale * 31, near: at[2] };
            });
        },

        /** Render a piece of the current hero's equipment on its own. */
        icon(gear, size, color) {
            const parts = hero.figure.joints.filter(joint => gear.joints.includes(joint.name));
            const spots = parts.map((joint, i) => i ? joint.at : [0, 0, 0]);
            const bounds = turn => {
                const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], c = Math.cos(turn), s = Math.sin(turn);
                parts.forEach(({ mesh }, i) => {
                    for (let corner = 0; corner < 8; corner++) {
                        const [x, y, z] = [0, 1, 2].map(k => (corner >> k & 1 ? mesh.high[k] : mesh.low[k]) + spots[i][k]);
                        [x * c - y * s, x * s + y * c, z].forEach((n, k) => { low[k] = Math.min(low[k], n); high[k] = Math.max(high[k], n); });
                    }
                });
                return { low, high };
            };
            // Long weapons lie across the tile, so they can be drawn larger.
            const upright = bounds(0), lean = upright.high[1] - upright.low[1] > 1.7 * (upright.high[0] - upright.low[0]) ? -.8 : 0;
            const { low, high } = bounds(lean);
            const props = parts.map(({ mesh }, i) => {
                const [x, y, z] = spots[i];
                return { mesh, at: [x * Math.cos(lean) - y * Math.sin(lean), x * Math.sin(lean) + y * Math.cos(lean), z], turn: [0, 0, lean] };
            });
            const flat = [color >> 16 & 255, color >> 8 & 255, color & 255].map(n => (n / 255) ** 2.2);
            const scene = {
                sky: { top: flat, mid: flat, low: flat, horizon: .5 }, sun: { from: [-.5, .7, .7], color: [2.1, 2, 1.85], span: 40, centre: low.map((n, k) => (n + high[k]) / 2) },
                ambient: { sky: [.6, .62, .7], ground: [.34, .32, .36] }, rim: { from: [.7, .3, -.6], color: [.5, .55, .7] },
                fog: { color: flat, near: 900, far: 1000 }, bloom: .16, vignette: 0, props, cast: []
            };
            const wide = Math.hypot(high[0] - low[0], high[2] - low[2]);
            return stage.snapshot(scene, { target: scene.sun.centre, yaw: -.5, pitch: .22, tall: Math.max(wide, high[1] - low[1]) * (lean ? .92 : 1.16) }, size, size, { sharp: true });
        },

        /** Render the current realm for a share card. */
        portrait(width, height, rect) {
            const yaw = clamp(stage.heading, -.9, .9), scale = Math.min(rect.width / cardBox.wide, rect.height / cardBox.tall);
            const act = hero.mood.act, look = hero.mood.look;
            Object.assign(hero.mood, { act: 0, look: [clamp(yaw, -.6, .6), 0] });
            const picture = stage.snapshot(stage.world, {
                target: [...cardBox.centre], yaw, pitch: cardBox.pitch, tall: height / scale,
                shift: [(rect.left + rect.width / 2) / width * 2 - 1, 1 - (rect.top + rect.height / 2) / height * 2]
            }, width, height, { sharp: true, vignette: .12 });
            Object.assign(hero.mood, { act, look });
            return picture;
        }
    };
    return world;
}
