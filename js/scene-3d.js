import Lenis from 'https://unpkg.com/lenis@1.3.23/dist/lenis.mjs';
  import * as THREE from 'three';
  import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
  import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
  import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
  import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
  import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
  import { BloomPass } from 'three/addons/postprocessing/BloomPass.js';
  import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
  import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
  import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

  // #region Helpers

  const wrap = (value, min, max) => {
    const size = max - min;
    return ((((value - min) % size) + size) % size) + min;
  };

  const clamp = (value, min, max) => {
    return Math.min(Math.max(value, min), max);
  };

  const lerp = (a, b, t) => {
    return a + (b - a) * t;
  };

  const round = (value, step) => {
    return Math.round(value / step) * step;
  };

  const toArray = (item) => {
    if (Array.isArray(item)) return item;
    if (item instanceof NodeList || item instanceof HTMLCollection) return Array.from(item);
    else return [item];
  };

  const on = (els, events, callback) => {
    if (typeof els === 'string' || els instanceof String) {
      els = document.querySelectorAll(els);
    }
    toArray(els).forEach((el, i) => {
      events.split(' ').forEach((event) => {
        if (typeof el === 'object' && el.hasOwnProperty(event) && el[event].connect) el[event].connect(callback);
        else el.addEventListener(event, callback);
      });
    });
  };

  const off = (els, events, callback) => {
    if (typeof els === 'string' || els instanceof String) {
      els = document.querySelectorAll(els);
    }
    toArray(els).forEach((el, i) => {
      events.split(' ').forEach((event) => {
        if (typeof el === 'object' && el.hasOwnProperty(event) && el[event].disconnect) el[event].disconnect(callback);
        el.removeEventListener(event, callback);
      });
    });
  };

  const signal = () => {
    const callbacks = [];
    const connect = (callback) => callbacks.push(callback);
    const disconnect = (callback) => callbacks.splice(callbacks.indexOf(callback), 1);
    const emit = (data) => callbacks.forEach((callback) => callback(data));
    return { connect, disconnect, emit };
  };

  function debounce(callback, limit, isImmediate = false) {
    var timeout;
    return function () {
      var context = this,
        args = arguments;
      var later = function () {
        timeout = null;
        if (!isImmediate) callback.apply(context, args);
      };
      var callNow = isImmediate && !timeout;
      clearTimeout(timeout);
      timeout = setTimeout(later, limit);
      if (callNow) callback.apply(context, args);
    };
  }

  const closest = (items, goal, map, check) => {
    let dist = Infinity;
    let index = -1;
    if (!check) check = (goal, value, dist) => Math.abs(value - goal) < Math.abs(dist - goal);
    items.forEach((value, i) => {
      if (map) {
        value = map(value);
      }
      if (check(goal, value, dist)) {
        dist = value;
        index = i;
      }
    });
    return {
      diff: Math.abs(goal - dist),
      index,
    };
  };

  // #endregion Helpers
  // #region Device Profile

  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const lowPower = isIOS || window.innerWidth < 1024;

  // #endregion Device Profile
  // #region Setup

  const app = {
    ready: signal(),
  };

  const lenis = new Lenis({
    autoRaf: false,
    infinite: true,
    syncTouch: true,
    duration: 1.8,
    lerp: 0.05,
    smoothWheel: true,
    wheelMultiplier: 0.85,
  });

  window.lenis = lenis;

  // #endregion Setup
  // #region Scroll

  const scroll = {
    position: 0,
  };

  scroll.wrapped = (position) => {
    return wrap(position, 0, lenis.dimensions.scrollHeight - lenis.dimensions.height);
  };

  scroll.to = (pos, options) => {
    if (pos !== 0) pos -= 10;
    lenis.scrollTo(pos, options);
  };

  scroll.distanceTo = (target, position = scroll.position) => {
    const min = position;
    const max = position - lenis.dimensions.scrollHeight + lenis.dimensions.height;
    if (Math.abs(max - target) < Math.abs(min - target)) return Math.abs(max - target);
    else return Math.abs(min - target);
  };

  lenis.on('scroll', (e) => {
    scroll.position = scroll.wrapped(lenis.animatedScroll);
  });

  scroll.snap = (position = scroll.position) => {
    if (window.innerWidth < 1024) return;
    const found = closest(section.items, position, (item) => item.top);
    if (found.index >= 0 && section.items[found.index].snap) scroll.to(section.items[found.index].top);
    else if (scroll.distanceTo(section.items[0].top, position) < section.items[0].height / 2) {
      scroll.to(section.items[0].top);
    }
  };

  on(
    window,
    'scroll',
    debounce(() => scroll.snap(), 250),
  );
  on(
    window,
    'scrollend',
    debounce(() => scroll.snap(), 50),
  );

  // #endregion Scroll
  // #region Carousel State

  const canLabels = [
    {
      name: 'Obsidian Black',
      color: 0x121214,
      shellColor: 0x141416,
      metalColor: 0x28282e,
      cushionColor: 0x101012,
      metalness: 0.05,
      roughness: 0.92,
      clearcoat: 0.0,
    },
    {
      name: 'Arctic White',
      color: 0xf4f4f5,
      shellColor: 0xf8fafc,
      metalColor: 0xe2e8f0,
      cushionColor: 0xd8dee9,
      metalness: 0.1,
      roughness: 0.55,
      clearcoat: 0.15,
    },
    {
      name: 'Rose Copper',
      color: 0xc87556,
      shellColor: 0xc87556,
      metalColor: 0xdf7a59,
      cushionColor: 0x2b1e1a,
      metalness: 0.65,
      roughness: 0.45,
      clearcoat: 0.1,
    },
    {
      name: 'Steel Gray',
      color: 0x64748b,
      shellColor: 0x5a6270,
      metalColor: 0x94a3b8,
      cushionColor: 0x1e242d,
      metalness: 0.65,
      roughness: 0.45,
      clearcoat: 0.1,
    },
    {
      name: 'Ocean Blue',
      color: 0x1e3a8a,
      shellColor: 0x1d3557,
      metalColor: 0x3a608f,
      cushionColor: 0x0c192c,
      metalness: 0.55,
      roughness: 0.45,
      clearcoat: 0.1,
    },
    {
      name: 'Matte Graphite',
      color: 0x27272a,
      shellColor: 0x28292d,
      metalColor: 0x4b4d53,
      cushionColor: 0x17181a,
      metalness: 0.2,
      roughness: 0.85,
      clearcoat: 0.0,
    },
  ];
  window.headphoneFinishes = canLabels;

  const cans = [];

  let carousel = {
    spacing: 3.5,
    target: 0,
    position: 0,
    index: 0,
    lastIndex: 0,
    lastPosition: 0,
    delta: 0,
    offset: 0,
  };

  carousel.getRounded = () => {
    return round(carousel.target + carousel.offset, carousel.spacing) - carousel.offset;
  };

  carousel.getIndex = (wrapped = true) => {
    const index = round((carousel.position + carousel.offset) / carousel.spacing, 1);
    if (wrapped) return wrap(index, 0, canLabels.length);
    return index;
  };

  carousel.goTo = (index) => {
    const count = canLabels.length;
    const currentTargetIndex = Math.round((carousel.target + carousel.offset) / carousel.spacing);
    let diff = ((index - currentTargetIndex) % count + count) % count;
    if (diff > count / 2) diff -= count;
    const resolvedIndex = currentTargetIndex + diff;
    carousel.target = resolvedIndex * carousel.spacing - carousel.offset;
  };

  carousel.previous = () => {
    const currentTargetIndex = Math.round((carousel.target + carousel.offset) / carousel.spacing);
    carousel.goTo(currentTargetIndex - 1);
  };

  carousel.next = () => {
    const currentTargetIndex = Math.round((carousel.target + carousel.offset) / carousel.spacing);
    carousel.goTo(currentTargetIndex + 1);
  };

  carousel.changed = signal();
  carousel.indexChanged = carousel.changed;

  window.carousel = carousel;

  // #endregion Carousel State
  // #region Camera

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, window.innerWidth / window.innerHeight, 0.1, 1000);

  // #endregion Camera
  // #region Renderer

  const mainEl = document.querySelector('main');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  // DPR 2 sur mobile : net (le crénelage venait du DPR 1 + SMAA coupé), tout en restant ~44% des pixels natifs.
  let pixelRatio = lowPower ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1.5);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);

  THREE.ColorManagement.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  mainEl.appendChild(renderer.domElement);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  // #endregion Renderer
  // #region Environment

  const pink = new THREE.Color(0xffffff);
  const white = new THREE.Color(0xffffff);

  const tint = {
    color: { value: pink },
    strength: { value: 1 },
  };

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  // Original hdri2.hdr is hosted on a CDN that is not reachable from here,
  // so a small procedural studio-light scene stands in for it, built the
  // same way three.js's own RoomEnvironment helper builds one.
  const buildStudioEnvironment = () => {
    const envScene = new THREE.Scene();
    const geometry = new THREE.PlaneGeometry();

    const addPanel = (color, x, y, z, w, h) => {
      const material = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, 1);
      mesh.lookAt(0, y, 0);
      envScene.add(mesh);
    };

    addPanel(0xffffff, -6, 4, 6, 6, 6);
    addPanel(0x8fa4ff, 6, -2, 4, 5, 8);
    addPanel(0xffddb0, 0, 6, -6, 8, 4);
    envScene.add(
      new THREE.Mesh(new THREE.SphereGeometry(30), new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide })),
    );

    return pmremGenerator.fromScene(envScene, 0.04).texture;
  };

  scene.environment = buildStudioEnvironment();

  const environment = {
    setColor: async (color1, color2) => {
      tint.color.value = new THREE.Color(color1);
      document.documentElement.style.setProperty('--tint1', color1);
      if (color2) document.documentElement.style.setProperty('--tint2', color2);
    },
  };

  function applyEnvironmentTint(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.tintColor = tint.color;
      shader.uniforms.tintStrength = tint.strength;
      shader.fragmentShader =
        `
		uniform vec3 tintColor;
		uniform float tintStrength;
		` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
		#include <lights_fragment_end>
		reflectedLight.indirectDiffuse *= tintColor * tintStrength;
		reflectedLight.indirectSpecular *= tintColor * tintStrength;
		`,
      );
      material.userData.shader = shader;
    };
  }

  // #endregion Environment
  // #region Material Factory

  // Sur mobile : Standard (pas de clearcoat/sheen) → fragment shader bien plus léger.
  const makeMaterial = (params) => {
    if (lowPower) {
      const { clearcoat, clearcoatRoughness, sheen, sheenRoughness, sheenColor, ior, reflectivity, ...std } = params;
      return new THREE.MeshStandardMaterial(std);
    }
    return new THREE.MeshPhysicalMaterial(params);
  };

  // #endregion Material Factory
  // Soft studio ambient & fill lighting — clean, balanced, no harsh hotspots or glare
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x14141a, 1.25);
  scene.add(hemiLight);

  const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.55);
  dirLight1.position.set(0, 3, 6);
  scene.add(dirLight1);

  const dirLight2 = new THREE.DirectionalLight(0xffeedd, 0.28);
  dirLight2.position.set(-5, 2, 4);
  scene.add(dirLight2);

  const dirLight3 = new THREE.DirectionalLight(0xddf0ff, 0.28);
  dirLight3.position.set(5, -1, 4);
  scene.add(dirLight3);

  // Spotlights disabled to avoid harsh specular highlights on model
  const spot1 = new THREE.SpotLight(white, 0, 8, Math.PI / 4, 1, 0.1);
  spot1.position.set(0, 3.5, 0);
  spot1.target.position.set(0, 0, 1);
  scene.add(spot1);
  scene.add(spot1.target);

  const spot2 = new THREE.SpotLight(white, 0, 8, Math.PI / 3, 1, 0.1);
  spot2.position.set(0, -3, 2);
  spot2.target.position.set(0, 0, 1.8);
  scene.add(spot2);
  scene.add(spot2.target);

  const spot3Intensity = 0;
  const spot3Distance = 15;
  const spot3 = new THREE.SpotLight(white, spot3Intensity, spot3Distance, Math.PI / 8, 1, 0.1);
  spot3.map = new THREE.TextureLoader().load('https://cdn.prod.website-files.com/69fb53371d5b8e9c3f4e4c69/6a0dda5d7623b3bbf4dd327a_72448b0503e6054a4c92df14f52d7eef_spot-mask.avif');
  spot3.position.set(0, 3, 5);
  spot3.target.position.set(0, 0.5, 0);
  scene.add(spot3);
  scene.add(spot3.target);

  const renderPass = new RenderPass(scene, camera);

  // #endregion Lights
  // #region Passes

  const resolution = new THREE.Vector2(window.innerWidth * 0.5, window.innerHeight * 0.5);
  const bloomPass = new UnrealBloomPass(resolution, 0.1, 0.1, 1);
  const smaaPass = new SMAAPass();
  const outputPass = new OutputPass();

  // #endregion Passes
  // #region Composers

  const finalRenderTarget = new THREE.WebGLRenderTarget(
    window.innerWidth * pixelRatio,
    window.innerHeight * pixelRatio,
    {
      type: lowPower ? THREE.UnsignedByteType : THREE.HalfFloatType,
      samples: 0,
    },
  );
  const finalComposer = new EffectComposer(renderer, finalRenderTarget);
  finalComposer.addPass(renderPass);
  if (!lowPower) finalComposer.addPass(bloomPass);
  finalComposer.addPass(outputPass);
  if (!lowPower) finalComposer.addPass(smaaPass);

  // #endregion Composers
  // #region Base

  const loadingManager = new THREE.LoadingManager();
  window.__assetsProgress = 0;
  window.__assetsLoaded = false;
  loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
    const pct = Math.min(Math.round((itemsLoaded / itemsTotal) * 98), 98);
    window.__assetsProgress = pct;
    window.dispatchEvent(new CustomEvent('assets:progress', { detail: { progress: pct } }));
  };
  loadingManager.onLoad = () => {
    window.__assetsProgress = 100;
    window.__assetsLoaded = true;
    window.dispatchEvent(new CustomEvent('assets:progress', { detail: { progress: 100 } }));
  };

  const gltfLoader = new GLTFLoader(loadingManager);

  const darkMaterial = new THREE.MeshBasicMaterial({ color: 'black' });
  const baseMaterial = makeMaterial({
    color: 0xababab,
    metalness: 0.9,
    roughness: 0.3,
    sheen: 0.3,
    sheenRoughness: 0.2,
    sheenColor: 0xffffff,
    reflectivity: 1,
    ior: 2,
    envMapIntensity: 0.1,
  });
  applyEnvironmentTint(baseMaterial);

  // Original base.glb (a two-piece display ring) is hosted on the same
  // unreachable CDN, so it is replaced with an equivalent procedural ring
  // pair using the same material and the same two-child structure the
  // Hoops: 2 large procedural resonance rings that pass completely over/around
  // the headphones without penetrating or clipping through the geometry or UI.
  const base = new THREE.Group();
  const ringGeometry = new THREE.TorusGeometry(4.15, 0.042, 24, 128);
  const hoopMaterial = makeMaterial({
    color: 0xf8fafc,
    metalness: 0.95,
    roughness: 0.14,
    sheen: 0.8,
    sheenColor: 0x60a5fa,
    emissive: 0x0f172a,
    emissiveIntensity: 0.45,
    reflectivity: 1,
    ior: 2.2,
    envMapIntensity: 1.3,
  });
  applyEnvironmentTint(hoopMaterial);

  const ringTop = new THREE.Mesh(ringGeometry, hoopMaterial);
  const ringBottom = new THREE.Mesh(ringGeometry, hoopMaterial);
  ringTop.rotation.x = Math.PI / 2;
  ringBottom.rotation.x = Math.PI / 2;
  base.add(ringTop);
  base.add(ringBottom);
  scene.add(base);

  // #endregion Base
  // #region Cans

  // High-performance loading: Load exactly 2 models (headphone 400KB + bose 13MB)
  // Dropping hyperx (28MB) keeps downloads fast while providing rich model variety.
  const [headphoneGltf, boseGltf] = await Promise.all([
    gltfLoader.loadAsync('./assets/models/horizon-base/scene.gltf'),
    gltfLoader.loadAsync('./assets/models/horizon-pro/scene.gltf'),
  ]);

  // Bounding-box normalization: scale model so its largest dimension = targetSize.
  const normalizeModel = (root, targetSize = 5.8) => {
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const s = targetSize / maxDim;
    root.scale.setScalar(s);
    root.position.sub(center.multiplyScalar(s));
    const wrapper = new THREE.Group();
    wrapper.add(root);
    return wrapper;
  };

  // Convert headphoneGltf from SkinnedMeshes to standard Meshes for flawless cloning.
  const unskinnedHeadphone = new THREE.Group();
  headphoneGltf.scene.updateMatrixWorld(true);
  headphoneGltf.scene.traverse((child) => {
    if (child.isMesh) {
      const mesh = new THREE.Mesh(child.geometry, child.material);
      mesh.name = child.name;
      unskinnedHeadphone.add(mesh);
    }
  });

  const headphoneTemplate = normalizeModel(unskinnedHeadphone, 5.8);
  headphoneTemplate.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = false;
    child.receiveShadow = false;
  });

  const boseTemplate = normalizeModel(boseGltf.scene, 5.8);
  boseTemplate.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = false;
    child.receiveShadow = false;
  });

  // Exactly 2 models used 3 times each with distinct colors across the 6 finishes:
  // Model 1 (headphoneTemplate) -> Finishes 0: Obsidian Black, 1: Arctic White, 2: Rose Copper
  // Model 2 (boseTemplate)      -> Finishes 3: Steel Gray,    4: Ocean Blue,   5: Matte Graphite
  const createCan = async (finish, index) => {
    const isModel1 = index < 3;
    const template = isModel1 ? headphoneTemplate : boseTemplate;
    const can = template.clone(true);

    can.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const matName = (child.material.name || '').toLowerCase();
      const material = child.material.clone();

      if (isModel1) {
        if (matName.includes('mousegray') || matName.includes('mouseblack')) {
          // Outer ear cups & headband shell
          material.color = new THREE.Color(finish.shellColor);
          material.metalness = finish.metalness;
          material.roughness = finish.roughness;
          material.clearcoat = finish.clearcoat;
          material.clearcoatRoughness = 0.15;
        } else if (matName.includes('metalszary')) {
          // High-polish metal sliders, pivot hinges & brackets
          material.color = new THREE.Color(finish.metalColor);
          material.metalness = 0.88;
          material.roughness = 0.28;
        } else if (matName.includes('ekoskora')) {
          // Supple memory foam ear cushions & headband leather - matte non-reflective
          material.color = new THREE.Color(finish.cushionColor);
          material.roughness = 0.98;
          material.metalness = 0.0;
          material.clearcoat = 0.0;
          material.roughnessMap = null;
          if (material.normalScale) material.normalScale.set(0.08, 0.08);
        } else if (matName.includes('foam')) {
          // Inner acoustic mesh
          material.color = new THREE.Color(finish.cushionColor).multiplyScalar(0.75);
          material.roughness = 0.98;
          material.metalness = 0.0;
          material.roughnessMap = null;
        } else {
          material.color = new THREE.Color(finish.shellColor);
        }
      } else {
        // Model 2 (Bose QC35) custom finish colors
        if (finish.name === 'Steel Gray') {
          material.color = new THREE.Color(0xb0bec5);
          material.metalness = 0.85;
          material.roughness = 0.35;
        } else if (finish.name === 'Ocean Blue') {
          material.color = new THREE.Color(0x2563eb);
          material.metalness = 0.7;
          material.roughness = 0.35;
        } else {
          // Matte Graphite
          material.color = new THREE.Color(0x374151);
          material.metalness = 0.35;
          material.roughness = 0.6;
        }
      }

      material.envMapIntensity = 0.18;
      child.material = material;
      applyEnvironmentTint(child.material);
    });

    scene.add(can);
    can.rotation.z = (Math.PI / 360) * 45;
    return can;
  };

  const promises = [];
  canLabels.forEach((finish, i) => {
    promises.push(createCan(finish, i));
  });

  // Keep exactly the 6 distinct finishes without duplicate clones to prevent clustering
  await Promise.all(promises).then((items) => {
    items.forEach((item) => {
      cans.push(item);
    });
  });

  // #endregion Cans
  // #region Raycaster

  const raycast = new THREE.Raycaster();
  on(window, 'click', (e) => {
    if (pointer.prevent || swipe.direction != 0 || scroll.position > section.items[1].top) return;
    const mouse = new THREE.Vector2();
    mouse.x = (e.clientX / renderer.domElement.clientWidth) * 2 - 1;
    mouse.y = -(e.clientY / renderer.domElement.clientHeight) * 2 + 1;

    raycast.setFromCamera(mouse, camera);

    cans.forEach((can, i) => {
      if (raycast.intersectObject(can, true).length > 0) {
        const delta = Math.round(can.position.x / carousel.spacing);

        if (delta > 0) carousel.next();
        if (delta < 0) carousel.previous();
        if (delta == 0)
          scroll.to(section.items[1].top, {
            duration: wheelPager.slowIndexes.includes(0) ? wheelPager.durationSlow : wheelPager.durationFast,
            easing: (t) => 1 - Math.pow(1 - t, 3),
          });
      }
    });
  });

  // #endregion Raycaster
  // #region Cursor

  const isInGamme = () => {
    return scroll.position < section.items[1].top;
  };

  on(window, 'mousemove', (e) => {
    if (!isInGamme()) {
      document.body.style.cursor = '';
      return;
    }

    if (swipe.holding && swipe.direction === 1) {
      document.body.style.cursor = 'grabbing';
      return;
    }

    const mouse = new THREE.Vector2();
    mouse.x = (e.clientX / renderer.domElement.clientWidth) * 2 - 1;
    mouse.y = -(e.clientY / renderer.domElement.clientHeight) * 2 + 1;
    raycast.setFromCamera(mouse, camera);

    let hoverActive = false;
    cans.forEach((can, i) => {
      if (raycast.intersectObject(can, true).length > 0) {
        const canIndex = i % canLabels.length;
        if (canIndex === carousel.index) hoverActive = true;
      }
    });

    document.body.style.cursor = hoverActive ? 'pointer' : 'grab';
  });

  on(window, 'mouseup touchend', () => {
    if (isInGamme()) document.body.style.cursor = 'grab';
  });

  // #endregion Cursor
  // #region Sections

  const section = {
    items: [],
  };

  section.getIndex = () => {
    return closest(section.items, scroll.position, (item) => item.top).index;
  };

  section.previous = () => {
    const index = section.getIndex();
    section.goTo(index - 1);
  };

  section.next = () => {
    const index = section.getIndex();
    section.goTo(index + 1);
  };

  section.goTo = (index) => {
    scroll.to(section.items[index % (section.items.length - 1)].top);
  };

  section.resize = () => {
    section.items.length = 0;
    let top = 0;
    document.querySelectorAll('section').forEach((el, i) => {
      const height = el.clientHeight;
      let snap = i < 2;
      if (window.innerWidth < 1024) {
        snap = i < 6;
      }
      section.items.push({
        el: el,
        top: top,
        height: height,
        snap: snap,
      });
      top += height;
    });
  };

  section.resize();

  // #endregion Sections
  // #region Swipe State
  // IMPORTANT : `swipe` doit être déclaré AVANT createTimeline(), car la timeline
  // référence `swipe` via tl.set(swipe, {active}). Sinon :
  // ReferenceError: Cannot access 'swipe' before initialization.
  // swipe.active est piloté par la timeline (mécanisme du collègue) ; pas de listener scroll concurrent.

  const swipe = {
    active: true,
    holding: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    deltaX: 0,
    deltaY: 0,
    direction: 0,
  };

  // #endregion Swipe State
  // #region Timeline

  const data = {
    camPosX: 0,
    camPosY: 0,
    camPosZ: 22,
    camRotX: 0,
    camRotY: 0,
    camRotZ: 0,
    fov: 22,
    canScale: 1.15,
    canPosX: 0,
    canPosY: 0,
    canPosZ: 0,
    canRotX: 0,
    canRotY: 0,
    canRotZ: 0,
    canSpin: 0,
    spacing: 3.8,
    wave: 1,
    swirl: 0,
    baseOffset: 3.45, // Hoops frame completely around headphone with zero penetration
    lightIntensity: 45,
    lightWidth: 1.2,
    tintStrength: 1,
    spotIntensity: 0,
    spotY: 3,
    pointerInfluence: 0.15,
    swipeSpeed: 0.8,
  };

  const startData = JSON.parse(JSON.stringify(data));

  const createTimeline = () => {
    let i = 0;
    const tl = gsap.timeline({
      defaults: {
        ease: 'sine.inOut',
      },
    });

    // Taste - smooth 3/4 showcase angle
    tl.to(data, {
      camPosX: 0,
      camPosY: -0.2,
      camPosZ: 15,
      camRotX: (Math.PI / 180) * -3,
      camRotY: (Math.PI / 180) * 4,
      camRotZ: 0,
      fov: 24,
      canScale: 1.15,
      canPosX: 0,
      canPosY: -0.2,
      canPosZ: 0,
      canRotX: (Math.PI / 180) * -8,
      canRotY: (Math.PI / 180) * 18,
      canRotZ: (Math.PI / 180) * 5,
      canSpin: 0,
      spacing: 3.8,
      wave: 0,
      swirl: 0,
      baseOffset: 3.45,
      lightIntensity: 45,
      lightWidth: 1.2,
      tintStrength: 1,
      spotIntensity: 10,
      spotY: 3,
      pointerInfluence: 0.15,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    tl.set(swipe, { active: false });

    // Advantage 1 - Smooth showcase angle
    tl.to(data, {
      camPosX: 0,
      camPosY: -0.8,
      camPosZ: 15,
      camRotX: (Math.PI / 180) * 4,
      camRotY: 0,
      camRotZ: 0,
      fov: 22,
      canScale: 1.1,
      canPosX: 0,
      canPosY: -0.3,
      canPosZ: 0,
      canRotX: (Math.PI / 180) * 5,
      canRotY: (Math.PI / 180) * 36,
      canRotZ: (Math.PI / 180) * -3,
      canSpin: 0,
      spacing: 3.6,
      wave: 0,
      swirl: 0,
      baseOffset: 3.45,
      lightIntensity: 45,
      lightWidth: 1.2,
      tintStrength: 0.8,
      spotIntensity: 30,
      spotY: 2.2,
      pointerInfluence: 0,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    // Advantage 2
    tl.to(data, {
      camPosX: 0,
      camPosY: -0.8,
      camPosZ: 15,
      camRotX: (Math.PI / 180) * 4,
      camRotY: 0,
      camRotZ: 0,
      fov: 22,
      canScale: 1.1,
      canPosX: 0,
      canPosY: -0.2,
      canPosZ: 0,
      canRotX: (Math.PI / 180) * 4,
      canRotY: (Math.PI / 180) * -28,
      canRotZ: (Math.PI / 180) * 3,
      canSpin: 0,
      spacing: 3.6,
      wave: 0,
      swirl: 0,
      baseOffset: 3.45,
      lightIntensity: 45,
      lightWidth: 1.2,
      tintStrength: 0.8,
      spotIntensity: 30,
      spotY: 2.2,
      pointerInfluence: 0,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    // Advantage 3
    tl.to(data, {
      camPosX: 0,
      camPosY: -0.8,
      camPosZ: 15,
      camRotX: (Math.PI / 180) * 4,
      camRotY: 0,
      camRotZ: 0,
      fov: 22,
      canScale: 1.1,
      canPosX: 0,
      canPosY: 0,
      canPosZ: 0,
      canRotX: (Math.PI / 180) * -6,
      canRotY: (Math.PI / 180) * 30,
      canRotZ: (Math.PI / 180) * -2,
      canSpin: 0,
      spacing: 3.6,
      wave: 0,
      swirl: 0,
      baseOffset: 3.45,
      lightIntensity: 45,
      lightWidth: 1.2,
      tintStrength: 0.8,
      spotIntensity: 30,
      spotY: 2.2,
      pointerInfluence: 0,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    // Advantage 4
    tl.to(data, {
      camPosX: 0,
      camPosY: -0.8,
      camPosZ: 15,
      camRotX: (Math.PI / 180) * 4,
      camRotY: 0,
      camRotZ: 0,
      fov: 22,
      canScale: 1.1,
      canPosX: 0,
      canPosY: 0.15,
      canPosZ: 0,
      canRotX: (Math.PI / 180) * 5,
      canRotY: (Math.PI / 180) * -22,
      canRotZ: (Math.PI / 180) * 2,
      canSpin: 0,
      spacing: 3.6,
      wave: 0,
      swirl: 0,
      baseOffset: 3.45,
      lightIntensity: 45,
      lightWidth: 1.2,
      tintStrength: 0.8,
      spotIntensity: 30,
      spotY: 2.2,
      pointerInfluence: 0,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    // No bullshit
    tl.to(data, {
      camPosX: 0,
      camPosY: 0,
      camPosZ: 13,
      camRotX: 0,
      camRotY: 0,
      camRotZ: 0,
      fov: 34,
      canScale: 1.1,
      canPosX: 0,
      canPosY: 0,
      canPosZ: -0.2,
      canRotX: (Math.PI / 180) * -12,
      canRotY: 0,
      canRotZ: (Math.PI / 180) * -4,
      canSpin: 0,
      spacing: 4.2,
      wave: 0,
      swirl: 0,
      baseOffset: 3.45,
      lightIntensity: 45,
      lightWidth: 1.5,
      tintStrength: 1.5,
      spotIntensity: 0,
      spotY: 3,
      pointerInfluence: 0.15,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    tl.set(swipe, { active: true });

    // Packshot - graceful spacing without exploding or clustering
    tl.to(data, {
      camPosX: -2,
      camPosY: -2.5,
      camPosZ: 18,
      camRotX: (Math.PI / 180) * 8,
      camRotY: (Math.PI / 180) * -8,
      camRotZ: (Math.PI / 180) * -6,
      fov: 26,
      canScale: 1.05,
      canPosX: 0,
      canPosY: 0,
      canPosZ: -0.2,
      canRotX: 0,
      canRotY: 0,
      canRotZ: 0,
      canSpin: 0,
      spacing: 3.4,
      wave: 0,
      swirl: 0.15,
      baseOffset: 3.3,
      lightIntensity: 20,
      lightWidth: 2.2,
      tintStrength: 1.5,
      spotIntensity: 0,
      spotY: 3,
      pointerInfluence: 0,
      swipeSpeed: 1,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    // Move offscreen
    tl.to(data, {
      camPosX: 0,
      camPosY: -4.5,
      camPosZ: 14,
      camRotX: 0,
      camRotY: 0,
      camRotZ: 0,
      fov: 26,
      canScale: 1,
      canPosX: 0,
      canPosY: 0,
      canPosZ: -0.2,
      canRotX: 0,
      canRotY: 0,
      canRotZ: 0,
      canSpin: 0,
      spacing: 3.6,
      wave: 0,
      swirl: 0.1,
      baseOffset: 3.5,
      lightIntensity: 0,
      lightWidth: 2.5,
      spotIntensity: 0,
      spotY: 3,
      pointerInfluence: 0,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    tl.set(swipe, { active: false });

    // Teleport: camera smoothly resets
    tl.set(data, {
      camPosX: 0,
      camPosY: 6,
      camPosZ: 14,
      camRotX: 0,
      camRotY: 0,
      camRotZ: 0,
      fov: 22,
      spacing: 4,
      swirl: 0,
    });

    // Return on screen
    tl.to(data, {
      camPosX: 0,
      camPosY: 0,
      camPosZ: 22,
      camRotX: 0,
      camRotY: 0,
      camRotZ: 0,
      fov: 22,
      canScale: 1.15,
      canPosX: 0,
      canPosY: 0,
      canPosZ: 0.3,
      canRotX: 0,
      canRotY: 0,
      canRotZ: 0,
      canSpin: 0,
      spacing: 3.8,
      wave: 0,
      swirl: 0,
      baseOffset: 2.85,
      lightIntensity: 45,
      lightWidth: 1.2,
      tintStrength: 1,
      spotIntensity: 0,
      spotY: 3,
      pointerInfluence: 0.15,
      swipeSpeed: 0.8,
      duration: section.items[i].height / lenis.dimensions.scrollHeight,
    });
    i += 1;

    // Loop : return to startData
    tl.to(data, {
      ...startData,
      duration: section.items[i] ? section.items[i].height / lenis.dimensions.scrollHeight : 1,
    });

    tl.pause();
    return tl;
  };

  let timeline = createTimeline();

  // #endregion Timeline
  // #region Loader

  const loader = {
    complete: false,
    timeline: null,
    callbacks: [],
    ended: signal(),
  };

  loader.play = async () => {
    if (loader.timeline) loader.timeline.kill();

    lenis.scrollTo(0, { immediate: true });
    lenis.stop();
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    animation.paused = true;
    swipe.active = false;
    pointer.prevent = true;

    const tl = gsap.timeline({
      defaults: {
        ease: 'sine.out',
        duration: 2.2,
      },
    });

    carousel.target = carousel.offset;
    carousel.position = carousel.offset;

    tl.set(data, {
      camPosZ: 24,
      spacing: 4.5,
      baseOffset: 2.85,
      wave: 0,
      swirl: 0,
      lightWidth: 2,
      lightIntensity: 0,
      canSpin: 0,
      pointerInfluence: 0,
    });

    tl.to(
      data,
      {
        lightIntensity: 45,
      },
      0,
    );

    tl.to(
      data,
      {
        camPosZ: 22,
      },
      0.8,
    );

    tl.to(data, startData, 1.4);

    loader.timeline = tl;

    const animMs = Math.max(tl.duration() * 1000, 1200);
    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      tl.eventCallback('onComplete', finish);
      setTimeout(finish, animMs);
    });

    lenis.start();
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    pointer.prevent = false;
    swipe.active = true;
    animation.paused = false;

    // resync du garde-fou pour éviter un faux déclenchement juste après le loader
    loopGuard.lastPos = scroll.position;
    loopGuard.snapping = false;

    loader.ended.emit();
  };

  // #endregion Loader
  // #region Animation

  const animation = {
    paused: false,
  };

  // Flag DÉDIÉ à la perte de contexte WebGL — distinct de animation.paused.
  // animation.paused fige le lerp carousel pendant le loader, mais le rendu doit
  // CONTINUER pour qu'on voie l'anim d'intro. Seul contextLost coupe le render.
  let contextLost = false;

  // Gestion de la perte/restauration du contexte WebGL (crucial sur iOS, mémoire limitée)
  renderer.domElement.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      console.warn('WebGL context lost — pause du rendu');
      contextLost = true;
    },
    false,
  );
  renderer.domElement.addEventListener(
    'webglcontextrestored',
    () => {
      console.warn('WebGL context restored — reprise');
      contextLost = false;
    },
    false,
  );

  const loopGuard = {
    lastPos: 0,
    snapping: false,
    timer: null,
  };

  let time = 0;
  function animate(tick = 0) {
    var delta = tick / 1000 - time;
    requestAnimationFrame(animate);
    time = tick / 1000;

    // Clamp Lenis (empêche scroll vers le haut au-delà de 0)
    if (lenis.targetScroll < 0) {
      lenis.targetScroll = 0;
      lenis.animatedScroll = 0;
      if (lenis.animate) lenis.animate.to = 0;
    }

    lenis.raf(time * 1000);

    // Garde-fou de bouclage (scroll infini : fin -> début), arrêt net sur la gamme.
    {
      const total = lenis.dimensions.scrollHeight - lenis.dimensions.height;
      const prev = loopGuard.lastPos;
      const cur = scroll.position;
      if (pointer.prevent) {
        loopGuard.lastPos = cur;
      } else {
        if (total > 0 && prev - cur > total * 0.6 && !loopGuard.snapping) {
          loopGuard.snapping = true;
          scroll.to(section.items[0].top, {
            duration: 1.2,
            lock: true,
            easing: (t) => 1 - Math.pow(1 - t, 3),
          });
          clearTimeout(loopGuard.timer);
          loopGuard.timer = setTimeout(() => (loopGuard.snapping = false), 1300);
        }
        loopGuard.lastPos = cur;
      }
    }

    const minX = cans.length * -0.5 * carousel.spacing;
    const maxX = cans.length * 0.5 * carousel.spacing;
    const size = maxX - minX;

    carousel.target -= swipe.deltaX * 0.015 * data.swipeSpeed;
    swipe.deltaX = 0;

    // Pointer smoothing (calm, slow luxurious response)
    pointer.smoothX = lerp(pointer.smoothX, pointer.x, delta * 4);
    pointer.smoothY = lerp(pointer.smoothY, pointer.y, delta * 4);

    if (!animation.paused) {
      if (!swipe.holding) carousel.target = carousel.getRounded(carousel.target);
      const lerpSpeed = Math.min(delta * 8.0, 0.35);
      carousel.position = lerp(carousel.position, carousel.target, lerpSpeed);
    }

    camera.fov = data.fov;
    camera.updateProjectionMatrix();

    carousel.delta = carousel.position - carousel.lastPosition;
    const index = carousel.getIndex();
    if (index !== carousel.lastIndex) {
      carousel.changed.emit({ index, previous: carousel.lastIndex });
      carousel.lastIndex = index;
    }
    carousel.index = index;

    const p0 = clamp(scroll.distanceTo(0) / section.items[0].height, 0, 1);
    timeline.seek(scroll.position / lenis.dimensions.scrollHeight);

    // ====== ANIM CANNETTES ======
    const windowRatio = clamp(1440 / lenis.dimensions.scrollWidth, 1, 2.4);
    const wave = windowRatio * 0.25 * (1 - p0) * data.wave;

    cans.forEach((can, i) => {
      var target = i * carousel.spacing - carousel.position;
      const x = wrap(target, minX, maxX);

      // Carousel
      let p = clamp(1 - Math.abs(x) / carousel.spacing, 0, 1);
      const p1 = Math.min(p, p0);
      let canScale = 1.15;
      let canPosX = x * data.spacing;
      let canPosY = Math.sin(canPosX * wave);
      let canPosZ = (Math.abs(x) * -1 - 0.2) * data.wave;
      let canRotX = 0;
      let canRotY = 0;
      let canRotZ = 0;

      // Packshot (swirl)
      canRotX = lerp(canRotX, x * 0.04 * windowRatio + 0.1, data.swirl);

      // Lerp to data
      canScale = lerp(canScale, data.canScale, p0);
      canPosY = lerp(canPosY, data.canPosY, p0);
      canPosZ = lerp(canPosZ, data.canPosZ, p0);
      canRotX = canRotX + data.canRotX;
      canRotY = lerp(canRotY, data.canRotY, p1);
      canRotZ = lerp(canRotZ, data.canRotZ, p1);

      // Continuous smooth hero carousel function based on normalized distance u = x / carousel.spacing
      const u = x / carousel.spacing;
      const absU = Math.abs(u);
      const isCenter = absU < 0.5;

      // In single-product showcase sections (Taste through No Bullshit, when data.swirl < 0.05):
      // Keep side headphones smoothly off-screen so only the featured center headphone is visible
      const swirlFactor = clamp(data.swirl * 5, 0, 1);
      if (swirlFactor < 1 && !isCenter) {
        const offscreenX = (x > 0 ? 1 : -1) * 25;
        canPosX = lerp(offscreenX, canPosX, swirlFactor);
      }

      // Apply base transforms from scroll timeline
      can.position.x = canPosX;
      can.position.y = canPosY;
      can.position.z = canPosZ;
      can.rotation.x = canRotX;
      can.rotation.y = canRotY;
      can.rotation.z = canRotZ;
      can.scale.set(canScale, canScale, canScale);

      // Hero 3D revolving carousel: perfect symmetrical 2, 1 trio (1 center front, 2 flanking in back)
      const heroInfluence = clamp(1 - p0 * 2.0, 0, 1);
      if (heroInfluence > 0) {
        let hPosX, hPosY, hPosZ, hScale, hRotX, hRotY, hRotZ;

        const absU = Math.abs(u);
        const sideSign = u >= 0 ? 1 : -1;

        if (absU <= 1.0) {
          // Perfect symmetrical 2, 1 arrangement: center (u=0) in front; flanking two (|u|=1) in back
          const t = absU;
          const smoothT = t * t * (3 - 2 * t);
          hPosX = sideSign * 6.8 * smoothT;
          hPosY = 0;
          hPosZ = lerp(0.2, -5.2, smoothT);
          hScale = lerp(1.25, 0.82, smoothT);

          // Center rotates slowly; flanking two are symmetrically angled inward along orbit
          const centerRotY = time * 0.18;
          const flankRotY = -sideSign * (Math.PI / 180) * 26;
          hRotY = lerp(centerRotY, flankRotY, smoothT);
          hRotX = (-Math.PI / 180) * 5;
          hRotZ = sideSign * (Math.PI / 180) * 2.5 * smoothT;
        } else if (absU < 1.3) {
          // Smoothly entering / exiting the rear orbit during transition without phantom specks
          const extra = (absU - 1.0) / 0.3;
          const fade = 1.0 - extra;
          hPosX = sideSign * (6.8 + extra * 5.0);
          hPosY = 0;
          hPosZ = lerp(-5.2, -20.0, extra);
          hScale = 0.82 * Math.max(fade, 0);
          hRotY = -sideSign * (Math.PI / 180) * 26;
          hRotX = (-Math.PI / 180) * 5;
          hRotZ = sideSign * (Math.PI / 180) * 2.5;
        } else {
          // Completely hidden beyond visible 2,1 arrangement (zero tiny specks in background)
          hPosX = sideSign * 25.0;
          hPosY = 0;
          hPosZ = -100.0;
          hScale = 0;
          hRotY = 0;
          hRotX = 0;
          hRotZ = 0;
        }

        can.position.x = lerp(can.position.x, hPosX, heroInfluence);
        can.position.y = lerp(can.position.y, hPosY, heroInfluence);
        can.position.z = lerp(can.position.z, hPosZ, heroInfluence);
        const blendedScale = lerp(canScale, hScale, heroInfluence);
        can.scale.set(blendedScale, blendedScale, blendedScale);
        can.rotation.x = lerp(can.rotation.x, hRotX, heroInfluence);
        can.rotation.y = lerp(can.rotation.y, hRotY, heroInfluence);
        can.rotation.z = lerp(can.rotation.z, hRotZ, heroInfluence);
      }

      // Mouse interaction (smooth and gentle)
      can.rotation.y += (pointer.smoothX / 2400) * data.pointerInfluence * p;
      can.rotation.x += (pointer.smoothY / 2400) * data.pointerInfluence * p;
    });
    // ====== FIN ANIM CANNETTES ======

    // Hoops: smoothly pass completely over and around the headphones without clipping
    base.children[0].position.y = data.baseOffset;
    base.children[1].position.y = -data.baseOffset;
    base.children[0].rotation.z = time * 0.12;
    base.children[1].rotation.z = -time * 0.12;

    camera.position.x = data.camPosX;
    camera.position.y = data.camPosY;
    camera.position.z = data.camPosZ;
    camera.rotation.x = data.camRotX;
    camera.rotation.y = data.camRotY;
    camera.rotation.z = data.camRotZ;

    spot1.intensity = data.lightIntensity;
    spot1.angle = (Math.PI / 4) * data.lightWidth;
    spot2.intensity = data.lightIntensity;
    spot2.angle = (Math.PI / 4) * data.lightWidth;
    spot3.intensity = data.spotIntensity;

    spot3.position.set(0, data.spotY, 2);
    spot3.target.position.set(0, data.spotY - 2.5, 0);

    tint.strength.value = data.tintStrength;

    // Ne pas rendre UNIQUEMENT si le contexte WebGL est perdu (pas pendant le loader).
    if (!contextLost) finalComposer.render();

    carousel.lastPosition = carousel.position;
  }

  // #endregion Animation
  // #region Pointer

  const pointer = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    smoothX: window.innerWidth / 2,
    smoothY: window.innerHeight / 2,
    prevent: true,
  };

  // Blocage dur du scroll pendant le loader (wheel + touchmove coupés à la source).
  const blockScrollWhilePrevented = (e) => {
    if (pointer.prevent) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  window.addEventListener('wheel', blockScrollWhilePrevented, { passive: false, capture: true });
  window.addEventListener('touchmove', blockScrollWhilePrevented, { passive: false, capture: true });

  on(window, 'mousemove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });

  // #endregion Pointer
  // #region Swipe

  on(renderer.domElement, 'mousedown touchstart', (e) => {
    if (!swipe.active || pointer.prevent) return;
    swipe.holding = true;
    swipe.deltaX = 0;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const y = e.touches ? e.touches[0].clientY : e.clientY;
    swipe.startX = x;
    swipe.lastX = x;
    swipe.startY = y;
    swipe.lastY = y;
  });

  on(window, 'mousemove touchmove', (e) => {
    if (!swipe.active || !swipe.holding || pointer.prevent) return;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const y = e.touches ? e.touches[0].clientY : e.clientY;
    const deltaX = x - swipe.lastX;
    const deltaY = y - swipe.lastY;
    if (swipe.direction == 0) {
      if (Math.abs(swipe.startX - x) > 2 || Math.abs(swipe.startY - y) > 2) {
        swipe.direction = Math.abs(deltaX) > Math.abs(deltaY) ? 1 : 2;
      }
    }
    if (swipe.direction == 1) {
      swipe.lastX = x;
      swipe.deltaX += deltaX;
      lenis.stop();
      if (e.touches) {
        document.body.style.overflow = 'hidden';
      }
    }
  });

  on(window, 'mouseup touchend', (e) => {
    if (!swipe.holding) return;
    setTimeout(() => {
      swipe.deltaX *= 8;
      swipe.holding = false;
      swipe.direction = 0;
      lenis.start();
      document.body.style.overflow = '';
    });
  });

  // #endregion Swipe
  // #region Mobile Paging

  const paging = {
    startX: 0,
    startY: 0,
    anchor: 0,
    axis: 0,
    active: false,
    threshold: 24,
    lastSnap: 7,
  };

  const isMobile = () => window.innerWidth < 1024;

  on(window, 'touchstart', (e) => {
    if (!isMobile() || pointer.prevent) return;
    paging.startX = e.touches[0].clientX;
    paging.startY = e.touches[0].clientY;
    paging.axis = 0;
    paging.anchor = closest(section.items, scroll.position, (item) => item.top).index;
    paging.active = paging.anchor <= paging.lastSnap;
  });

  window.addEventListener(
    'touchmove',
    (e) => {
      if (!isMobile() || pointer.prevent || !paging.active) return;
      const x = e.touches[0].clientX;
      const y = e.touches[0].clientY;
      if (paging.axis === 0) {
        const dx = Math.abs(x - paging.startX);
        const dy = Math.abs(y - paging.startY);
        if (dx > 2 || dy > 2) paging.axis = dx > dy ? 1 : 2;
      }
      if (paging.axis === 2) {
        e.preventDefault();
        lenis.stop();
      }
    },
    { passive: false },
  );

  on(window, 'touchend', (e) => {
    if (!isMobile() || pointer.prevent || !paging.active || paging.axis !== 2) return;
    const endY = (e.changedTouches && e.changedTouches[0].clientY) || paging.startY;
    const delta = endY - paging.startY;

    let target = paging.anchor;
    if (Math.abs(delta) > paging.threshold) {
      target = paging.anchor + (delta < 0 ? 1 : -1);
    }
    target = clamp(target, 0, section.items.length - 1);

    lenis.start();
    scroll.to(section.items[target].top, {
      duration: 1.5,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });

    paging.active = false;
    paging.axis = 0;
  });

  // #endregion Mobile Paging
  // #region Desktop Paging

  const ENABLE_DESKTOP_PAGING = false;

  const wheelPager = {
    locked: false,
    lastSnap: 6,
    durationSlow: 1.5,
    durationFast: 1,
    slowIndexes: [0, 1, 5, 6],
    cooldown: 0,
  };

  let wheelTimer;
  window.addEventListener(
    'wheel',
    (e) => {
      if (!ENABLE_DESKTOP_PAGING || pointer.prevent) return;

      const anchor = closest(section.items, scroll.position, (item) => item.top).index;
      if (anchor > wheelPager.lastSnap) return;
      e.preventDefault();
      if (wheelPager.locked) return;
      if (Math.abs(e.deltaY) < 4) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      const target = clamp(anchor + dir, 0, section.items.length - 1);
      if (target === anchor) return;
      const duration = wheelPager.slowIndexes.includes(anchor) ? wheelPager.durationSlow : wheelPager.durationFast;
      wheelPager.locked = true;
      scroll.to(section.items[target].top, {
        duration,
        lock: true,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      });
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => (wheelPager.locked = false), duration * 1000 + wheelPager.cooldown);
    },
    { passive: false },
  );

  // #endregion Desktop Paging
  // #region Resize

  animate();

  let lastResizeWidth = window.innerWidth;

  on(window, 'resize', () => {
    if (window.innerWidth === lastResizeWidth) return;
    lastResizeWidth = window.innerWidth;

    console.log(`resize`);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    finalComposer.setSize(window.innerWidth, window.innerHeight);
    renderer.setSize(window.innerWidth, window.innerHeight);

    section.resize();
    timeline = createTimeline();
  });

  lenis.scrollTo(0, { immediate: true });

  window.loader = loader;
  window.__pointer = pointer;
  window.__sceneReady = true;
  window.carousel = carousel;

  // #endregion Resize
  // #region Scroll Indicator

  const indicator = {
    el: document.querySelector('.scroll_indicator'),
    set: null,
  };

  if (indicator.el) {
    gsap.set(indicator.el, { '--p': 0 });

    indicator.set = gsap.quickTo(indicator.el, '--p', {
      duration: 0.3,
      ease: 'power3.out',
    });

    lenis.on('scroll', () => {
      const max = lenis.dimensions.scrollHeight - lenis.dimensions.height;
      const progress = max > 0 ? scroll.position / max : 0;
      indicator.set(progress);
    });
  }

  // Signal pour ton code Webflow externe
  window.dispatchEvent(new CustomEvent('carousel:ready', { detail: carousel }));

  // #endregion Scroll Indicator
