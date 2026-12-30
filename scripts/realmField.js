const turn = Math.PI * 2;

/** Build the normalized motes for a seeded particle field. */
export function makeMotes(seed, count) {
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    return Array.from({ length: count }, () => ({
        x: random(), y: random(), phase: turn * random(), depth: .35 + random() * .65
    }));
}

/** Paint layered aether currents and motes. All coordinates are in logical pixels. */
export function drawRealm(ctx, width, height, time, motes, pointer, hue, gathering) {
    ctx.clearRect(0, 0, width, height);
    const drift = time * .22;
    const baseline = height * .55;
    for (let band = 0; band < 3; band++) {
        const color = (hue + band * 22) % 360;
        for (let strand = 0; strand < 7; strand++) {
            ctx.beginPath();
            for (let i = 0; i <= 56; i++) {
                const u = i / 56, x = u * width;
                const wave = Math.sin(u * 6 + drift + band * .7);
                const ripple = Math.cos(u * 10 - drift * .8 + strand * .09);
                const envelope = .45 + .55 * u;
                const reach = Math.exp(-((u - pointer.x) ** 2) * 13);
                const bend = (pointer.y - .5) * height * .23 * reach;
                const y = baseline + height * envelope * (.17 * wave + .075 * ripple)
                    + (band - 1) * height * .10 + (strand - 3) * (3 + 2 * wave) + bend;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.lineWidth = strand === 3 ? 8 : 1;
            ctx.strokeStyle = `hsla(${color}, 85%, 72%, ${strand === 3 ? .021 : .08})`;
            ctx.stroke();
        }
    }
    for (const mote of motes) {
        const t = time * mote.depth;
        let x = ((mote.x + t * .011) % 1) * width;
        let y = ((mote.y + 1 - (t * .018) % 1) % 1) * height;
        x += Math.sin(t * .65 + mote.phase) * 20;
        y += Math.cos(t * .48 + mote.phase) * 13;
        if (gathering) {
            const angle = mote.phase + t * .62;
            const radius = (1 - (mote.y + t * .13) % 1) * Math.min(width, height) * .6;
            x = width * .5 + Math.cos(angle) * radius;
            y = height * .48 + Math.sin(angle) * radius * .68;
        } else {
            const dx = pointer.x * width - x, dy = pointer.y * height - y;
            const pull = Math.max(0, 1 - Math.hypot(dx, dy) / 170) * .35;
            x += dx * pull;
            y += dy * pull;
        }
        const alpha = .27 + .45 * (.5 + .5 * Math.sin(t + mote.phase));
        const radius = .5 + mote.depth * 1.35;
        ctx.fillStyle = `hsla(${hue + mote.depth * 50}, 88%, 84%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, turn);
        ctx.fill();
        if (mote.depth > .92) {
            ctx.fillRect(x - radius * 2.8, y - .4, radius * 5.6, .8);
            ctx.fillRect(x - .4, y - radius * 2.8, .8, radius * 5.6);
        }
    }
}
