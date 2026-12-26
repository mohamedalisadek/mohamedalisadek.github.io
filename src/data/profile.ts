export const profile = {
  name: 'Mohammed Ali Sadek',
  shortName: 'M. Ali Sadek',
  role: 'Communication & Information Engineering · Wireless Systems, Photonics Surrogates & Edge AI',
  headline: 'Building physics-aware AI surrogates, wireless communication systems, and on-device embedded intelligence.',
  subheadline:
    'Senior B.Sc. student in Communication & Information Engineering at Zewail City of Science and Technology (Expected 2027). My work bridges physical-layer wireless engineering, computational photonics, and real-time machine learning.',
  location: 'Cairo, Egypt',
  email: 'e.mohamedalisadek@gmail.com',
  github: 'https://github.com/mohamedalisadek',
  githubHandle: 'mohamedalisadek',
  linkedin: 'https://www.linkedin.com/in/mohammed-sadek2710',
  siteUrl: 'https://mohamedalisadek.github.io',

  highlights: [
    { value: '67%', label: 'Test error drop with MoE-KAN surrogates vs. MLP (submitted IICC/ICEENG 2027)' },
    { value: '3.83 / 4.0', label: 'Recent 3-semester GPA · ABET-accredited CIE at Zewail City' },
    { value: '< 0.5 ms', label: 'Analytical LP & QP O-RAN conflict solvers with 0/9,540 failures' },
    { value: '4 Domains', label: 'Wireless & SDR · Photonics PINNs · Edge AI · Computer Vision' },
  ],

  education: {
    institution: 'Zewail City of Science and Technology, Egypt',
    degree: 'B.Sc. in Communication and Information Engineering (ABET Accredited)',
    period: 'Expected 2027',
    gpaCumulative: '3.39 / 4.00 cumulative',
    gpaRecent: '3.83 / 4.00 over the last three semesters (Fall 2025 – Summer 2026)',
    coursework: [
      'Communications Theory',
      'Information Theory & Coding',
      'Digital & Wireless Communications',
      'Advanced Wireless Communications',
      'Digital Signal Processing',
      'Probability & Stochastic Processes',
      'Statistical Inference',
      'EM Fields & Waves I–II',
      'Machine Learning',
      'Deep Learning',
      'Embedded Systems',
      'Linear & Nonlinear Programming',
      'Advanced Computer Architecture',
    ],
  },

  research: [
    {
      title: 'Kolmogorov-Arnold and Mixture-of-Experts Surrogates for Silicon Mach-Zehnder Modulators',
      status: 'Submitted',
      venue: 'Submitted to 2027 International Conference for Innovations in Intelligent Computing and Cybersecurity (IICC), part of ICEENG 2027',
      authors: 'S. A. Rezk, M. A. Sadek, and M. Abdelaziz',
      meta: 'Faculty-supervised · Co-author (2 of 3) · JAX · Flax · KANs & MoE',
      slug: 'mzm-surrogate-kan-moe',
      bullets: [
        'Evaluated KANs and Mixture-of-Experts architectures as surrogate models for silicon Mach-Zehnder modulators, benchmarking against a state-of-the-art MLP baseline.',
        'Conducted a parameter-matched comparison (~336K parameters) across 9,614 devices; MoE-KAN and standalone KAN reduced test error by 67% and 65%, respectively, relative to the MLP.',
        'Demonstrated strong data efficiency: MoE-KAN trained on only 481 samples outperformed the MLP trained on all 7,691 training samples.',
      ],
    },
    {
      title: 'Deep-Learning Interpretation of Opto-Fluidic Interferometric Measurements',
      status: 'Ongoing',
      venue: 'Research Internship · Jul 2026 – Present · Zewail City',
      authors: 'Supervised by Prof. Noha Gaber',
      meta: 'Python · Optical Physics Modeling · Synthetic Data · Computer Vision',
      slug: 'wedge-interferometer',
      bullets: [
        'Developed a physical model of a tilted-mirror Fabry–Pérot cavity and a deterministic synthetic CCD fringe generator (v1 → v3) providing ground-truth fringe curves and supervision masks.',
        'Incorporated realistic laser speckle, shot/read noise, and Fraunhofer parasitic diffraction artifacts (Airy apertures, Babinet dust/bubbles, surface scratches) to train refractive-index vision estimators.',
      ],
    },
  ],

  experience: [
    {
      role: 'Robotics & Computer Vision Intern',
      organization: 'Zewail City of Science and Technology',
      period: 'Jun – Aug 2026',
      context: 'Supervised by Prof. Ahmed Alsayed · YOLOv8 · Raspberry Pi',
      bullets: [
        'Restored a solar-panel cleaning robot by troubleshooting and repairing its wheel and motor-driver systems.',
        'Deployed two YOLOv8 models on a Raspberry Pi using live USB camera frames: one for panel navigation and another for detecting dust accumulation and electrical damage.',
      ],
    },
    {
      role: 'Machine Learning Engineer Intern — Microsoft AI Track (DEPI)',
      organization: 'Digital Egypt Pioneers Initiative (MCIT)',
      period: 'Oct – Dec 2025',
      context: 'Azure ML · PyTorch · ONNX · CARLA',
      bullets: [
        'Developed end-to-end machine learning workflows and training pipelines using Azure Machine Learning.',
        'Built a 3D object-detection capstone on the KITTI dataset, exporting the trained model to ONNX and deploying it inside the CARLA autonomous-driving simulator.',
      ],
    },
    {
      role: 'IoT Summer Intern',
      organization: 'National Telecommunication Institute (NTI)',
      period: 'Aug – Sep 2025',
      context: 'ESP32 · MQTT · RTOS',
      bullets: [
        'Developed ESP32 firmware in C and MicroPython applying real-time operating system concepts, and built an MQTT-based smart LED control system.',
      ],
    },
    {
      role: 'Communication Systems Intern',
      organization: 'WE – Telecom Egypt Training Sector',
      period: 'Jul – Aug 2025',
      context: 'Nasr City, Egypt · Optical Fiber · GPON · VSAT',
      bullets: [
        'Gained hands-on experience in optical fiber networks (splicing, testing, FTTx design) and transport protocols including SDH, DWDM, and GPON.',
        'Studied OLT configuration, optical power budgeting, and VSAT satellite communication systems.',
      ],
    },
  ],

  skills: [
    {
      category: 'Communications & RF',
      items: [
        'DSP',
        'MATLAB (Communications Toolbox)',
        'Simulink',
        'LabVIEW',
        'USRP SDR',
        '16-QAM & OFDM (802.11a)',
        'Channel Modeling & Equalization',
        'BER Analysis',
        'Sionna RT',
      ],
    },
    {
      category: 'Machine Learning & Scientific AI',
      items: [
        'PyTorch',
        'TensorFlow',
        'JAX / Flax',
        'scikit-learn',
        'CNNs & TCNs',
        'Transformers',
        'KANs & Mixture-of-Experts',
        'PINNs & Surrogate Modeling',
        'Azure ML',
        'ONNX Runtime',
      ],
    },
    {
      category: 'Embedded & Edge Systems',
      items: [
        'PIC16F877A (Bare-Metal C)',
        'ESP32',
        'Raspberry Pi',
        'RTOS',
        'UART / I2C / PWM',
        'MQTT',
        'TensorFlow Lite',
        'SystemVerilog',
      ],
    },
    {
      category: 'EDA, Simulation & Programming',
      items: [
        'Python',
        'C / C++',
        'MATLAB',
        'SQL',
        'Git / GitHub',
        'Linux',
        'CST Studio Suite',
        'LTspice',
        'Cadence',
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
    { name: 'English', level: 'Fluent, technical and professional (English-medium B.Sc.)' },
    { name: 'Arabic', level: 'Native' },
  ],
} as const;
