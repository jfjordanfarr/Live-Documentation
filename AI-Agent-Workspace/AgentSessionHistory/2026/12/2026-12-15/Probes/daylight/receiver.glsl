  // Plain keeps every architectural light, but removes the marker for an outside entry.
  // 0=current, 1=plain, 2=metal, 3=fluorescence, 4=glaze. View-space normals in both sphere programs.
  if (uFinish > 1.5 && spDimGate > 0.001 && uWindows > 0) {
    float spill = 0.0;
    for (int i=0; i<12; ++i) {
      if (i>=uWindows) break;
      vec3 source = (viewMatrix * vec4(uMouth[i].xyz,1.)).xyz;
      vec3 toward = source + vViewPosition;
      float distanceToLight = max(0.001,length(toward));
      vec3 L = toward / distanceToLight;
      float mu = dot(spNormal,L);
      if (abs(vDoorway-float(i+1))>0.4) {
        // At most one quiet glint on ordinary neighbours where a real shaft crosses them.
        vec3 delta = mat3(viewMatrix) * (uFar[i].xyz - uMouth[i].xyz);
        float along = dot(-toward, delta) / max(dot(delta,delta),0.01);
        float radius = mix(max(10.,uMouth[i].w*.48),uFar[i].w,clamp(along,0.,1.));
        float radial = length(-toward-delta*along);
        float inside = (1.-smoothstep(0.20,1.,radial/radius)) * smoothstep(0.,.08,along) * (1.-smoothstep(.9,1.,along));
        spill = max(spill,inside * max(mu,0.));
        continue;
      }
      float facing = smoothstep(-.08, .68, mu);
      vec3 sky = mix(uDoorwayWash, uDoorwayBeam, .52);
      float viewRim = pow(1.0 - spNdotV,1.7);
      if (uFinish < 2.5 || uFinish > 3.5) {
        // Broad brushed shoulder with a smaller highlight. Orient the half-vector lobe in
        // the window's own frame. No scene capture or reflection textures.
        vec3 frame = mat3(viewMatrix)*uFacing[i].xyz;
        vec3 H = (L + spViewDir) / max(length(L+spViewDir),0.0001);
        vec3 tangent = normalize(cross(spUpView,frame));
        vec3 deltaN = spNormal - H;
        float w = clamp(uMouth[i].w/distanceToLight,.08,.70);
        float h = clamp(uFacing[i].w/distanceToLight,.14,1.);
        vec2 q = vec2(dot(deltaN,tangent),dot(deltaN,spUpView)) / (vec2(.079,.10) + vec2(w,h)*.24);
        float core = exp2(-dot(q,q) - pow(abs(dot(deltaN,frame)),2.)*26.);
        float shoulder = pow(max(dot(spNormal,H),0.),10.);
        float glancing = smoothstep(-.04,.22,mu);
        vec3 silver = mix(sky,vec3(1.),.34);
        if (uFinish < 2.5) {
          outgoingLight *= mix(1.,.64+.28*facing,spDimGate);
          outgoingLight += spDimGate * (
              (.12 + .18 * viewRim) * facing * sky
              + glancing * (.32 * shoulder * sky + 1.56 * core * silver));
        } else {
          // Preserve the body colour in shade. Broad warm/cool scatter remains on the
          // window side even as the smaller pool of specular light moves with the eye.
          float scatter = smoothstep(-.26,.88,mu);
          float edge = smoothstep(-.25,.40,mu)*viewRim;
          // Almost backlit, the visible lit face dwindles to a crescent. Soften the
          // incidence cutoff at the limb where a broad window still reaches the surface.
          float back = smoothstep(0.,.76,-dot(spViewDir,L));
          float limb = back * (1.-smoothstep(.08,.48,spNdotV)) * smoothstep(-.38,.13,mu);
          float intensity = (.49*scatter + .27*edge + .34*glancing*shoulder + .72*limb);
          vec3 coating = mix(uDoorwayWash, uDoorwayBeam, .31);
          outgoingLight = mix(outgoingLight, coating*1.12, min(.84, intensity)*spDimGate);
          outgoingLight += spDimGate*glancing*core*(.82*silver + .52*vec3(1.));
        }
      } else {
        // Tinted broad direct response plus soft internal scattering at the silhouette.
        float wrap = smoothstep(-.60, .82, mu);
        float edge = pow(1.-spNdotV,1.10) * (.21+.79*wrap);
        vec3 pigment = mix(sky, uDoorwayBeam,.45);
        float energy = spDimGate*(.48 * wrap + .34 * edge + .16 * facing);
        outgoingLight = mix(outgoingLight, pigment * 1.60, clamp(energy,0.,.80));
        outgoingLight += spDimGate * edge * .65 * mix(uDoorwayWash,vec3(1.),.30);
      }
    }
    outgoingLight += spDimGate * spill * uDoorwayWash * 0.046;
  }
