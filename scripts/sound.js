const cues = {
    enable: [330, 495], summon: [196, 294, 392], ready: [392, 494, 587],
    unseal: [294, 440, 554, 660], page: [440, 554], copy: [523, 784], error: [294, 220]
};
let context, bus, enabled = false;

/** Enable optional feedback. Sound is unlocked by a user gesture. */
export function setSoundEnabled(value) {
    enabled = value;
    if (!enabled && bus) bus.gain.setTargetAtTime(0, context.currentTime, .012);
}

/** Prepare the synthesizer inside a trusted interaction. */
export function unlockSound() {
    if (!enabled) return;
    try {
        if (!context) {
            const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
            if (!Audio) return;
            context = new Audio();
            bus = context.createGain();
            bus.connect(context.destination);
        }
        bus.gain.setTargetAtTime(.09, context.currentTime, .012);
        if (context.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Browsers may disable audio output. */ }
}

/** Play a short enveloped UI motif with optional class-specific pitch. */
export function playCue(name, transpose = 0) {
    if (!enabled || !context || context.state !== 'running') return;
    const notes = cues[name];
    notes.forEach((frequency, index) => {
        const oscillator = context.createOscillator(), envelope = context.createGain();
        const start = context.currentTime + index * .068;
        oscillator.type = name === 'unseal' || name === 'summon' ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency * 2 ** (transpose / 12);
        envelope.gain.setValueAtTime(.001, start);
        envelope.gain.exponentialRampToValueAtTime(.7, start + .016);
        envelope.gain.exponentialRampToValueAtTime(.001, start + .24);
        oscillator.connect(envelope).connect(bus);
        oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
        oscillator.start(start);
        oscillator.stop(start + .25);
    });
}
