/** How many shadowless lamps one world can use. */
export const lampLimit = 4;

const head = `
precision highp float;
precision highp int;
`;

/** Voxel geometry, lit by one sun, one fire and a few lamps. */
export const solidVertex = `
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec2 aFace;
layout(location = 2) in vec4 aColor;
uniform mat4 uModel, uLens, uSunLens;
out vec3 vLocal, vWorld;
out vec4 vSun;
out float vOpen;
flat out vec4 vColor;
flat out int vFace;
const vec3 AXIS[3] = vec3[3](vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1));
void main() {
    vFace = int(aFace.x + .5);
    vec4 world = uModel * vec4(aAt, 1.);
    vec3 normal = AXIS[(vFace & 7) >> 1] * ((vFace & 1) == 1 ? -1. : 1.);
    vLocal = aAt;
    vWorld = world.xyz;
    vOpen = aFace.y / 3.;
    vColor = vec4(pow(aColor.rgb, vec3(2.2)), aColor.a);
    vSun = uSunLens * vec4(world.xyz + normalize(mat3(uModel) * normal) * .32, 1.);
    gl_Position = uLens * world;
}`;

export const solidFragment = `${head}
precision highp sampler2DShadow;
precision highp samplerCubeShadow;
in vec3 vLocal, vWorld;
in vec4 vSun;
in float vOpen;
flat in vec4 vColor;
flat in int vFace;
uniform mat4 uModel;
uniform vec3 uEye, uSunDir, uSunColor, uZenith, uNadir, uRimDir, uRimColor, uFireAt, uFireColor, uFogColor;
uniform vec3 uFog;
uniform vec2 uFireRange;
uniform vec4 uTint;
uniform float uSunTexel;
uniform vec4 uLampAt[${lampLimit}];
uniform vec3 uLampColor[${lampLimit}];
uniform sampler2DShadow uSunMap;
uniform samplerCubeShadow uFireMap;
out vec4 oColor;
const vec3 AXIS[3] = vec3[3](vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1));

float hash(vec3 p) {
    p = fract(p * vec3(.1031, .1030, .0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
}

float sunlight() {
    vec3 p = vSun.xyz * .5 + .5;
    if (any(lessThan(p, vec3(0))) || any(greaterThan(p, vec3(1)))) return 1.;
    p.z -= .0012;
    float h = uSunTexel * 1.3, sum = texture(uSunMap, p);
    sum += texture(uSunMap, vec3(p.xy + vec2(h, h * .4), p.z));
    sum += texture(uSunMap, vec3(p.xy + vec2(-h, -h * .4), p.z));
    sum += texture(uSunMap, vec3(p.xy + vec2(-h * .4, h), p.z));
    sum += texture(uSunMap, vec3(p.xy + vec2(h * .4, -h), p.z));
    return sum / 5.;
}

float firelight(vec3 offset, float reach) {
    vec3 a = abs(offset);
    float m = max(a.x, max(a.y, a.z)) - .35 - reach * .006;
    float n = uFireRange.x, f = uFireRange.y;
    float depth = ((f + n) / (f - n) - 2. * f * n / (f - n) / m) * .5 + .5;
    float soft = .012 * reach + .25, sum = 0.;
    sum += texture(uFireMap, vec4(offset, depth));
    sum += texture(uFireMap, vec4(offset + vec3(soft, soft, -soft), depth));
    sum += texture(uFireMap, vec4(offset + vec3(-soft, soft, soft), depth));
    sum += texture(uFireMap, vec4(offset + vec3(soft, -soft, soft), depth));
    sum += texture(uFireMap, vec4(offset - vec3(soft, soft, soft), depth));
    return sum / 5.;
}

void main() {
    int axis = (vFace & 7) >> 1;
    vec3 normal = AXIS[axis] * ((vFace & 1) == 1 ? -1. : 1.);
    vec3 along = AXIS[(axis + 1) % 3], across = AXIS[(axis + 2) % 3];
    vec2 uv = vec2(dot(vLocal, along), dot(vLocal, across)), cell = fract(uv);

    // Round exposed edges and score a faint seam between neighbours, fading out before either can shimmer.
    float detail = 1. - smoothstep(.12, .42, max(fwidth(uv.x), fwidth(uv.y)));
    vec4 open = vec4((vFace >> 3) & 1, (vFace >> 4) & 1, (vFace >> 5) & 1, (vFace >> 6) & 1);
    vec4 edge = clamp(1. - vec4(cell.x, 1. - cell.x, cell.y, 1. - cell.y) / .17, 0., 1.);
    edge *= mix(vec4(.16), vec4(.95), open) * detail;
    vec3 bent = normal + along * (edge.y - edge.x) + across * (edge.w - edge.z);
    vec3 n = normalize(mat3(uModel) * bent);

    float grain = hash(floor(vLocal - normal * .5) + 7.);
    vec3 albedo = vColor.rgb * uTint.rgb * (.93 + .14 * grain);
    float shade = mix(.34, 1., vOpen);

    vec3 light = mix(uNadir, uZenith, n.y * .5 + .5) * shade;
    float facing = dot(n, uSunDir);
    if (facing > 0.) light += uSunColor * facing * sunlight() * mix(.7, 1., shade);
    light += uRimColor * pow(max(dot(n, uRimDir), 0.), 1.5) * shade;

    vec3 toFire = uFireAt - vWorld;
    float reach = length(toFire);
    float glow = max(dot(n, toFire / reach) * .85 + .15, 0.);
    if (uFireColor.r > 0. && glow > 0.) {
        light += uFireColor * glow * firelight(-toFire, reach) * mix(.55, 1., shade) / (1. + reach * reach * .0005);
    }
    for (int i = 0; i < ${lampLimit}; i++) {
        vec3 toLamp = uLampAt[i].xyz - vWorld;
        float d = length(toLamp), near = max(1. - d / uLampAt[i].w, 0.);
        light += uLampColor[i] * max(dot(n, toLamp / max(d, .001)) * .8 + .2, 0.) * shade * near * near;
    }

    vec3 color = albedo * light + vColor.rgb * vColor.a * uTint.a;
    vec3 view = normalize(uEye - vWorld);
    vec3 half_ = normalize(uSunDir + view);
    color += uSunColor * pow(max(dot(n, half_), 0.), 40.) * .05 * shade;
    float haze = smoothstep(uFog.x, uFog.y, distance(uEye, vWorld)) * uFog.z;
    oColor = vec4(mix(color, uFogColor, haze * (1. - .55 * vColor.a)), 1.);
}`;

/** Depth only, for both shadow maps. */
export const shadowVertex = `
layout(location = 0) in vec3 aAt;
uniform mat4 uModel, uLens;
void main() { gl_Position = uLens * uModel * vec4(aAt, 1.); }`;

export const shadowFragment = `${head}
void main() {}`;

/** Instanced cubes for fire, snow, sparks and dust. */
export const moteVertex = `
layout(location = 0) in vec3 aCorner;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aPlace;
layout(location = 3) in vec4 aTone;
uniform mat4 uLens;
uniform float uTime;
out vec3 vNormal, vWorld;
out vec4 vTone;
void main() {
    float turn = float(gl_InstanceID) * 2.4 + uTime * (.4 + fract(float(gl_InstanceID) * .37));
    float c = cos(turn), s = sin(turn);
    mat3 spin = mat3(c, 0, -s, 0, 1, 0, s, 0, c);
    vec3 world = aPlace.xyz + spin * aCorner * aPlace.w;
    vNormal = spin * aNormal;
    vWorld = world;
    vTone = vec4(pow(aTone.rgb, vec3(2.2)), aTone.a);
    gl_Position = uLens * vec4(world, 1.);
}`;

export const moteFragment = `${head}
in vec3 vNormal, vWorld;
in vec4 vTone;
uniform vec3 uEye, uSunDir, uSunColor, uZenith, uNadir, uFogColor, uFog;
out vec4 oColor;
void main() {
    vec3 n = normalize(vNormal);
    vec3 light = mix(uNadir, uZenith, n.y * .5 + .5) + uSunColor * max(dot(n, uSunDir), 0.);
    vec3 color = vTone.rgb * light + vTone.rgb * vTone.a;
    float haze = smoothstep(uFog.x, uFog.y, distance(uEye, vWorld)) * uFog.z;
    oColor = vec4(mix(color, uFogColor, haze * .6), 1.);
}`;

/** One triangle that covers the screen. */
export const screenVertex = `
out vec2 vUv;
void main() {
    vUv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
    gl_Position = vec4(vUv * 2. - 1., 0., 1.);
}`;

/** Sky gradient, square stars and one square sun or moon, painted only where nothing stands in front. */
export const skyVertex = `
out vec2 vUv;
void main() {
    vUv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
    gl_Position = vec4(vUv * 2. - 1., 1., 1.);
}`;

export const skyFragment = `${head}
in vec2 vUv;
uniform vec3 uTop, uMid, uLow, uDiscColor;
uniform vec4 uDisc;
uniform vec3 uLevels;
uniform vec2 uSize, uDrift;
uniform float uTime;
out vec4 oColor;
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
void main() {
    float aspect = uSize.x / uSize.y;
    float y = vUv.y + uDrift.y * .35;
    vec3 color = y > uLevels.x
        ? mix(uMid, uTop, smoothstep(uLevels.x, 1.05, y))
        : mix(uLow, uMid, smoothstep(uLevels.x - uLevels.y, uLevels.x, y));

    vec2 p = vec2((vUv.x + uDrift.x) * aspect, vUv.y + uDrift.y) * 34.;
    vec2 id = floor(p), f = fract(p);
    float seed = hash(id);
    if (uLevels.z > 0. && seed > .9) {
        vec2 centre = vec2(.25) + .5 * vec2(hash(id + 3.1), hash(id + 9.7));
        float size = .035 + .05 * hash(id + 5.3);
        vec2 d = abs(f - centre);
        float twinkle = .55 + .45 * sin(uTime * (.5 + seed) + seed * 90.);
        color += step(max(d.x, d.y), size) * twinkle * uLevels.z * smoothstep(uLevels.x - .05, uLevels.x + .3, y) * vec3(.8, .92, 1.);
    }

    // The disc is a square: every light in this world is a contribution.
    vec2 q = vec2((vUv.x - uDisc.x + uDrift.x * .4) * aspect, vUv.y - uDisc.y + uDrift.y * .4);
    float c = cos(.2), s = sin(.2);
    q = mat2(c, s, -s, c) * q / max(uDisc.z, .001);
    float side = max(abs(q.x), abs(q.y));
    if (uDisc.z > 0.) {
        float pixel = fwidth(side);
        vec2 crater = floor((q + 1.) * 3.5);
        float mark = hash(crater + 41.);
        vec3 face = uDiscColor * (mark > .72 ? .82 : mark < .16 ? .91 : 1.);
        color += uDiscColor * uDisc.w * exp(-max(side - 1., 0.) * 1.15) * .34;
        color = mix(color, face, 1. - smoothstep(1. - pixel, 1. + pixel, side));
    }
    oColor = vec4(color, 1.);
}`;

/** Dual-filter blur: each step halves the picture, then doubles it back. */
export const shrinkFragment = `${head}
in vec2 vUv;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uFloor;
out vec4 oColor;
vec3 tap(vec2 at) { return min(texture(uFrom, at).rgb, vec3(14)); }
void main() {
    vec3 sum = tap(vUv) * 4. + tap(vUv - uStep) + tap(vUv + uStep)
        + tap(vUv + vec2(uStep.x, -uStep.y)) + tap(vUv + vec2(-uStep.x, uStep.y));
    sum /= 8.;
    float peak = max(sum.r, max(sum.g, sum.b));
    oColor = vec4(uFloor > 0. ? sum * max(peak - uFloor, 0.) / max(peak, .001) : sum, 1.);
}`;

export const growFragment = `${head}
in vec2 vUv;
uniform sampler2D uFrom;
uniform vec2 uStep;
out vec4 oColor;
void main() {
    vec2 h = uStep;
    vec3 sum = texture(uFrom, vUv + vec2(-h.x * 2., 0)).rgb + texture(uFrom, vUv + vec2(h.x * 2., 0)).rgb
        + texture(uFrom, vUv + vec2(0, -h.y * 2.)).rgb + texture(uFrom, vUv + vec2(0, h.y * 2.)).rgb;
    sum += 2. * (texture(uFrom, vUv + h).rgb + texture(uFrom, vUv - h).rgb
        + texture(uFrom, vUv + vec2(h.x, -h.y)).rgb + texture(uFrom, vUv + vec2(-h.x, h.y)).rgb);
    oColor = vec4(sum / 12., 1.);
}`;

/** Bloom, miniature-lens blur, tone curve, vignette and the block wipe. */
export const finishFragment = `${head}
in vec2 vUv;
uniform sampler2D uScene, uSoft, uGlow;
uniform vec4 uTilt;
uniform vec3 uWipeColor;
uniform vec2 uSize;
uniform float uBloom, uVignette, uWipe, uBlock, uTime, uExposure;
out vec4 oColor;
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
void main() {
    vec3 color = texture(uScene, vUv).rgb;
    float blur = smoothstep(uTilt.y, uTilt.y + uTilt.z, abs(vUv.y - uTilt.x)) * uTilt.w;
    if (blur > 0.) {
        vec2 h = 2.2 / uSize;
        vec3 soft = (texture(uSoft, vUv + h).rgb + texture(uSoft, vUv - h).rgb
            + texture(uSoft, vUv + vec2(h.x, -h.y)).rgb + texture(uSoft, vUv + vec2(-h.x, h.y)).rgb) * .25;
        color = mix(color, soft, blur);
    }
    color = (color + texture(uGlow, vUv).rgb * uBloom) * uExposure;

    // Keep midtones as painted; only roll off what would clip, letting it whiten slightly.
    float peak = max(color.r, max(color.g, color.b));
    if (peak > .7) {
        float rolled = 1. - .09 / (peak - .7 + .3);
        color = mix(color * rolled / peak, vec3(rolled), 1. - 1. / (.045 * (peak - rolled) + 1.));
    }
    vec2 centred = vUv - .5;
    color *= 1. - uVignette * smoothstep(.12, .62, dot(centred, centred) * 1.7);
    color = pow(max(color, 0.), vec3(1. / 2.2));
    color += (hash(vUv * uSize + fract(uTime) * 61.) - .5) / 180.;

    if (uWipe > 0.) {
        vec2 at = vUv * uSize / uBlock, id = floor(at), f = abs(fract(at) - .5);
        float grown = clamp(uWipe * 1.7 - hash(id) * .7, 0., 1.);
        float level = floor(hash(id + 17.) * 4.) / 3.;
        if (max(f.x, f.y) < grown * .5 + .001) color = uWipeColor * (.62 + .38 * level);
    }
    oColor = vec4(color, 1.);
}`;
