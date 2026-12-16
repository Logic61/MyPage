export const tracks = [
  { file: 'barcarolle', name: '船歌', nameEn: 'Barcarolle', weight: 4 },
  { file: 'pastoral', name: '田园', nameEn: 'Pastoral', weight: 4 },
  { file: 'river-breeze', name: '江上清风游', nameEn: 'River Breeze', weight: 2 },
  { file: 'misty-boat', name: '烟雨行舟', nameEn: 'A Boat in Misty Rain', weight: 2 },
  { file: 'heart-linked', name: 'Heartlinked', nameEn: 'Heartlinked', weight: 1 },
];

export function createMusic(base: string, onFailure: () => void) {
  let player: HTMLAudioElement | null = null, level = .36;
  let selection = 'shuffle', current = '', audible = false, revision = 0;
  const failed = new Set<string>();

  let gestures: AbortController | undefined;
  function clearGestures() { gestures?.abort(); gestures = undefined; }

  function release() {
    if (!player) return;
    player.onended = player.onerror = null;
    player.pause();
    player.removeAttribute('src');
    player.load();
    player = null;
  }

  function play() {
    if (!audible || selection === 'quiet') return;
    if (!player) {
      const available = tracks.filter(track => !failed.has(track.file) && (selection === 'shuffle' || track.file === selection));
      if (!available.length) {
        audible = false; failed.clear(); onFailure(); return;
      }
      const choices = available.length > 1 ? available.filter(track => track.file !== current) : available;
      let pick = Math.random() * choices.reduce((sum, track) => sum + track.weight, 0);
      const track = choices.find(track => (pick -= track.weight) < 0) ?? choices[choices.length - 1];
      current = track.file;
      const next = new Audio(base + '/world/music/' + current + '.m4a');
      player = next;
      next.volume = level;
      next.onended = () => { if (player === next) { failed.clear(); release(); play(); } };
      next.onerror = () => { if (player === next) { failed.add(current); release(); play(); } };
    }
    const active = player, request = ++revision;
    void active.play().catch((error: DOMException) => {
      if (request !== revision || active !== player || !audible || error.name === 'AbortError') return;
      if (error.name === 'NotSupportedError') { failed.add(current); release(); play(); }
      else if (error.name === 'NotAllowedError') {
        clearGestures(); gestures = new AbortController();
        const retry = (event: Event) => {
          if (!event.isTrusted || (event.target instanceof Element && event.target.closest('[data-world-action="sound"]'))) return;
          clearGestures(); play();
        };
        for (const type of ['click','keydown']) document.addEventListener(type,retry,{capture:true,signal:gestures.signal});
      }
      else { audible = false; active.pause(); onFailure(); }
    });
  }

  return {
    get selection() { return selection; },
    setLevel(value:number) { level=Math.max(0,Math.min(1,value)); if (player) player.volume=level; },
    select(value: string) {
      const next = value === 'quiet' || tracks.some(t => t.file === value) ? value : 'shuffle';
      if (next === selection) return;
      selection = next;
      failed.clear(); clearGestures(); revision++;
      release(); play();
    },
    setAudible(value: boolean) {
      if (value === audible) return;
      clearGestures(); audible = value; revision++;
      if (value) play(); else player?.pause();
    },
    dispose() { clearGestures(); audible = false; revision++; release(); },
  };
}

export function createAmbience(base: string, onFailure: () => void) {
  let context: AudioContext | null = null, master: GainNode | null = null, windGain: GainNode | null = null;
  let enabled = false, hidden = false, footClock = 0;
  let handling = false, objects: GainNode | undefined;
  let rainGain: GainNode | undefined, rainTone: BiquadFilterNode | undefined, paper:AudioBuffer | undefined;
  let nature = .6, melody = .36, reading = false, nextDrop=0;
  let brook: GainNode | undefined, brookPan: StereoPannerNode | undefined;
  let nextChime = 5, lastSample = -1;
  const music = createMusic(base, () => {
    enabled = false;
    mix(.1);
    onFailure();
  });
  const sources: AudioScheduledSourceNode[] = [];
  function mix(seconds=.18) {
    music.setLevel(melody*(reading?.32:1));
    if (master && context) master.gain.setTargetAtTime(enabled && !hidden ? nature*(reading?.46:1) : 0, context.currentTime, seconds);
    // The moving block is in the visitor's hands, not out in the court.
    // The cabinet hushes the latter. A hidden tab silences both buses.
    if (objects && context) objects.gain.setTargetAtTime(enabled && handling ? nature*.7 : 0,context.currentTime,.025);
  }
  function tap(frequency:number, duration:number, level:number, pan:number, delay=0, bus=master) {
    if (!context || !bus) return;
    const start=context.currentTime+delay;
    const bell=context.createOscillator(), env=context.createGain(), stereo=context.createStereoPanner();
    stereo.pan.value=pan;
    bell.frequency.setValueAtTime(frequency,start);
    bell.frequency.exponentialRampToValueAtTime(frequency*1.43,start+.018);
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(level,start+.003);
    env.gain.exponentialRampToValueAtTime(.00001,start+duration);
    bell.connect(env).connect(stereo).connect(bus);bell.start(start);bell.stop(start+duration+.01);
    bell.onended=()=>{bell.disconnect();env.disconnect();stereo.disconnect();};
  }
  function ensure() {
    if (context) return;
    context = new AudioContext();
    master = context.createGain(); master.gain.value = 0; master.connect(context.destination);
    objects=context.createGain(); objects.gain.value=0; objects.connect(context.destination);
    const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    paper = noise;
    const samples = noise.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < samples.length; i++) { previous = (previous + (Math.random() * 2 - 1) * 0.02) / 1.02; samples[i] = previous * 3; }
    // A separate band of noise locates the spring under the west side of the gateway.
    const falls = context.createBufferSource(); falls.buffer = noise; falls.loop = true;
    falls.playbackRate.value = 1.7;
    const spray = context.createBiquadFilter(); spray.type = 'highpass'; spray.frequency.value = 740;
    brook = context.createGain(); brook.gain.value = 0;
    brookPan = context.createStereoPanner();
    falls.connect(spray).connect(brook).connect(brookPan).connect(master); falls.start(); sources.push(falls);
    const source = context.createBufferSource(); source.buffer = noise; source.loop = true;
    const low = context.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 750;
    windGain = context.createGain(); windGain.gain.value = 0.18;
    source.connect(low).connect(windGain).connect(master); source.start(); sources.push(source);
    // Two independent courses run at incommensurate rates. Under a roof the high
    // frequencies fall away, leaving close, irregular drops along the eaves.
    rainTone=context.createBiquadFilter(); rainTone.type='lowpass'; rainTone.frequency.value=5200;
    rainGain=context.createGain();rainGain.gain.value=0;
    rainTone.connect(rainGain).connect(master);
    for(const side of [-1,1]) {
      const stream=context.createBufferSource(), cut=context.createBiquadFilter(), pan=context.createStereoPanner();
      stream.buffer=noise; stream.loop=true; stream.playbackRate.value=side<0?2.07:2.391;
      cut.type='highpass'; cut.frequency.value=550; pan.pan.value=side*.62;
      stream.connect(cut).connect(pan).connect(rainTone);
      stream.start(0,side<0?0:2.4); sources.push(stream);
    }
  }
  return {
    get enabled() { return enabled; },
    get selection() { return music.selection; },
    select(value: string) { music.select(value); },
    setLevels(air?:number, track?:number) {
      if (Number.isFinite(air)) nature=Math.min(100,Math.max(0,air!))/100;
      if (Number.isFinite(track)) melody=Math.min(100,Math.max(0,track!))/100;
      mix(.045);
    },
    setReading(value:boolean) { reading=value; footClock=0; mix(); },
    rustle() {
      if (!context || !master || !enabled || hidden || !paper) return;
      const leaf=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain();
      const time=context.currentTime;
      leaf.buffer=paper; leaf.playbackRate.value=1.96+Math.random()*.38;
      filter.type='bandpass'; filter.frequency.setValueAtTime(1050,time);
      filter.frequency.exponentialRampToValueAtTime(2850,time+.105);
      filter.frequency.exponentialRampToValueAtTime(1160,time+.255);
      gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.21,time+.054);
      gain.gain.linearRampToValueAtTime(.052,time+.127);gain.gain.linearRampToValueAtTime(.135,time+.172);
      gain.gain.exponentialRampToValueAtTime(.0001,time+.277);
      leaf.connect(filter).connect(gain).connect(master);leaf.start(time,Math.random()*3,.66);
      leaf.onended=()=>{leaf.disconnect();filter.disconnect();gain.disconnect();};
    },
    wing(dx:number,dz:number,yaw:number,powder=false) {
      if(!context||!enabled||!master||hidden||reading||!nature||!paper)return;
      const distance=Math.hypot(dx,dz);
      if(distance>10)return;
      // A downstroke is mostly low air. A little higher, slower band
      // follows the claws so that the snow has a separate soft edge.
      const source=context.createBufferSource(),filter=context.createBiquadFilter();
      const env=context.createGain(),stereo=context.createStereoPanner(),now=context.currentTime;
      stereo.pan.value=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,distance);
      source.buffer=paper;source.playbackRate.value=(powder?2.15:1.23)+Math.random()*.37;
      filter.type='bandpass';filter.Q.value=powder?.44:.76;
      filter.frequency.setValueAtTime(powder?2460:800,now);
      filter.frequency.exponentialRampToValueAtTime(powder?1240:346,now+(powder?.18:.11));
      const peak=(powder?.061:.105)*(1-distance/10)**1.45;
      env.gain.setValueAtTime(0,now);
      env.gain.linearRampToValueAtTime(peak,now+(powder?.082:.032));
      env.gain.exponentialRampToValueAtTime(.00001,now+(powder?.36:.19));
      source.connect(filter).connect(env).connect(stereo).connect(master);
      source.start(now,Math.random()*2.7,1);source.stop(now+(powder?.37:.2));
      source.onended=()=>{source.disconnect();filter.disconnect();env.disconnect();stereo.disconnect()};
    },
    tile(){
      if (!context || !objects || !enabled || !handling || !nature || !paper) return;
      // A short scrape followed by two coupled knocks as the slip seats.
      const now=context.currentTime;
      const grain=context.createBufferSource(),wood=context.createBiquadFilter(),env=context.createGain();
      grain.buffer=paper;grain.playbackRate.value=1.4+Math.random()*.26;
      wood.type='bandpass';wood.frequency.value=630+Math.random()*70;wood.Q.value=.86;
      env.gain.setValueAtTime(0,now);
      env.gain.linearRampToValueAtTime(.123,now+.041);
      env.gain.exponentialRampToValueAtTime(.0001,now+.139);
      grain.connect(wood).connect(env).connect(objects);
      grain.start(now,Math.random()*2.3,.32);
      grain.onended=()=>{grain.disconnect();wood.disconnect();env.disconnect();};
      const tone=244+Math.random()*14;
      tap(tone,.092,.086,.06,.122,objects);tap(tone*2.39,.048,.029,-.07,.125,objects);
    },
    shutter() {
      if (!enabled || hidden) return;
      tap(260,.043,.031,-.16);tap(710,.071,.017,.12,.083);
    },
    toggle() {
      enabled = !enabled;
      music.setAudible(enabled && !hidden);
      try { ensure(); void context?.resume().catch(() => {}); mix(.22); }
      catch { /* Music can play without synthesized footsteps. */ }
      return enabled;
    },
    setHidden(value: boolean, foreground=false) {
      hidden=value;handling=foreground;
      music.setAudible(enabled && !hidden);mix(.06);
    },
    update(indoor: boolean, speed: number, delta: number, eye?: {x:number;z:number}, yaw=0, night=0, rain=0, shelter=0) {
      if (!context || !enabled || hidden) return;
      const x=eye?.x ?? 0,z=eye?.z ?? 0, time=context.currentTime;
      const west=x < -13;
      const pan=(dx:number,dz:number)=>(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,Math.hypot(dx,dz));
      if(time-lastSample>.105){
        lastSample=time;
        const air=(indoor?.022:west?.079:.052)*(1-.39*night+.17*Math.sin(time*.34)+.07*Math.cos(time*.63));
        windGain?.gain.setTargetAtTime(air, time, .64);
        brook?.gain.setTargetAtTime(.23/(1+.055*((x+4.4)**2+(z-15.4)**2)),time,.24);
        brookPan?.pan.setTargetAtTime(pan(-4.4-x,15.4-z),time,.17);
        rainGain?.gain.setTargetAtTime(rain*(.155-.073*shelter)*(.92+.075*Math.sin(time*.41)),time,.32);
        rainTone?.frequency.setTargetAtTime(6400-4650*shelter,time,.19);
        if(rain>.35 && shelter>.3 && time>nextDrop) {
          nextDrop=time+.45+Math.random()**2*3.3;
          const side=Math.random()*1.8-.9, pitch=570+Math.random()*330;
          tap(pitch,.16,.015*rain,side);
          if(Math.random()<.26) tap(pitch*1.08,.12,.012*rain,side,.126);
        }
      }
      const distance = Math.hypot(x+24.23,z+5.61);
      if(time>nextChime && distance<13) {
        nextChime=time+16+Math.random()*21;
        const azimuth=pan(-24.23-x,-5.61-z);
        for(const [pitch,weight] of [[831,.037],[1668,.013],[2172,.006]]){
          const bell=context.createOscillator(),env=context.createGain(),stereo=context.createStereoPanner();
          stereo.pan.value=azimuth;bell.frequency.value=pitch;
          env.gain.setValueAtTime(0,time);
          env.gain.linearRampToValueAtTime(weight*(1-distance/13)**2+.00001,time+.013);
          env.gain.exponentialRampToValueAtTime(.00001,time+2.4);
          bell.connect(env).connect(stereo).connect(master!);bell.start();bell.stop(time+2.5);
          bell.onended=()=>{bell.disconnect();env.disconnect();stereo.disconnect();};
        }
      }
      footClock += speed * delta;
      if (speed > 0.5 && footClock > .84) {
        footClock = 0;
        const tone = context.createOscillator(), gain = context.createGain();
        tone.type = 'sine'; tone.frequency.setValueAtTime((west ? 180 : indoor ? 130 : 95)*(.94+.12*Math.random()), context.currentTime);
        tone.frequency.exponentialRampToValueAtTime(40, context.currentTime + 0.07);
        gain.gain.setValueAtTime(west ? .052 : .035, context.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.09);
        tone.connect(gain).connect(master!); tone.start(); tone.stop(context.currentTime + 0.1);
        tone.onended = () => { tone.disconnect(); gain.disconnect(); };
      }
    },
    dispose() {
      enabled = false; music.dispose();
      for (const source of sources.splice(0)) source.stop();
      if (context) { void context.close().catch(() => {}); context = null; }
    },
  };
}
