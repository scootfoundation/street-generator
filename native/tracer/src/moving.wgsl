// The live picture, on the card: one grainy sample a pixel, made calm with the pictures just before it and the pixels round it.
struct Eye { x: vec4f, y: vec4f, z: vec4f, at: vec4f } // right and up by half the picture's width and height, one metre ahead
struct Say {
    now: Eye,
    was: Eye,
    size: vec2u,
    size_was: vec2u,
    small: vec2u,
    cell: u32,
    step: u32,
    samples: f32,
    longest: f32,
    known: u32, // is there a picture before this one?
    exposure: f32,
    mean: f32,
    local: f32,
    glare: f32,
    when: f32, // 0 day, 1 dusk, 2 night: see develop() in finish.rs, which this follows
}
@group(0) @binding(0) var<uniform> say: Say;
@group(0) @binding(1) var light_in: texture_2d_array<f32>;
@group(0) @binding(2) var guide_in: texture_2d_array<u32>;
@group(0) @binding(3) var sky_round: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> far: array<f32>;
@group(0) @binding(5) var<storage, read_write> seen: array<vec4f>; // light without the surface's own colour; w: variance
@group(0) @binding(6) var<storage, read_write> facing: array<vec4f>; // which way the surface faces; w: metres
@group(0) @binding(7) var<storage, read_write> colour: array<vec4f>;
@group(0) @binding(8) var<storage, read_write> other: array<vec4f>; // the next pass's turn of `seen`
@group(0) @binding(9) var<storage, read_write> light_was: array<vec4f>; // w: samples in it
@group(0) @binding(10) var<storage, read_write> light_now: array<vec4f>;
@group(0) @binding(11) var<storage, read_write> more_was: array<vec4f>; // brightness, its square, metres
@group(0) @binding(12) var<storage, read_write> more_now: array<vec4f>;
@group(0) @binding(13) var<storage, read_write> done_was: array<vec4f>; // finished pictures; w: how many are in it
@group(0) @binding(14) var<storage, read_write> done_now: array<vec4f>;
@group(0) @binding(15) var<storage, read_write> cells: array<vec4f>;
@group(0) @binding(16) var<storage, read> tone: array<vec4f>;
@group(0) @binding(17) var<storage, read_write> out: array<u32>;

const SKY = 100000.;
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
fn at(p: vec2i) -> u32 { let q = clamp(p, vec2i(0), vec2i(say.size) - 1); return u32(q.y) * say.size.x + u32(q.x); }
fn inside(p: vec2i) -> bool { return all(p >= vec2i(0)) && all(p < vec2i(say.size)); }
/// where a pixel looks, one metre ahead along the lens, not one metre long
fn way(p: vec2f) -> vec3f { let u = p / vec2f(say.size) * 2. - 1.; return say.now.z.xyz + say.now.x.xyz * u.x - say.now.y.xyz * u.y; }
fn sky(d: vec3f) -> vec3f {
    let s = vec2f(textureDimensions(sky_round));
    let u = vec2f(atan2(d.z, d.x) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5) * s - .5;
    let i = vec2i(floor(u));
    let f = u - floor(u);
    var c = vec3f(0.);
    for (var k = 0; k < 4; k++) {
        let o = vec2i(k & 1, k >> 1);
        let q = vec2i((i.x + o.x + i32(s.x)) % i32(s.x), clamp(i.y + o.y, 0, i32(s.y) - 1));
        let w = select(1. - f, f, o == vec2i(1));
        c += textureLoad(sky_round, q, 0).rgb * w.x * w.y;
    }
    return c;
}

@compute @workgroup_size(8, 8) fn gather(@builtin(global_invocation_id) id: vec3u) {
    if (any(id.xy >= say.size)) { return; }
    let p = vec2i(id.xy);
    let i = at(p);
    var c = vec4f(textureLoad(light_in, p, 0, 0).r, textureLoad(light_in, p, 1, 0).r, textureLoad(light_in, p, 2, 0).r, textureLoad(light_in, p, 3, 0).r);
    if (!all(abs(c.rgb) < vec3f(1e6))) { c = vec4f(0., 0., 0., 1.); }
    let g = vec3u(textureLoad(guide_in, p, 0, 0).r, textureLoad(guide_in, p, 1, 0).r, textureLoad(guide_in, p, 2, 0).r);
    let b = unpack2x16float(g.y);
    let d = normalize(way(vec2f(id.xy) + .5));
    var metres = far[i];
    var n = vec3f(unpack2x16float(g.z), b.y) * 2. - 1.;
    var own = vec3f(unpack2x16float(g.x), b.x);
    let gap = 1. - min(c.a, 1.);
    var l = c.rgb;
    if (gap > 0.) { l += sky(d) * gap; own += gap; }
    if (metres > SKY || gap > .99) { metres = SKY; n = -d; own = vec3f(1.); }
    own = max(own, vec3f(.04));
    colour[i] = vec4f(own, 1.);
    facing[i] = vec4f(n, metres);
    seen[i] = vec4f(l / own, 0.);
}

/// where a point was in the picture before, in its pixels; z: metres from that camera, negative if behind it
fn before(world: vec3f) -> vec3f {
    let v = world - say.was.at.xyz;
    let z = dot(v, say.was.z.xyz);
    let u = vec2f(dot(v, say.was.x.xyz) / dot(say.was.x.xyz, say.was.x.xyz), -dot(v, say.was.y.xyz) / dot(say.was.y.xyz, say.was.y.xyz)) / z;
    return vec3f((u * .5 + .5) * vec2f(say.size_was), select(-1., length(v), z > 0.));
}

@compute @workgroup_size(8, 8) fn together(@builtin(global_invocation_id) id: vec3u) {
    if (any(id.xy >= say.size)) { return; }
    let p = vec2i(id.xy);
    let i = at(p);
    let metres = facing[i].w;
    var l = seen[i].rgb;
    // a lone speck far brighter than all that stands round it is cut down, but only when it is out of all measure: by lamplight most of the
    // light comes as such specks, and a lower limit left a quarter of it
    var m1 = vec3f(0.); var m2 = vec3f(0.); var count = 0.;
    for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) {
        if (x == 0 && y == 0) { continue; }
        let j = at(p + vec2i(x, y));
        if ((facing[j].w >= SKY) != (metres >= SKY)) { continue; }
        let c = seen[j].rgb;
        m1 += c; m2 += c * c; count += 1.;
    } }
    let b0 = lum(l);
    let cap = lum(m1) / max(count, 1.) * 60. + 100.;
    if (metres < SKY && b0 > cap) { l *= cap / b0; }
    m1 = (m1 + l) / (count + 1.); m2 = (m2 + l * l) / (count + 1.);
    let wide = sqrt(max(m2 - m1 * m1, vec3f(0.)));
    let b = lum(l);

    var held = vec4f(0.); var more = vec2f(0.); var got = 0.;
    if (say.known == 1u) {
        let world = say.now.at.xyz + normalize(way(vec2f(id.xy) + .5)) * metres;
        let q = before(world);
        let f0 = q.xy - .5;
        let c0 = vec2i(floor(f0));
        let f = f0 - floor(f0);
        for (var k = 0; k < 4; k++) {
            let o = vec2i(k & 1, k >> 1);
            let r = c0 + o;
            if (q.z < 0. || any(r < vec2i(0)) || any(r >= vec2i(say.size_was))) { continue; }
            let j = u32(r.y) * say.size_was.x + u32(r.x);
            let e = more_was[j].z;
            if (abs(e - q.z) > q.z * .04 + .05 && !(e >= SKY * .9 && metres >= SKY)) { continue; }
            let w2 = select(1. - f, f, o == vec2i(1));
            let w = w2.x * w2.y;
            held += light_was[j] * w; more += more_was[j].xy * w; got += w;
        }
    }
    var n = say.samples;
    if (got > .05) {
        held /= got; more /= got;
        let many = min(held.w, say.longest);
        let k = say.samples / (many + say.samples);
        l = mix(held.rgb, l, k);
        more = mix(more, vec2f(b, b * b), k);
        n += many;
    } else { more = vec2f(b, b * b); }
    light_now[i] = vec4f(l, n);
    more_now[i] = vec4f(more, metres, 0.);
    // how grainy it still is: what stands round it counts too, as rare bright chances may not have come up here yet
    let round_it = dot(wide * wide, vec3f(.2126, .7152, .0722));
    let past = max(more.y - more.x * more.x, 0.);
    let grain = mix(max(past, round_it), past, smoothstep(8., 24., n)) / max(n / 6., 1.);
    other[i] = vec4f(l, grain);
}

fn place(p: vec2i) -> vec3f { return normalize(way(vec2f(p) + .5)) * facing[at(p)].w; }
/// how the surface itself lies, from where its pixels are. For glass `facing` says how what is behind it lies, and that is not the same
fn lies(p: vec2i, P: vec3f) -> vec3f {
    let r = place(p + vec2i(1, 0)) - P; let l = P - place(p - vec2i(1, 0));
    let u = place(p - vec2i(0, 1)) - P; let d = P - place(p + vec2i(0, 1));
    let n = cross(select(l, r, dot(r, r) < dot(l, l)), select(d, u, dot(u, u) < dot(d, d)));
    return n / max(length(n), 1e-20);
}

fn alike(a: vec3f, b: vec3f, sure: f32) -> f32 { let d = dot(a, b); return mix(.6 + .4 * d, d, sure); }
fn calmed(p: vec2i, stride: i32, c: vec4f) -> vec4f {
    let i = at(p);
    let g = facing[i];
    if (g.w >= SKY) { return c; }
    let here = way(vec2f(p) + .5); let P = normalize(here) * g.w;
    let near = 1. / (g.w * .006 + .01);
    // glass and leaves: what each pixel happens to show faces all ways, so that says little about which ones belong together
    let flat = lies(p, P);
    let sure = smoothstep(.75, .97, abs(dot(g.xyz, flat)));
    let strict = mix(1., 24., sure);
    // its own brightness and graininess are judged with its neighbours: a lone bright speck would else be kept for being so different
    var b = 0.; var spread = 0.; var t0 = 0.;
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
        let j = at(p + vec2i(x, y));
        let h = facing[j];
        let w = f32((2 - abs(x)) * (2 - abs(y))) * pow(max(alike(g.xyz, h.xyz, sure), 0.), strict * .7) * exp(-abs(h.w - g.w) * near) + select(0., 1e-4, x == 0 && y == 0);
        let d = select(other[j], seen[j], (say.step & 1u) == 1u);
        b += lum(d.rgb) * w; spread += d.a * w; t0 += w;
    } }
    b /= t0; spread /= t0;
    // by lamplight the chances are rarer, and so further apart
    let soft = 1. / (select(8., 4., say.when == 0.) * sqrt(max(spread, 0.)) + .01 + b * .03);
    var s = c * vec4f(1., 1., 1., 1.); var t = 1.; 
    var kernel = array<f32, 3>(1., .667, .1667);
    for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) {
        let q = p + vec2i(x, y) * stride;
        if ((x == 0 && y == 0) || !inside(q)) { continue; }
        let j = at(q);
        let h = facing[j];
        if (h.w >= SKY) { continue; }
        let d = select(other[j], seen[j], (say.step & 1u) == 1u);
        let Q = normalize(way(vec2f(q) + .5)) * h.w;
        let w = kernel[abs(x)] * kernel[abs(y)] * pow(max(alike(g.xyz, h.xyz, sure), 0.), strict) * exp(-min(abs(dot(Q - P, g.xyz)), abs(dot(Q - P, flat))) * near - abs(lum(d.rgb) - b) * soft);
        s += d * vec4f(w, w, w, w * w); t += w;
    } }
    return vec4f(s.rgb / t, s.a / (t * t));
}
/// passes over ever wider rings. Odd ones read `seen`, even ones `other`
@compute @workgroup_size(8, 8) fn calm(@builtin(global_invocation_id) id: vec3u) {
    if (any(id.xy >= say.size)) { return; }
    let p = vec2i(id.xy);
    let i = at(p);
    let wide = 1i << say.step;
    if ((say.step & 1u) == 1u) { other[i] = calmed(p, wide, seen[i]); } else { seen[i] = calmed(p, wide, other[i]); }
}

fn squash(c: vec3f) -> vec3f { return c / (1. + lum(c)); }
fn spread_out(c: vec3f) -> vec3f { return c / max(1. - lum(c), .002); }
fn lit(i: u32) -> vec3f { return squash(max(other[i].rgb, vec3f(0.)) * colour[i].rgb); }

@compute @workgroup_size(8, 8) fn finish(@builtin(global_invocation_id) id: vec3u) {
    if (any(id.xy >= say.size)) { return; }
    let p = vec2i(id.xy);
    let i = at(p);
    var c = lit(i);
    var metres = facing[i].w; var m1 = vec3f(0.); var m2 = vec3f(0.);
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
        let j = at(p + vec2i(x, y));
        let d = lit(j);
        m1 += d; m2 += d * d; metres = min(metres, facing[j].w);
    } }
    m1 /= 9.; let wide = sqrt(max(m2 / 9. - m1 * m1, vec3f(0.)));
    // where there is no past to go by, as at the edge that is turned to, lone specks are taken down to what stands round them
    let round_it = (m1 * 9. - c) / 8.;
    let range = sqrt(max((m2 - c * c) / 8. - round_it * round_it, vec3f(0.)));
    let plain = clamp(c, round_it - range * .7, round_it + range * .7);
    var n = say.samples;
    var fresh = true;
    if (say.known == 1u) {
        let q = before(say.now.at.xyz + normalize(way(vec2f(id.xy) + .5)) * metres);
        if (q.z > 0. && all(q.xy > vec2f(0.)) && all(q.xy < vec2f(say.size_was))) {
            // a sharp look-up, or the picture would grow softer each time it moves
            let f0 = q.xy - .5;
            let c0 = vec2i(floor(f0));
            let f = f0 - floor(f0);
            var wx = array<vec2f, 4>(f * (-.5 + f * (1. - .5 * f)), 1. + f * f * (-2.5 + 1.5 * f), f * (.5 + f * (2. - 1.5 * f)), f * f * (-.5 + .5 * f));
            var h = vec4f(0.);
            for (var y = 0; y < 4; y++) { for (var x = 0; x < 4; x++) {
                let r = clamp(c0 + vec2i(x, y) - 1, vec2i(0), vec2i(say.size_was) - 1);
                h += done_was[u32(r.y) * say.size_was.x + u32(r.x)] * wx[x].x * wx[y].y;
            } }
            let many = clamp(h.w, 1., min(say.longest, 12.));
            let old = clamp(h.rgb, max(m1 - wide * 1.4, vec3f(0.)), m1 + wide * 1.4); // the sharp look-up can go below nothing
            c = mix(old, mix(plain, c, smoothstep(2., 8., many)), say.samples / (many + say.samples));
            n += many;
            fresh = false;
        }
    }
    if (fresh) { c = mix(plain, c, smoothstep(2., 8., say.samples)); }
    done_now[i] = vec4f(c, n);
}

@compute @workgroup_size(8, 8) fn shrink(@builtin(global_invocation_id) id: vec3u) {
    if (any(id.xy >= say.small)) { return; }
    var s = vec3f(0.); var a = 0.; var b = 0.; var n = 0.;
    for (var y = 0u; y < say.cell; y++) { for (var x = 0u; x < say.cell; x++) {
        let p = id.xy * say.cell + vec2u(x, y);
        if (any(p >= say.size)) { continue; }
        let c = clamp(spread_out(done_now[at(vec2i(p))].rgb), vec3f(0.), vec3f(400.));
        s += c; n += 1.;
        a += log2(min(dot(c, vec3f(.25, .65, .1)), 40.) + .004);
        b += log(clamp(lum(c), .004, 4.));
    } }
    let i = (id.y * say.small.x + id.x) * 2u;
    cells[i] = vec4f(s / n, a / n);
    cells[i + 1u] = vec4f(b / n, 0., 0., 0.);
}

fn tap(p: vec2f, k: u32) -> vec4f {
    let s = vec2f(say.small);
    let u = clamp(p / f32(say.cell) - .5, vec2f(0.), s - 1.001);
    let i = vec2u(u); let f = fract(u);
    let j = i.y * say.small.x + i.x;
    let w = say.small.x;
    return mix(mix(tone[j * 2u + k], tone[(j + 1u) * 2u + k], f.x), mix(tone[(j + w) * 2u + k], tone[(j + w + 1u) * 2u + k], f.x), f.y);
}
fn film(x: vec3f) -> vec3f { let a = x * x; let b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232; }

/// as develop() in finish.rs, by day
@compute @workgroup_size(8, 8) fn develop(@builtin(global_invocation_id) id: vec3u) {
    if (any(id.xy >= say.size)) { return; }
    let i = at(vec2i(id.xy));
    let p = vec2f(id.xy) + .5;
    var c = spread_out(max(done_now[i].rgb, vec3f(0.)));
    let day = say.when == 0.;
    c = mix(c, tap(p, 1u).rgb, say.glare);
    let t = tap(p, 0u);
    let b = log2(min(dot(c, vec3f(.25, .65, .1)), 40.) + .004);
    c *= say.exposure * exp2(clamp((say.mean - (t.x * b + t.y)) * say.local, -1.6, 2.)) * select(select(vec3f(.97, 1., 1.1), vec3f(.93, 1., 1.12), say.when == 1.), vec3f(.985, 1., 1.05), day);
    let M = mat3x3f(.8424, .0423, .0424, .0784, .8786, .0784, .0792, .0791, .8792);
    let I = mat3x3f(1.1969, -.0529, -.053, -.098, 1.1519, -.098, -.099, -.0989, 1.1511);
    c = film(clamp((log2(max(M * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.), vec3f(1.)));
    let l = lum(c);
    c = l + (pow(max(c, vec3f(0.)), vec3f(1.12)) - l) * 1.15;
    let y = clamp(I * c, vec3f(0.), vec3f(1.));
    let z = y + .65 * 2.6 * y * (1. - y) * select((y - .36) * (1.1 - .45 * y), y - .36, y < vec3f(.36));
    let m = lum(z);
    let top = max(z.x, max(z.y, z.z));
    let gain = select(.62 + .46 * smoothstep(0., .4, m), 1.182 - .282 * smoothstep(.3, .8, (top - min(z.x, min(z.y, z.z))) / (top + .08)), day);
    let r = m + (z - m) * gain + select(0., .084, day) * (1. - m) * (1. - m) * m * vec3f(-.3, .1, 1.) + .03 * m * m * (1.35 - m) * vec3f(.6, .1, -1.);
    out[i] = pack4x8unorm(vec4f(clamp(r, vec3f(0.), vec3f(1.)), 1.));
}
