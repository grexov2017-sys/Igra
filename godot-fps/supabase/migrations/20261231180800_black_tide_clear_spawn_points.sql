UPDATE public.black_tide_map_geometry_manifest SET spawns=jsonb_set(spawns,'{2}','[-52,0,48]'::jsonb) WHERE map_id='airport';
UPDATE public.black_tide_map_geometry_manifest SET spawns=jsonb_set(jsonb_set(spawns,'{0}','[-50,0,-43]'::jsonb),'{2}','[-50,0,-19]'::jsonb) WHERE map_id='desert';
UPDATE public.black_tide_map_geometry_manifest SET spawns=jsonb_set(spawns,'{0}','[52,0,-43]'::jsonb) WHERE map_id='factory';
UPDATE public.black_tide_map_geometry_manifest SET spawns=jsonb_set(spawns,'{1}','[-52,0,48]'::jsonb) WHERE map_id='old_town';
UPDATE public.black_tide_map_geometry_manifest SET spawns=jsonb_set(spawns,'{3}','[52,0,-43]'::jsonb) WHERE map_id='rooftops';
UPDATE public.black_tide_map_geometry_manifest SET spawns=jsonb_set(spawns,'{2}','[40,0,20]'::jsonb) WHERE map_id='station';
