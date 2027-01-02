//! Small changes to the browser's tracing program, which is otherwise used word for word, so that pictures look the same.

/** the numbers the program is told each time: the size of the picture, drawn in one piece, and no limit on samples */
pub fn settings(d: &mut [u8], w: u32, h: u32) {
    let mut put = |at: usize, v: [u8; 4]| d[at..at + 4].copy_from_slice(&v);
    put(0, 0f32.to_le_bytes());
    put(4, 0f32.to_le_bytes());
    put(8, (w.div_ceil(8) as f32 * 8.0).to_le_bytes());
    put(12, (h.div_ceil(8) as f32 * 8.0).to_le_bytes());
    put(20, 5u32.to_le_bytes()); // as the app has it. The capture switches programs, which puts this back to 15
    put(44, 0u32.to_le_bytes());
    let n = |at: usize| u32::from_le_bytes(d[at..at + 4].try_into().unwrap());
    say!("bounces {}, through see-through things {}, seed {}", n(20), n(24), n(16));
}

pub fn format(s: &str) -> wgpu::TextureFormat {
    use wgpu::TextureFormat::*;
    match s {
        "rgba8unorm" => Rgba8Unorm,
        "rgba8unorm-srgb" => Rgba8UnormSrgb,
        "rgba32float" => Rgba32Float,
        "rgba32uint" => Rgba32Uint,
        "rg32uint" => Rg32Uint,
        "rgba16float" => Rgba16Float,
        "r32float" => R32Float,
        "r32uint" => R32Uint,
        "r16float" => R16Float,
        "r8unorm" => R8Unorm,
        "rg16float" => Rg16Float,
        "rg32float" => Rg32Float,
        _ => panic!("no such format here: {s}"),
    }
}

/** bytes for each dot, and the name cpu.h has for it */
pub fn on_processor(s: &str) -> (usize, &'static str) {
    match s {
        "rgba8unorm" => (4, "RGBA8"),
        "rgba8unorm-srgb" => (4, "RGBA8S"),
        "rgba32float" => (16, "RGBA32F"),
        "rgba32uint" => (16, "RGBA32U"),
        "rg32uint" => (8, "RG32U"),
        "rgba16float" => (8, "RGBA16F"),
        "r32float" => (4, "R32F"),
        "r32uint" => (4, "R32U"),
        "r16float" => (2, "R16F"),
        "r8unorm" => (1, "R8"),
        "rg16float" => (4, "RG16F"),
        "rg32float" => (8, "RG32F"),
        _ => panic!("no such format here: {s}"),
    }
}

fn line(wgsl: &str, b: u32) -> &str {
    wgsl.lines().find(|l| l.starts_with(&format!("@binding( {b} )"))).unwrap_or("")
}
pub fn is_array(wgsl: &str, b: u32) -> bool {
    line(wgsl, b).contains("2d_array")
}
pub fn is_volume(wgsl: &str, b: u32) -> bool {
    line(wgsl, b).contains("_3d")
}

/** cuts out a whole function, and puts another in its place */
fn swap(s: &str, name: &str, with: &str) -> String {
    let at = s.find(&format!("fn {name}(")).unwrap_or_else(|| panic!("no {name} in the program"));
    let open = at + s[at..].find('{').unwrap();
    let mut deep = 0;
    for (i, c) in s[open..].char_indices() {
        match c {
            '{' => deep += 1,
            '}' => {
                deep -= 1;
                if deep == 0 {
                    return format!("{}{with}{}", &s[..at], &s[open + i + 1..]);
                }
            }
            _ => {}
        }
    }
    panic!("{name} never ends")
}

/** only takes out an extension that nothing in it uses */
pub fn as_is(wgsl: &str) -> String {
    wgsl.replace("enable subgroups;", "").replace(",\n\t@builtin( subgroup_size ) subgroupSize : u32", "")
}

/** also notes how far off the first thing is that each pixel's latest ray hit */
pub fn with_distance(s: &str) -> String {
    let put = |s: String, at: &str, more: &str, before: bool| {
        assert!(s.contains(at), "the tracing program has changed: {at}");
        s.replacen(at, &if before { format!("{more}\n{at}") } else { format!("{at}\n{more}") }, 1)
    };
    let s = put(s.to_string(), "@binding( 6 )", "@binding( 41 ) @group( 0 ) var<storage, read_write> first_far : array<f32>;", true);
    let s = put(s, "var auxNormal = vec3f( 0.0 );", "var firstDist = 1e30;", false);
    let s = put(s, "let surfaceDist = select( 1e+30, hitResult.dist, didHitSurface );", "if ( bounce == 0u ) { firstDist = surfaceDist; }", false);
    put(s, "if ( accumulateAux != 0u ) {", "first_far[ colorIndex.y * targetDimensions.x + colorIndex.x ] = firstDist;", true)
}

/** also notes each sample by itself: what its path showed first (colour, direction, whether it was the sky). cpu.h looks at how much they differ */
pub fn with_notes(s: &str) -> String {
    let s = s.replacen("@binding( 41 )", "@binding( 42 ) @group( 0 ) var<storage, read_write> sample_notes : array<vec4f>;\n@binding( 41 )", 1);
    let at = "first_far[ colorIndex.y";
    assert!(s.contains(at));
    s.replacen(at, &format!("sample_notes[ 0 ] = vec4f( auxAlbedo, resultColor.a );\nsample_notes[ 1 ] = vec4f( auxNormal, 0.0 );\n{at}"), 1)
}

/** A ray that asks whether a light is hidden is only sent by chance where that light would hardly show, and counts for more when it
 * is: the same on average, for fewer rays. faintest() is the light that always gets its ray, which cpu.rs sets by how bright the picture is */
pub fn with_thrift(s: &str) -> String {
    let put = |s: String, at: &str, with: &str| {
        assert!(s.contains(at), "no `{at}` in the program");
        s.replacen(at, with, 1)
    };
    let ask = "var shadowRay: Ray;\n\t\t\t\tgetShadowRay( hitPoint, hitNormal, lightRec.direction";
    let s = put(
        s.to_string(),
        ask,
        &format!(
            "let open = getDirectLight( lightRec.pdf, lightRec.emission, lightRec.lightType, evalColor, evalPdf, vec3f( 1.0 ), 0.0, throughput, bounce + 1u, maxBounces );
let chance = saturate( max( max( open.r, open.g ), open.b ) / faintest() );
if ( sobol1( 51 ) >= chance ) {{ return vec3f( 0.0 ); }}
{ask}"
        ),
    );
    let s = put(s, "return getDirectLight(\n\t\t\t\t\tlightRec.pdf", "return ( 1.0 / chance ) * getDirectLight(\n\t\t\t\t\tlightRec.pdf");
    put(s, "fn getLightContribution(", "fn faintest() -> f32 { return 1e-9; }\nfn getLightContribution(")
}

/// how many lamps are drawn for a spot after dark
const LAMPS: u32 = 8;

/// how many lights are drawn for a spot, by the time of day of the street: by day the sky outdoes every lamp
pub fn draws(scene: &serde_json::Value) -> u32 {
    if matches!(scene["tod"].as_str(), Some("dusk" | "night")) { LAMPS } else { 1 }
}

/** Where there are many lamps, most that are picked by chance lie behind the surface, or give it hardly anything, and their sample is
 * wasted. So for what the camera sees several are drawn, each is weighed by what it would give if nothing stood in between, and one of
 * them gets the ray, the more readily the more it would give. It counts for all that were drawn: the same on average. A lamp that a
 * bounced ray runs into counts for less by as much as it is now likelier to be drawn. tries() is how many, see draws() */
pub fn with_choice(s: &str, draws: u32) -> String {
    let put = |s: String, at: &str, with: &str| {
        assert_eq!(s.matches(at).count(), 1, "`{at}` in the program");
        s.replacen(at, with, 1)
    };
    let eval = "let evalRec = bsdfEvalPdf( hit, surface, view, lightRec.direction );";
    let at = s.find(eval).expect("no weighing up of a light in the program");
    let open = s[..at].rfind("if ( lightRec.pdf > 0.0 )").unwrap();
    let mut s = format!(
        "{}let draws = select( 1u, tries(), bounce == 0u );
drawn = f32( draws );
if ( draws > 1u ) {{
var total = 0.0;
var chosenGives = 0.0;
var best = LightRecord();
for ( var i = 0u; i < draws; i ++ ) {{
var rec = lightRec;
if ( i > 0u ) {{
rec = sampleLight( position, sobol4( 60u + i ) );
if ( isShadowHidden && dot( rec.direction, hit.normal ) < 0.0 ) {{ continue; }}
}}
if ( rec.pdf <= 0.0 ) {{ continue; }}
let gives = max( max( rec.emission.r, rec.emission.g ), rec.emission.b ) * max( dot( rec.direction, surface.normal ), 0.05 ) / rec.pdf;
total += gives;
if ( gives > 0.0 && ( chosenGives == 0.0 || sobol1( 80u + i ) * total < gives ) ) {{
best = rec;
chosenGives = gives;
}}
}}
if ( chosenGives > 0.0 ) {{ best.emission *= total / ( chosenGives * drawn ); }}
lightRec = best;
}}
{}",
        &s[..open],
        &s[open..]
    );
    for (at, with) in [
        ("misHeuristic( scatterPdf, trianglePdf * selectionPdf )", "misHeuristic( scatterPdf, drawn * trianglePdf * selectionPdf )"),
        ("select( 1.0, misHeuristic( scatterPdf, envPdf )", "select( 1.0, misHeuristic( scatterPdf, drawn * envPdf )"),
        ("misWeight = misHeuristic( scatterPdf, envPdf );", "misWeight = misHeuristic( scatterPdf, drawn * envPdf );"),
        ("misHeuristic( scatterPdf, lightRec.pdf * selectionPdf )", "misHeuristic( scatterPdf, drawn * lightRec.pdf * selectionPdf )"),
        ("misHeuristic( lightPdf, evalPdf )", "misHeuristic( drawn * lightPdf, evalPdf )"),
    ] {
        s = put(s, at, with);
    }
    put(s, "fn getLightContribution(", &format!("var<private> drawn: f32;\nfn tries() -> u32 {{ return {draws}u; }}\nfn getLightContribution("))
}

/** Clear glass mirrors a few hundredths of the light, and by itself the program follows the mirrored way just as seldom: with 8 samples
 * often never, though what it shows is mostly bright sky. Here it goes that way MIRROR times as readily, and what it finds counts for
 * that much less. The same on average, and glass clears with half the samples */
pub fn with_mirrors(s: &str) -> String {
    const MIRROR: &str = "3.0";
    const SMOOTH: &str = "0.2"; // rougher than this, a surface gets its light from rays sent to the lights
    let end = |s: String, name: &str, last: &str, more: String| {
        let at = s.find(&format!("fn {name}(")).unwrap_or_else(|| panic!("no {name} in the program"));
        let at = at + s[at..].find(last).unwrap_or_else(|| panic!("{name} does not end in `{last}`"));
        format!("{}{more}\n{}", &s[..at], &s[at..])
    };
    // both are asked when a way is chosen and when it is weighed up, so the two agree
    let s = end(
        s.to_string(),
        "getLobeWeights",
        "return weights;",
        format!(
            "if ( surf.metalness < 0.5 ) {{
weights.clearcoat *= select( 1.0, {MIRROR}, surf.clearcoatRoughness < {SMOOTH} );
weights.specular *= select( 1.0, {MIRROR}, surf.roughness < {SMOOTH} );
let all = weights.clearcoat + weights.specular + weights.transmission + weights.diffuse;
if ( all > 0.0 ) {{ weights.clearcoat /= all; weights.specular /= all; weights.transmission /= all; weights.diffuse /= all; }}
}}"
        ),
    );
    end(
        s,
        "transmissionFresnel",
        "return result;",
        format!(
            "if ( surf.roughness < {SMOOTH} ) {{
let more = result.reflectProbability * {MIRROR};
result.reflectProbability = more / ( more + 1.0 - result.reflectProbability );
}}"
        ),
    )
}

/** which places for buffers and pictures the program really uses */
pub fn used(wgsl: &str) -> Vec<u32> {
    (0..64)
        .filter(|&b| {
            let l = line(wgsl, b);
            let name = if let Some(v) = l.find(" var ") {
                l[v + 5..].split_whitespace().next().unwrap().to_string()
            } else if !l.is_empty() {
                let at = wgsl.find(l).unwrap() + l.len();
                let v = at + wgsl[at..].find('>').unwrap() + 1;
                wgsl[v..].trim_start().split(|c: char| !c.is_alphanumeric() && c != '_').next().unwrap().to_string()
            } else {
                return false;
            };
            wgsl.matches(&name).count() > 1 + usize::from(wgsl.contains(&format!("{name}_sampler")) && !name.ends_with("_sampler"))
        })
        .collect()
}

/** where each number of the program's Material record is, counted in numbers, and how many there are */
pub fn material(wgsl: &str, field: &str) -> (usize, usize) {
    let at = wgsl.find("struct Material {").unwrap();
    let body = &wgsl[at + 17..at + wgsl[at..].find("};").unwrap()];
    let (mut n, mut found) = (0usize, None);
    for l in body.split(",\n") {
        let Some((name, ty)) = l.trim().split_once(':') else { continue };
        let (size, align) = match ty.trim() {
            "f32" | "i32" | "u32" => (1, 1),
            "vec2f" | "vec2<f32>" => (2, 2),
            "vec3f" | "vec3<f32>" => (3, 4),
            "vec4f" | "vec4<f32>" => (4, 4),
            "mat3x3f" | "mat3x3<f32>" => (12, 4),
            t => panic!("{t}"),
        };
        n = n.div_ceil(align) * align;
        if name.trim() == field {
            found = Some(n);
        }
        n += size;
    }
    (found.unwrap_or_else(|| panic!("no {field}")), n.div_ceil(4) * 4)
}

/** the same program, with the card's hardware finding what each ray hits */
pub fn with_hardware(wgsl: &str) -> String {
    let s = as_is(wgsl);
    let s = swap(&s, "raycastFirstHit", FIRST);
    let s = swap(&s, "raycastShadow", SHADOW);
    let s = swap(&s, "raycastVolumeHit", "fn raycastVolumeHit( shape: Ray, result: ptr<function, VolumeHit> ) -> bool { return false; }");
    let at = s.find("struct bvh_nodesStruct").unwrap();
    let end = at + s[at..].find("bvh_nodes : bvh_nodesStruct;").unwrap() + 28;
    format!("enable wgpu_ray_query;\n{}@binding( 3 ) @group( 0 ) var street : acceleration_structure;\n{}", &s[..at], &s[end..])
}

/** the same program for the processor: what stands between `walk_begin` and `walk_end` is asked of each thing a ray meets, see cpu.rs */
pub fn with_walks(wgsl: &str) -> String {
    let s = as_is(wgsl);
    let turn = |s: &str, flags: &str| {
        let q = s.replace("var rq: ray_query;", "var c: Met;").replace("c.instance_custom_data", "c.id").replace("c.primitive_index", "c.face").replace("rayQueryConfirmIntersection( &rq );", "c.take = 1u;").replace("continue;", "return_from_walk(); ");
        let a = q.find("rayQueryInitialize(").unwrap();
        let b = a + q[a..].find(';').unwrap() + 1;
        let q = format!("{}c.at = shape.origin; c.way = shape.direction; c.most = select( 1e30, shape.maxDist, shape.maxDist > 0.0 ); c.flags = {flags};{}", &q[..a], &q[b..]);
        let a = q.find("while (").unwrap();
        let b = q[a..].find("let c = rayQuery").map(|k| a + k).unwrap();
        let b2 = b + q[b..].find(';').unwrap() + 1;
        let end = b2 + q[b2..].find("\n\t}").unwrap();
        format!("{}walk_begin( &c ); {{{}\n\t}} walk_end( &c );{}", &q[..a], &q[b2..end], &q[end + 3..])
    };
    let first = turn(FIRST, "select( 0u, 2u, goes_on )").replace("let hit = rayQueryGetCommittedIntersection( &rq );", "").replace("hit.kind == RAY_QUERY_INTERSECTION_NONE", "c.hit == 0u").replace("hit.instance_custom_data", "c.id").replace("hit.primitive_index", "c.face").replace("hit.t", "c.most").replace("hit.bary", "c.bary");
    let shadow = turn(SHADOW, "1u").replace("rayQueryGetCommittedIntersection( &rq ).kind != RAY_QUERY_INTERSECTION_NONE", "c.hit != 0u");
    let s = swap(&s, "raycastFirstHit", &first);
    let s = swap(&s, "raycastShadow", &shadow);
    let s = swap(&s, "raycastVolumeHit", "fn raycastVolumeHit( shape: Ray, result: ptr<function, VolumeHit> ) -> bool { return false; }");
    let ask = "didHitSurface = raycastFirstHit( traceRay, &hitResult );";
    assert!(s.contains(ask), "no first ray in the program");
    let s = s.replacen(ask, &format!("goes_on = rayStart > 0.0;\n{ask}\ngoes_on = false;"), 1);
    let at = s.find("struct bvh_nodesStruct").unwrap();
    let end = at + s[at..].find("bvh_nodes : bvh_nodesStruct;").unwrap() + 28;
    format!("{}{MET}{}", &s[..at], &s[end..])
}
const MET: &str = "
struct Met { at: vec3f, most: f32, way: vec3f, flags: u32, barycentrics: vec2f, id: u32, face: u32, hit: u32, take: u32 }
var<private> goes_on : bool; // the ray went through something, and carries on as it was
fn walk_begin( c: ptr<function, Met> ) { ( *c ).hit = 0u; }
fn walk_end( c: ptr<function, Met> ) { ( *c ).hit = 0u; }
fn return_from_walk() { }
";

const FIRST: &str = "
fn faceOf( indices: vec3u, attributesOffset: u32 ) -> vec3f {
	let a = bvh_getVertexPosition( indices.x, attributesOffset );
	return cross( bvh_getVertexPosition( indices.y, attributesOffset ) - a, bvh_getVertexPosition( indices.z, attributesOffset ) - a );
}
fn sideOf( toLocal: mat4x4f, direction: vec3f, face: vec3f ) -> f32 {
	return sign( - dot( ( toLocal * vec4f( direction, 0.0 ) ).xyz, face ) );
}
fn raycastFirstHit( shape: Ray, result: ptr<function, PathTracerIntersectionResult> ) -> bool {
	var rq: ray_query;
	rayQueryInitialize( &rq, street, RayDesc( 0u, 0xFFu, 0.0, select( 1e30, shape.maxDist, shape.maxDist > 0.0 ), shape.origin, shape.direction ) );
	while ( rayQueryProceed( &rq ) ) {
		let c = rayQueryGetCandidateIntersection( &rq );
		let id = c.instance_custom_data;
		let attributes = bvh_objects.value[ id ].attributesOffset;
		let material = bvh_objects.value[ id ].materialIndex;
		let indices = bvh_getTriangleIndices( c.primitive_index, bvh_objects.value[ id ].indexOffset );
		var side = 0.0;
		if ( bvh_materials.value[ material ].side != 0.0 ) {
			side = sideOf( bvh_objects.value[ id ].inverseMatrixWorld, shape.direction, faceOf( indices, attributes ) );
		}
		let at = vec3f( 1.0 - c.barycentrics.x - c.barycentrics.y, c.barycentrics );
		if ( getHitOpacity( material, bvh_objects.value[ id ].color.a, indices, attributes, at, side ) > 0.0 ) {
			rayQueryConfirmIntersection( &rq );
		}
	}
	let hit = rayQueryGetCommittedIntersection( &rq );
	if ( hit.kind == RAY_QUERY_INTERSECTION_NONE ) { return false; }
	let id = hit.instance_custom_data;
	let indices = bvh_getTriangleIndices( hit.primitive_index, bvh_objects.value[ id ].indexOffset );
	let face = faceOf( indices, bvh_objects.value[ id ].attributesOffset );
	let toLocal = bvh_objects.value[ id ].inverseMatrixWorld;
	result.didHit = true;
	result.dist = hit.t;
	result.side = sideOf( toLocal, shape.direction, face );
	result.normal = normalize( ( transpose( toLocal ) * vec4f( result.side * normalize( face ), 0.0 ) ).xyz );
	result.barycoord = vec3f( 1.0 - hit.barycentrics.x - hit.barycentrics.y, hit.barycentrics );
	result.indices = vec4u( indices, hit.primitive_index );
	result.objectIndex = id;
	return true;
}
";

const SHADOW: &str = "
fn raycastShadow( shape: Ray, result: ptr<function, PathTracerIntersectionResult> ) -> bool {
	var rq: ray_query;
	rayQueryInitialize( &rq, street, RayDesc( 0x4u, 0xFFu, 0.0, select( 1e30, shape.maxDist, shape.maxDist > 0.0 ), shape.origin, shape.direction ) );
	while ( rayQueryProceed( &rq ) ) {
		let c = rayQueryGetCandidateIntersection( &rq );
		let id = c.instance_custom_data;
		let attributes = bvh_objects.value[ id ].attributesOffset;
		let material = bvh_objects.value[ id ].materialIndex;
		let indices = bvh_getTriangleIndices( c.primitive_index, bvh_objects.value[ id ].indexOffset );
		let at = vec3f( 1.0 - c.barycentrics.x - c.barycentrics.y, c.barycentrics );
		let alpha = bvh_objects.value[ id ].color.a;
		let opacity = getHitOpacity( material, alpha, indices, attributes, at, 0.0 );
		if ( opacity <= 0.0 ) { continue; }
		if ( bvh_objects.value[ id ].visibleToShadowRays == 0u ) {
			let side = sideOf( bvh_objects.value[ id ].inverseMatrixWorld, shape.direction, faceOf( indices, attributes ) );
			let sideOpacity = getHitOpacity( material, alpha, indices, attributes, at, side );
			result.skippedOcclusion += ( 1.0 - result.skippedOcclusion ) * sideOpacity * ( 1.0 - getHitTransmission( material, indices, attributes, at ) );
			continue;
		}
		if ( opacity < 1.0 ) {
			result.occlusion += ( 1.0 - result.occlusion ) * opacity;
			continue;
		}
		rayQueryConfirmIntersection( &rq );
	}
	return rayQueryGetCommittedIntersection( &rq ).kind != RAY_QUERY_INTERSECTION_NONE;
}
";

/** the shapes in two halves, for cards (and the stand-in without a card) that cannot hand a program this much at once */
pub fn in_halves(s: &str, half: usize) -> String {
    let at = s.find("@binding( 6 )").unwrap();
    let mut out = s.replace("let attributes = &bvh_geometry.value;", "");
    for from in ["bvh_geometry.value[", "( *attributes )["] {
        while let Some(i) = out.find(from) {
            let end = i + out[i..].find(']').unwrap();
            out.replace_range(end..end + 1, ")");
            out.replace_range(i..i + from.len(), "numberAt(");
        }
    }
    out.insert_str(at, &format!("@binding( 40 ) @group( 0 ) var<storage, read> bvh_geometry2 : bvh_geometryStruct;\nfn numberAt( i: u32 ) -> u32 {{ if ( i < {half}u ) {{ return bvh_geometry.value[ i ]; }} return bvh_geometry2.value[ i - {half}u ]; }}\n"));
    out
}
