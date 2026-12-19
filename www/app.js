const W = [
  {t:"1. Dead Phone / Boot Sequence", s:[
    {n:1, h:"Pre-Boot Current Check (DC Power Supply 4.2V)", a:"Connect battery terminal without pressing power:", r:[
      ["0.000A","Main VBAT / VPH_PWR line has no direct short. Proceed to Step 2."],
      ["High Draw (+1.0A to 3.0A)","Full short before power IC. Use Rosin flux or thermal camera to locate shorted cap on VPH_PWR."],
      ["Low Leakage (0.015A - 0.090A)","Secondary line leakage (Wi-Fi IC, Backlight, or Audio IC)."]
    ]},
    {n:2, h:"Power Button Press Sequence", a:"Hold power button for 3 seconds and observe amp meter:", r:[
      ["Stays 0.000A","Verify PWR_KEY voltage (1.8V-4V). If present, check PMIC or 32.768kHz crystal."],
      ["Stuck at 0.060A - 0.130A","CPU Buck lines active, but CPU failed to communicate with UFS/NAND or RAM. Reball CPU/RAM."],
      ["Jumps above 0.500A then drops to 0","Secondary rail short after PMIC (Display AVDD/ELVDD or RF PA)."]
    ]}
  ]},
  {t:"2. Charging Issues (USB Tester & IC)", s:[
    {n:1, h:"USB Tester Diagnostics", a:"Plug charger via USB Tester:", r:[
      ["5V / 0.00A","Check VBUS (5V) on sub-board, flex cable, and OVP IC."],
      ["5V / 0.45A (Fake/Slow Charging)","Check USB D+/D- data lines (22Ω resistors) and Type-C CC1/CC2 pins."],
      ["5V / 1.5A (Percentage Stuck)","Check BAT_ID, BAT_THERM (NTC resistor), or replace Charging IC (BQ/SMB/Hydra)."]
    ]}
  ]},
  {t:"3. No Display / No Backlight (LCD & OLED)", s:[
    {n:1, h:"LCD vs AMOLED Power Rails", a:"Inspect screen under strong flashlight:", r:[
      ["Image visible, no backlight (LCD)","Check Schottky diode, Boost Coil, and Backlight IC. LED_A must boost to 16V-28V."],
      ["Black screen on AMOLED/OLED","Check Octa PMIC outputs with screen connected: ELVDD (+4.6V), ELVSS (-4.4V), AVDD (+7.3V)."]
    ]}
  ]},
  {t:"4. No Service / Unknown Baseband", s:[
    {n:1, h:"IMEI & RF Front-End Check", a:"Dial *#06# and check Settings > About:", r:[
      ["No IMEI / Baseband Unknown","Check Baseband PMIC voltages or reball Interposer/Baseband CPU."],
      ["IMEI OK, No Service","Check coaxial antenna cable, RF Transceiver (WTR/SDR), and PA power rails."]
    ]}
  ]}
];

const F = [
  ["iPhone 13 / 14 / 15 Pro","No Service / Wi-Fi Greyed Out after drop","Interposer Middle Layer","Split sandwiched board at 180°C, clean pads, and reball interposer."],
  ["iPhone 11 / 12 / 13","Not Charging / Fast Battery Drain","Hydra IC (U3300)","Test Hydra lines with dock tester and replace Hydra IC."],
  ["iPhone X / XS / 11 Pro","Dead Phone (VDD_MAIN Short)","Interposer / VDD_MAIN Caps","Split boards, inject 1.5V/2A into VDD_MAIN, locate shorted cap with rosin."],
  ["Samsung A51 / A71 / M31","Stuck on Logo or Dead","Exynos 9611 CPU + RAM","Common cold joint defect. Lift, clean, and reball CPU & RAM."],
  ["Samsung A12 / A32 / A52","No Backlight after water damage","Backlight IC & LED_A Pin","Jumper corroded Anode line at FPC connector with 0.02mm wire."],
  ["Xiaomi Poco X3 Pro","Dead or White/Grey Screen Reboot","Snapdragon 860 CPU + RAM","Full CPU + RAM reballing permanently fixes the issue."],
  ["Oppo / Realme A53 / A74","Battery Temperature Warning","BAT_THERM NTC Resistor","Replace 10K or 47K thermistor near battery connector."]
];

const S = [
  ["C - Capacitor","Connected in parallel. Beeps on one side (GND) in continuity mode. Beeps on both sides = Shorted."],
  ["R - Resistor","Connected in series or pull-up. Measure in Ohms mode. OL = Open circuit, must replace with exact value."],
  ["L - Inductor / Coil","Connected in series. Must beep on both ends. Never jumper a Boost Coil!"],
  ["D - Diode / TVS","One-way valve (stripe = Cathode). Diode mode: 0.150V-0.600V one way, OL reverse."],
  ["FL / FB - Filter","Protects MIPI display/camera lines. Beeps on both ends; safe to jumper if open."]
];

const CODES = [
  ["Samsung Hardware Test","*#0*#"],
  ["Samsung Battery Status","*#0228#"],
  ["Xiaomi / Poco CIT Menu","*#*#6484#*#*"],
  ["Oppo / Realme Engineer Mode","*#899#"],
  ["Universal IMEI Check","*#06#"]
];

let lt = 'data';
const M = document.getElementById('main');

function tab(t, el) {
  document.querySelectorAll('.ni').forEach(x => x.classList.remove('on'));
  if(el) el.classList.add('on');
  if(t === 'w') {
    M.innerHTML = '<div class="ttl">Smart Fault Troubleshooter</div><div class="sub">Select symptom for step-by-step board diagnostics:</div>' +
      W.map((x,i) => '<div class="crd m-crd" onclick="openW('+i+')"><span>⚡ '+x.t+'</span><span style="color:#00E676">▶</span></div>').join('');
  } else if(t === 'f') {
    M.innerHTML = '<div class="ttl">Common Hardware Faults</div><input id="q" placeholder="Search model or IC (iPhone, A51, Poco)..." onkeyup="drawF()"><div id="fl"></div>';
    drawF();
  } else if(t === 'm') {
    M.innerHTML = '<div class="ttl">Diode Mode & SMD Lab</div>' +
      '<div class="crd"><div class="bdg">1. DIODE MODE ANALYZER</div><div class="sub">Red probe on GND, Black probe on test point:</div>' +
      '<div class="row"><button class="t-btn on" onclick="sl(\'data\',this)">Data/Display</button><button class="t-btn" onclick="sl(\'power\',this)">VBAT</button><button class="t-btn" onclick="sl(\'cpu\',this)">CPU Buck</button></div>' +
      '<input type="number" step="0.001" id="mv" placeholder="Enter reading (e.g. 0.420)">' +
      '<button class="btn" onclick="cm()">ANALYZE READING</button><button class="btn btn2" onclick="col()">READING SHOWS OL</button><div id="mr"></div></div>' +
      '<div class="crd"><div class="bdg">2. SMD RESISTOR DECODER</div><div class="sub">Enter 3-digit SMD code (e.g. 103, 472, 4R7):</div>' +
      '<input id="rv" placeholder="Enter code..." oninput="calcR()"><div id="rr" style="color:#00E676;font-weight:800;font-size:16px"></div></div>';
  } else if(t === 's') {
    M.innerHTML = '<div class="ttl">Schematics & Secret Codes</div><div class="bdg">DIAGNOSTIC SECRET CODES</div>' +
      CODES.map(c => '<div class="code-box"><span style="color:#fff;font-family:sans-serif;font-size:13px">'+c[0]+'</span><b>'+c[1]+'</b></div>').join('') +
      '<div class="bdg" style="margin-top:16px">SMD COMPONENT GUIDE</div>' +
      S.map(x => '<div class="crd"><b>'+x[0]+'</b><div class="rd">'+x[1]+'</div></div>').join('');
  }
}

function openW(i) {
  let x = W[i];
  M.innerHTML = '<div style="color:#00E676;font-weight:700;margin-bottom:12px;cursor:pointer" onclick="tab(\'w\')">◀ Back to Symptoms</div><div class="ttl">'+x.t+'</div>' +
    x.s.map(st => '<div class="crd s-crd"><div class="bdg">STEP '+st.n+'</div><div><b>'+st.h+'</b></div><div class="act">🔧 '+st.a+'</div>' +
    st.r.map(r => '<div class="rd"><span class="rv">📊 '+r[0]+'</span>'+r[1]+'</div>').join('') + '</div>').join('');
}

function drawF() {
  let q = (document.getElementById('q')?.value || '').toLowerCase();
  document.getElementById('fl').innerHTML = F.filter(x => x.join(' ').toLowerCase().includes(q)).map(x =>
    '<div class="crd" style="border-left:4px solid #38BDF8"><b>'+x[0]+'</b><div style="color:#F87171;margin-top:4px">⚠️ '+x[1]+'</div><div style="color:#FBBF24;margin-top:2px">🔍 '+x[2]+'</div><div style="margin-top:4px;font-size:13px;color:#E2E8F0">✅ '+x[3]+'</div></div>'
  ).join('');
}

function sl(t, el) { lt = t; document.querySelectorAll('.t-btn').forEach(b => b.classList.remove('on')); el.classList.add('on'); }

function cm() {
  let v = parseFloat(document.getElementById('mv').value); if(isNaN(v)) return;
  let s='Healthy Line', c='#00E676', m='Normal diode drop. Connection between connector and IC is intact.';
  if(v <= 0.015) { s='Short to Ground!'; c='#F87171'; m='Direct short! Check parallel capacitors or shorted IC using thermal/rosin method.'; }
  else if(v < 0.150 && lt !== 'cpu') { s='Leakage / Partial Short'; c='#FBBF24'; m='Abnormally low impedance for this rail. Possible leaky capacitor or IC.'; }
  else if(v < 0.150 && lt === 'cpu') { s='Normal CPU Buck Line'; m='CPU core/buck rails naturally have low impedance (0.020 - 0.120).'; }
  else if(v > 0.850) { s='High Impedance'; c='#FBBF24'; m='Possible track corrosion or cold solder joint under IC.'; }
  document.getElementById('mr').innerHTML = '<div class="rd" style="border:1px solid '+c+';margin-top:10px"><b style="color:'+c+'">'+s+'</b><div style="margin-top:4px">'+m+'</div></div>';
}

function col() { document.getElementById('mr').innerHTML = '<div class="rd" style="border:1px solid #F87171;margin-top:10px"><b style="color:#F87171">Open Line (OL)</b><div style="margin-top:4px">Broken trace, open series filter/coil, or disconnected IC pad.</div></div>'; }

function calcR() {
  let c = document.getElementById('rv').value.trim().toUpperCase(); let out = document.getElementById('rr');
  if(!c) { out.innerText = ''; return; }
  if(c.includes('R')) { out.innerText = 'Value: ' + c.replace('R', '.') + ' Ω'; return; }
  if(/^\d{3}$/.test(c)) {
    let val = parseInt(c.slice(0,2)) * Math.pow(10, parseInt(c[2]));
    out.innerText = val >= 1e6 ? 'Value: '+(val/1e6)+' MΩ' : val >= 1e3 ? 'Value: '+(val/1e3)+' KΩ' : 'Value: '+val+' Ω';
  } else { out.innerText = 'Enter 3 digits (e.g. 103) or R notation (4R7)'; }
}

tab('w');
