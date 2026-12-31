shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;

uniform vec4 base_color : source_color = vec4(0.063, 0.094, 0.141, 1.0);
uniform sampler2D albedo_map : source_color, repeat_enable;
uniform sampler2D micro_normal : hint_normal, repeat_enable;
uniform sampler2D roughness_map : hint_roughness_r, repeat_enable;
uniform sampler2D dirt_mask : hint_default_white, repeat_enable;
uniform bool use_albedo_map = false;
uniform bool use_normal_map = false;
uniform bool use_roughness_map = false;
uniform bool use_dirt_mask = false;
uniform float metallic : hint_range(0.0, 1.0) = 0.45;
uniform float roughness : hint_range(0.04, 1.0) = 0.55;
uniform float micro_strength : hint_range(0.0, 2.0) = 0.65;
uniform float edge_wear : hint_range(0.0, 1.0) = 0.38;
uniform float dirt_strength : hint_range(0.0, 1.0) = 0.42;
uniform float anisotropy_strength : hint_range(0.0, 1.0) = 0.35;
uniform float visor_reflectivity : hint_range(0.0, 1.0) = 0.0;
uniform vec4 wear_color : source_color = vec4(0.34, 0.39, 0.42, 1.0);
uniform vec4 dirt_color : source_color = vec4(0.045, 0.052, 0.055, 1.0);
uniform vec4 rim_color : source_color = vec4(0.18, 0.78, 0.72, 1.0);
uniform float rim_strength : hint_range(0.0, 2.0) = 0.28;

void fragment() {
    vec3 texel = vec3(1.0);
    if (use_albedo_map) { texel = texture(albedo_map, UV).rgb; }
    float dirt = 0.0;
    if (use_dirt_mask) { dirt = texture(dirt_mask, UV).r * dirt_strength; }
    float edge = pow(1.0 - clamp(dot(normalize(NORMAL), normalize(VIEW)), 0.0, 1.0), 2.8) * edge_wear;
    vec3 surface = mix(base_color.rgb * texel.rgb, dirt_color.rgb, dirt);
    surface = mix(surface, wear_color.rgb, clamp(edge, 0.0, 0.72));
    ALBEDO = surface;
    METALLIC = metallic;
    float rough_sample = 1.0;
    if (use_roughness_map) { rough_sample = texture(roughness_map, UV).r; }
    ROUGHNESS = clamp(roughness * rough_sample, 0.04, 1.0);
    if (use_normal_map) {
        NORMAL_MAP = texture(micro_normal, UV).rgb;
        NORMAL_MAP_DEPTH = micro_strength;
    }
    ANISOTROPY = anisotropy_strength;
    CLEARCOAT = visor_reflectivity;
    CLEARCOAT_GLOSS = mix(0.66, 0.92, visor_reflectivity);
    float rim = pow(1.0 - clamp(dot(normalize(NORMAL), normalize(VIEW)), 0.0, 1.0), 3.2);
    EMISSION = rim_color.rgb * rim * rim_strength;
}
