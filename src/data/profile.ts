export const profile = {
  name: 'Mohammed Ali Sadek',
  shortName: 'M. Ali Sadek',
  role: 'AI + Wireless & Radio Propagation · Neural Surrogates · Reverse Engineering · Optics & Photonics · Embedded Edge AI',
  intro: 'Focused on AI + Wireless and radio propagation modeling, alongside building neural surrogates and reverse engineering.',
  subheadline:
    'Mohammed Ali Sadek — Communication & Information Engineering at Zewail City of Science and Technology. Focused on wireless communications first, then optics and photonics, and embedded edge AI.',
  location: 'Cairo, Egypt',
  email: 'e.mohamedalisadek@gmail.com',
  github: 'https://github.com/mohamedalisadek',
  githubHandle: 'mohamedalisadek',
  linkedin: 'https://www.linkedin.com/in/mohammed-sadek2710',
  siteUrl: 'https://mohamedalisadek.github.io',

  focusPillars: [
    {
      index: '01',
      title: 'AI + Wireless Communications',
      badge: 'Primary Focus',
      description:
        'Neural radio-map surrogates, ray-traced indoor Wi-Fi planning (Sionna RT), Open RAN optimization, IEEE 802.11a OFDM synchronization, and USRP SDR transceivers.',
      filterCategory: 'Wireless & AI',
    },
    {
      index: '02',
      title: 'Optics & Computational Photonics',
      badge: 'Secondary Focus',
      description:
        'KAN & Mixture-of-Experts surrogates for silicon Mach-Zehnder modulators and first-principles Fabry–Pérot wedge-interferometer optical modeling for vision sensing.',
      filterCategory: 'Optics & Photonics',
    },
    {
      index: '03',
      title: 'Embedded, Edge AI & Computer Vision',
      badge: 'Applied Systems',
      description:
        'Real-time microcontroller firmware (PIC, ESP32), Raspberry Pi quantized TFLite & YOLOv8 deployment, biomedical EEG TCNs, and automated optical inspection.',
      filterCategory: 'Embedded & Edge AI',
    },
  ],

  education: {
    institution: 'Zewail City of Science and Technology, Egypt',
    degree: 'B.Sc. in Communication and Information Engineering',
    accreditation: 'ABET accredited',
    period: 'Expected 2027',
    coursework: [
      'Advanced Wireless Communications',
      'Digital & Wireless Communications',
      'Communications Theory',
      'Information Theory & Coding',
      'Digital Signal Processing',
      'EM Fields & Waves I–II',
      'Linear & Nonlinear Programming',
      'Probability & Stochastic Processes',
      'Statistical Inference',
      'Machine Learning',
      'Deep Learning',
      'Embedded Systems',
      'Advanced Computer Architecture',
    ],
  },

  research: [
    {
      title: 'MANAR: Uncertainty-Aware Indoor Wi-Fi Coverage Prediction & AP Placement',
      status: 'Graduation Project',
      venue: 'Senior Design Project (Team 21 Lead) · Zewail City · 2026 – Present',
      authors: 'Supervised by Dr. Mahmoud Abdelaziz',
      meta: 'Sionna RT 2.2 · PyTorch · CQR / hetGP · IFC OpenBIM',
      slug: 'wifi-planner',
      bullets: [
        'Leading a 5-person team building a local Windows Wi-Fi planner unifying live COST 231 + ITU-R P.2040-4 previews (26 ms median) with on-demand NVIDIA Sionna RT ray tracing (154-room clinic verified in 6.2 s for 4 maps).',
        'Co-owning the 2D signal coverage model and IFC/training-data pipeline for Phase 2 uncertainty-aware neural surrogates (Conformalized Quantile Regression) and Phase 3 Bayesian AP optimization (hetGP + qNEHVI).',
      ],
    },
    {
      title: 'Kolmogorov-Arnold and Mixture-of-Experts Surrogates for Silicon Mach-Zehnder Modulators',
      status: 'Submitted',
      venue: 'Submitted to IICC 2027 (part of ICEENG 2027)',
      authors: 'S. A. Rezk, M. A. Sadek, and M. Abdelaziz (Co-author, 2 of 3)',
      meta: 'JAX · Flax · KANs & MoE · Silicon Photonics',
      slug: 'mzm-surrogate-kan-moe',
      bullets: [
        'Parameter-matched benchmark (~336K params, 9,614 devices): MoE-KAN and standalone KAN cut test error by 67% and 65% vs. a state-of-the-art MLP baseline.',
        'MoE-KAN trained on only 481 samples outperformed the MLP trained on all 7,691 training samples.',
      ],
    },
    {
      title: 'Deep-Learning Interpretation of Opto-Fluidic Interferometric Measurements',
      status: 'Ongoing',
      venue: 'Research Internship · Jul 2026 – Present · Zewail City',
      authors: 'Supervised by Prof. Noha Gaber',
      meta: 'Python · Fabry–Pérot Physics · Fraunhofer Diffraction · CV',
      slug: 'wedge-interferometer',
      bullets: [
        'Built progressive optical forward simulators (v1 → v3) and a deterministic 10,000-pair synthetic CCD fringe dataset with Fraunhofer parasitic artifacts and pixel-wise supervision masks for refractive-index vision estimation.',
      ],
    },
  ],

  experience: [
    {
      role: 'Robotics & Computer Vision Intern',
      organization: 'Zewail City of Science and Technology',
      period: 'Jun – Aug 2026',
      context: 'YOLOv8 · Raspberry Pi',
      summary: 'Solar-panel cleaning robot restoration with onboard Raspberry Pi YOLOv8 navigation and defect detection.',
      bullets: [
        'Restored a solar-panel cleaning robot (wheel & motor-driver repair) and deployed dual YOLOv8 models on Raspberry Pi for panel navigation and dust/electrical-damage detection.',
      ],
    },
    {
      role: 'Machine Learning Engineer Intern — Microsoft AI Track (DEPI)',
      organization: 'Digital Egypt Pioneers Initiative (MCIT)',
      period: 'Oct – Dec 2025',
      context: 'Azure ML · PyTorch · ONNX · CARLA',
      summary: 'Azure ML training pipelines and an ONNX-exported KITTI 3D object detector validated in the CARLA simulator.',
      bullets: [
        'Built Azure ML pipelines and a KITTI 3D object-detection capstone exported to ONNX and validated inside the CARLA autonomous-driving simulator.',
      ],
    },
    {
      role: 'IoT Summer Intern',
      organization: 'National Telecommunication Institute (NTI)',
      period: 'Aug – Sep 2025',
      context: 'ESP32 · MQTT · RTOS',
      summary: 'RTOS-based C and MicroPython firmware on ESP32 powering an MQTT smart lighting controller.',
      bullets: [
        'Developed C and MicroPython ESP32 firmware using RTOS principles and implemented an MQTT smart lighting controller.',
      ],
    },
    {
      role: 'Communication Systems Intern',
      organization: 'WE – Telecom Egypt Training Sector',
      period: 'Jul – Aug 2025',
      context: 'Optical Fiber · DWDM · GPON · VSAT',
      summary: 'Hands-on optical fiber splicing, FTTx/OLT power budgeting, SDH/DWDM/GPON transport, and VSAT satellite links.',
      bullets: [
        'Hands-on training in optical fiber splicing, testing, FTTx design, OLT power budgeting, SDH/DWDM/GPON transport, and VSAT satellite links.',
      ],
    },
  ],

  skills: [
    {
      category: 'Wireless Communications & RF',
      items: [
        'Radio Propagation Modeling',
        'Sionna RT (Ray Tracing)',
        'IEEE 802.11a/ax/be (OFDM & Wi-Fi)',
        'Open RAN (Near-RT RIC)',
        'USRP SDR & LabVIEW',
        '16-QAM & Equalization',
        'ITU-R P.2040-4 & COST 231',
        'MATLAB & Simulink',
        'DSP & BER Analysis',
        'CST Studio Suite',
      ],
    },
    {
      category: 'AI, Scientific ML & Optimization',
      items: [
        'PyTorch',
        'JAX / Flax',
        'TensorFlow & TFLite',
        'KANs & Mixture-of-Experts',
        'PINNs & Neural Surrogates',
        'Uncertainty Quantification (CQR)',
        'Bayesian Opt (BoTorch / hetGP)',
        'Linear & Quadratic Programming',
        'ONNX Runtime & Azure ML',
      ],
    },
    {
      category: 'Optics, Photonics & Simulation',
      items: [
        'Fabry–Pérot Interferometry',
        'Fraunhofer Diffraction Modeling',
        'Silicon Mach-Zehnder Modulators',
        'Synthetic Optical Dataset Pipelines',
        'Optical Fiber (DWDM / GPON)',
        'LTspice & Cadence',
      ],
    },
    {
      category: 'Embedded Systems, Reverse Engineering & Software',
      items: [
        'System & Protocol Reverse Engineering',
        'Python',
        'C / C++',
        'MATLAB',
        'PIC16F877A (Bare-Metal C)',
        'ESP32 & RTOS',
        'Raspberry Pi',
        'SystemVerilog',
        'Git / GitHub & Linux',
        'SQL',
      ],
    },
  ],

  certifications: [
    'Microsoft ML Engineer — DEPI Track (2025)',
    'Embedded C — MaharahTech (2025)',
    'Digital Twin — MaharahTech (2025)',
    'McKinsey Forward Learning Program (2025)',
  ],

  extracurriculars: [
    'Vice Head, Fundraising Committee — IEEE Zewail City Student Branch',
    'Committee Member, Activities and Services — Student Union, Zewail City',
  ],

  languages: [
    { name: 'English', level: 'Fluent, technical & professional' },
    { name: 'Arabic', level: 'Native' },
  ],
} as const;
