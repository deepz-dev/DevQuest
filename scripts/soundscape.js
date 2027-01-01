const cues = {
    enable: [330, 495], tap: [440], step: [523], page: [440, 554], copy: [523, 784], error: [294, 220],
    summon: [196, 294, 392], reveal: [262, 330, 392, 523, 659], arrive: [392, 494, 587]
};
/** Each realm hums on its own note, with wind filtered to suit the place. */
const beds = {
    camp: { wind: 340, width: .5, level: .5, hum: 0 }, mage: { wind: 900, width: .8, level: .12, hum: 196 }, warrior: { wind: 130, width: .5, level: .8, hum: 73.4 },
    knight: { wind: 760, width: 2.4, level: .34, hum: 146.8 }, shaman: { wind: 480, width: 1, level: .16, hum: 110 }, paladin: { wind: 620, width: .8, level: .2, hum: 174.6 }, wanderer: { wind: 420, width: 1.4, level: .3, hum: 130.8 }
};
let context, master, hiss, bed = null, enabled = false, place = 'camp', crackle = 0;

/** Play one shaped note. */
function note(frequency, start, length, { type = 'sine', level = .5, slide = 1 } = {}) {
    const voice = context.createOscillator(), shape = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(frequency, start);
    if (slide !== 1) voice.frequency.exponentialRampToValueAtTime(frequency * slide, start + length);
    shape.gain.setValueAtTime(.0001, start);
    shape.gain.exponentialRampToValueAtTime(level, start + .012);
    shape.gain.exponentialRampToValueAtTime(.0001, start + length);
    voice.connect(shape).connect(master);
    voice.start(start);
    voice.stop(start + length + .02);
}

/** Play a burst of filtered noise. */
function rush(frequency, start, length, { type = 'bandpass', width = 1, level = .5, slide = 1 } = {}) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), shape = context.createGain();
    source.buffer = hiss;
    filter.type = type;
    filter.Q.value = width;
    filter.frequency.setValueAtTime(frequency, start);
    if (slide !== 1) filter.frequency.exponentialRampToValueAtTime(frequency * slide, start + length);
    shape.gain.setValueAtTime(level, start);
    shape.gain.exponentialRampToValueAtTime(.0001, start + length);
    source.connect(filter).connect(shape).connect(master);
    source.start(start, Math.random());
    source.stop(start + length + .02);
}

const strikes = {
    mage: t => [784, 988, 1175, 1568, 1976].forEach((n, i) => note(n, t + i * .055, .4, { type: 'triangle', level: .26 })),
    warrior: t => { note(150, t, .55, { level: 1, slide: .28 }); rush(300, t, .5, { type: 'lowpass', level: .9, slide: .3 }); rush(3200, t, .09, { level: .4 }); },
    knight: t => [523, 1319, 2217, 3136].forEach((n, i) => note(n, t, .8 - i * .14, { type: i ? 'sine' : 'square', level: .2 - i * .035 })),
    shaman: t => { for (let i = 0; i < 9; i++) rush(5200, t + i * .06, .045, { width: 3, level: .22 + (i % 3 === 0 ? .2 : 0) }); note(220, t, 1.1, { type: 'triangle', level: .34, slide: 1.5 }); },
    paladin: t => [262, 330, 392, 523].forEach((n, i) => note(n, t + i * .03, 1.2, { type: 'triangle', level: .26 })),
    wanderer: t => [[659, 0], [784, .13], [988, .26], [784, .42]].forEach(([n, at]) => note(n, t + at, .28, { level: .34, slide: 1.02 }))
};

function stopBed() {
    clearTimeout(crackle);
    if (!bed) return;
    const old = bed;
    bed = null;
    old.gain.gain.setTargetAtTime(0, context.currentTime, .3);
    setTimeout(() => { for (const source of old.sources) source.stop(); old.gain.disconnect(); }, 1600);
}

function startBed() {
    stopBed();
    if (!enabled || !context || context.state !== 'running') return;
    const { wind, width, level, hum } = beds[place] || beds.camp, gain = context.createGain(), sources = [];
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, context.currentTime, .9);
    gain.connect(master);
    const air = context.createBufferSource(), filter = context.createBiquadFilter(), swell = context.createGain(), drift = context.createOscillator(), depth = context.createGain();
    air.buffer = hiss;
    air.loop = true;
    filter.type = place === 'camp' || place === 'warrior' ? 'lowpass' : 'bandpass';
    filter.frequency.value = wind;
    filter.Q.value = width;
    swell.gain.value = level;
    drift.frequency.value = .11;
    depth.gain.value = level * .45;
    drift.connect(depth).connect(swell.gain);
    air.connect(filter).connect(swell).connect(gain);
    sources.push(air, drift);
    for (const [ratio, volume] of hum ? [[1, .075], [1.5, .04], [2.005, .025]] : []) {
        const voice = context.createOscillator(), quiet = context.createGain();
        voice.type = 'triangle';
        voice.frequency.value = hum * ratio;
        quiet.gain.value = volume;
        voice.connect(quiet).connect(gain);
        sources.push(voice);
    }
    for (const source of sources) source.start();
    bed = { gain, sources };
    if (place === 'camp' || place === 'warrior') {
        const pop = () => {
            if (context.state === 'running') rush(1500 + Math.random() * 3200, context.currentTime, .012 + Math.random() * .035, { width: 1.4, level: .12 + Math.random() ** 3 * .7 });
            crackle = setTimeout(pop, 50 + Math.random() ** 2 * 520);
        };
        pop();
    }
}

/** Turn all sound on or off. It stays silent until the visitor interacts with the page. */
export function setSoundEnabled(value) {
    enabled = value;
    if (!context) return;
    master.gain.setTargetAtTime(enabled ? .16 : 0, context.currentTime, .03);
    if (enabled) startBed(); else stopBed();
}

/** Prepare the synthesizer inside a trusted interaction. */
export function unlockSound() {
    if (!enabled || context?.state === 'running') return;
    try {
        if (!context) {
            const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
            if (!Audio) return;
            context = new Audio();
            master = context.createGain();
            master.gain.value = .16;
            master.connect(context.destination);
            hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
            const samples = hiss.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        context.resume().then(() => { if (enabled && !bed) startBed(); }, () => {});
    } catch { /* Browsers may disable audio output. */ }
}

const audible = () => enabled && context?.state === 'running';

export function playCue(name) {
    if (audible()) cues[name].forEach((frequency, i) => note(frequency, context.currentTime + i * .068, .26, { type: 'triangle', level: .42 }));
}

/** Play a class's signature move. */
export function playStrike(classKey) {
    if (audible()) strikes[classKey]?.(context.currentTime);
}

/** Change the background sound to suit a place: 'camp' or a class key. */
export function setAmbience(name) {
    if (name === place) return;
    place = name;
    if (audible()) startBed();
}

// Leave no fire crackling in a background tab.
document.addEventListener('visibilitychange', () => {
    if (!context || !enabled) return;
    if (document.hidden) context.suspend().catch(() => {}); else context.resume().catch(() => {});
});
