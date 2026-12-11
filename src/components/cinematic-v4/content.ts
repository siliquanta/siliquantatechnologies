// Chapter copy and annotations extracted from the supplied Engineering Edition.
export const chapters = [
  {
    "id": "processor",
    "short": "The chip",
    "title": [
      "From Logic to ",
      "Silicon."
    ],
    "description": "Explore the engineering behind modern semiconductor technology.",
    "label": "PACKAGE / PCB",
    "kind": "ENGINEERING VIEW",
    "annotations": [
      [
        "Electrical interface",
        "Package terminals connect the die to the board."
      ],
      [
        "Power delivery",
        "Dedicated connections supply power and ground."
      ],
      [
        "Signal integrity",
        "Board routing carries signals between components."
      ]
    ],
    "image": {
      "src": "/art/cinematic-v4/01-processor.webp",
      "width": 970,
      "height": 355,
      "alt": "Cinematic semiconductor processor and circuit board"
    }
  },
  {
    "id": "package",
    "short": "Package & die",
    "title": [
      "Inside the ",
      "chip."
    ],
    "description": "Discover the package, silicon die and critical layers.",
    "label": "DIE / SUBSTRATE",
    "kind": "ENGINEERING VIEW",
    "annotations": [
      [
        "Protective package",
        "The package protects the silicon and provides external connections."
      ],
      [
        "Silicon die",
        "The fabricated integrated circuit contains active devices and wiring."
      ],
      [
        "Substrate",
        "Redistributes electrical connections to package terminals."
      ]
    ],
    "image": {
      "src": "/art/cinematic-v4/02-package.webp",
      "width": 920,
      "height": 285,
      "alt": "Exploded semiconductor package with separated die and substrate"
    }
  },
  {
    "id": "architecture",
    "short": "Architecture",
    "title": [
      "The silicon ",
      "blueprint."
    ],
    "description": "Explore the intricate functional blocks and on-chip architecture.",
    "label": "FLOORPLAN / ROUTING",
    "kind": "ENGINEERING VIEW",
    "annotations": [
      [
        "Functional blocks",
        "Logic and memory occupy planned regions of the die."
      ],
      [
        "Placement & clock",
        "Standard cells and clock networks are arranged to meet timing goals."
      ],
      [
        "Metal routing",
        "Interconnect layers link cells through wires and vias."
      ]
    ],
    "image": {
      "src": "/art/cinematic-v4/03-architecture.webp",
      "width": 1137,
      "height": 230,
      "alt": "Concept rendering of internal silicon architecture and routing"
    }
  },
  {
    "id": "interconnects",
    "short": "Interconnects",
    "title": [
      "The metal ",
      "network."
    ],
    "description": "Explore how multiple wiring levels connect the devices below.",
    "label": "BEOL / INTERCONNECT",
    "kind": "SCHEMATIC VIEW",
    "annotations": [
      [
        "Metal layers",
        "Wires carry signals and distribute power."
      ],
      [
        "Vias",
        "Vertical connections join adjacent wiring levels."
      ],
      [
        "Dielectric",
        "Insulating material separates conductive structures."
      ]
    ]
  },
  {
    "id": "transistors",
    "short": "Transistors",
    "title": [
      "At the ",
      "transistor."
    ],
    "description": "A simplified look at the FinFET device architecture.",
    "label": "FEOL / FINFET",
    "kind": "SCHEMATIC VIEW",
    "annotations": [
      [
        "Fin",
        "A raised semiconductor channel."
      ],
      [
        "Gate",
        "Controls channel conduction through an electric field."
      ],
      [
        "Source and drain",
        "Terminals through which channel current flows."
      ]
    ]
  }
] as const;

export const workflow = [
  [
    "Synthesis",
    "Translate RTL into a gate-level netlist."
  ],
  [
    "Floorplanning",
    "Define die regions, macros and power planning."
  ],
  [
    "Placement",
    "Position standard cells within legal sites."
  ],
  [
    "Clock tree synthesis",
    "Distribute clock signals while managing skew."
  ],
  [
    "Routing",
    "Connect pins using metal layers and vias."
  ],
  [
    "Signoff",
    "Check timing, physical rules and other design constraints."
  ]
] as const;
