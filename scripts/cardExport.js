import { activityColors } from './realms.js';
import { attributes, hex, titleOf } from './sheet.js';

const width = 1080, height = 1350, edge = 64, floor = 906, tile = width / 49;
const display = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif', body = '"Space Grotesk", system-ui, sans-serif';

/** The deployed address, taken from the page's own share metadata. */
const home = () => {
    const { host, pathname } = new URL(document.querySelector('meta[property="og:image"]').content);
    return host + pathname.replace(/\/styles\/.*$/, '');
};

/** Draw a character as a 1080 by 1350 picture and return it as a PNG blob. */
export async function drawCard(world, { user, stats, info, days }) {
    await Promise.all([`800 90px ${display}`, `600 30px ${body}`, `500 30px ${body}`].map(font => document.fonts.load(font)));
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), theme = getComputedStyle(document.body);
    const color = name => theme.getPropertyValue(name).trim();
    canvas.width = width;
    canvas.height = height;
    const write = (text, x, y, font, fill, align = 'left') => {
        Object.assign(ctx, { font, fillStyle: fill, textAlign: align });
        ctx.fillText(text, x, y);
        return ctx.measureText(text).width;
    };

    ctx.drawImage(world.portrait(width, floor + 60, { left: 60, top: 70, width: width - 120, height: floor - 126 }), 0, 0);
    ctx.fillStyle = color('--panel');
    ctx.fillRect(0, floor, width, height - floor);

    // The last seven weeks stand along the edge as a skyline, one column a day.
    const ramp = activityColors[info.classKey];
    days.forEach(({ level }, i) => {
        for (let k = 0; k < level; k++) {
            const x = i * tile + 1.5, y = floor - (k + 1) * tile + 1.5, size = tile - 3;
            ctx.fillStyle = hex(ramp[k + 1]);
            ctx.fillRect(x, y, size, size);
        }
    });

    const level = write(String(stats.level), width - edge, floor + 152, `800 172px ${display}`, color('--ink'), 'right');
    write('Level', width - edge - level - 16, floor + 152, `500 30px ${body}`, color('--muted'), 'right');
    const room = width - edge * 2 - level - 140;
    let size = 132;
    do ctx.font = `800 ${size}px ${display}`; while (ctx.measureText(user.login).width > room && (size -= 2) > 34);
    write(user.login, edge, floor + 116, `800 ${size}px ${display}`, color('--ink'));
    write(titleOf(info.classKey), edge, floor + 172, `600 32px ${body}`, color('--mark'));

    const rows = attributes(stats), gap = 26, wide = (width - edge * 2 - gap * 4) / 5;
    rows.forEach(([name, score], i) => {
        const x = edge + i * (wide + gap), top = floor + 244;
        write(name, x, top, `500 26px ${body}`, color('--muted'));
        write(String(score), x, top + 72, `800 78px ${display}`, color('--ink'));
        const block = (wide - 9 * 4) / 10;
        for (let k = 0; k < 10; k++) {
            ctx.fillStyle = color(k < Math.round(score / 10) ? '--accent' : '--line');
            ctx.fillRect(x + k * (block + 4), top + 92, block, block);
        }
    });

    // The mark is the same symbol the header uses.
    ctx.save();
    ctx.translate(edge, height - 74);
    ctx.scale(4.4, 4.4);
    for (const path of document.querySelectorAll('#i-mark path')) {
        ctx.fillStyle = path.getAttribute('fill');
        ctx.fill(new Path2D(path.getAttribute('d')));
    }
    ctx.restore();
    write('DevQuest', edge + 52, height - 42, `800 38px ${display}`, color('--ink'));
    write(home(), width - edge, height - 42, `500 25px ${body}`, color('--muted'), 'right');

    // toBlob would wait for idle moments to encode in, and a moving scene can leave it waiting for seconds.
    const image = canvas.toDataURL('image/png');
    if (!image.startsWith('data:image/png')) throw new Error('The browser returned no image.');
    return (await fetch(image)).blob();
}
