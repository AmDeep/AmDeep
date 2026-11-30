export type ProfileRecordCategory =
  | "experience"
  | "publication"
  | "project"
  | "education";

export interface ProfileRecordLink {
  label: string;
  href: string;
}

export interface ProfileRecord {
  id: string;
  category: ProfileRecordCategory;
  title: string;
  organization: string;
  date?: string;
  kind?: string;
  summary: string;
  authors?: string;
  citation?: string;
  links: ProfileRecordLink[];
}

const linkedIn = "https://www.linkedin.com/in/a-s-70a471a3/";
const portfolioArchive = "https://amdeep.github.io/";

export const profileRecords: ProfileRecord[] = [
  {
    id: "uhn-openlab",
    category: "experience",
    title: "LLM Engineer",
    organization: "UHN OpenLab",
    date: "Dec 2025 – Present",
    summary:
      "The public role description covers RAG-enhanced conversation tools, evaluation benchmarks, and multimodal input/output work with research and medical teams.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "binoloop",
    category: "experience",
    title: "Technical Project Manager",
    organization: "Binoloop",
    date: "Jan 2025 – Present",
    summary:
      "The public role description highlights product coordination, user flows, technical documentation, and AI/ML work.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "great-learning",
    category: "experience",
    title: "Instructor",
    organization: "Great Learning",
    date: "Dec 2024 – Present",
    summary:
      "The public role description covers instruction and project mentoring across Python, machine learning, RAG/LLMs, computer vision, MLOps, and agentic AI.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "biosyft",
    category: "experience",
    title: "Research & Development Engineer",
    organization: "BioSyft",
    date: "Dec 2024 – May 2026",
    summary:
      "The LinkedIn profile lists R&D work involving data analysis, ML/AI, testing, and technical documentation. Its dates are used here rather than the older portfolio listing.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "umbo-energy",
    category: "experience",
    title: "Founding Data Scientist",
    organization: "Umbo Energy",
    date: "Nov 2024 – Feb 2025",
    summary:
      "Role title and dates are transcribed from the public LinkedIn profile.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "nurtur",
    category: "experience",
    title: "Head of Engineering",
    organization: "nurtur",
    date: "Feb 2024 – Dec 2024",
    summary:
      "Role title and dates are transcribed from the public LinkedIn profile.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "ultraceuticals",
    category: "experience",
    title: "Cheminformatics · ML Engineer Lead",
    organization: "Ultraceuticals / Fortem Biosciences",
    date: "Jan 2022 – Present",
    summary:
      "The LinkedIn description covers drug-discovery and docking methods. The company team page uses the separate label “AI Alchemist” for its Fortem Core Team listing.",
    links: [
      { label: "LinkedIn role", href: linkedIn },
      {
        label: "Company team listing",
        href: "https://www.ultraceuticals.in/about#team",
      },
    ],
  },
  {
    id: "rbc",
    category: "experience",
    title: "Data Engineer",
    organization: "RBC",
    date: "Jan 2022 – Nov 2024",
    summary:
      "The public role description covers Airflow data workflows, automation, and operational documentation.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "circa",
    category: "experience",
    title: "Head of Product",
    organization: "Circa",
    date: "Dec 2021 – Oct 2023",
    summary:
      "The public role description covers product development and software related to life-cycle, energy, and carbon analysis.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "omdena",
    category: "experience",
    title: "Machine Learning Engineer",
    organization: "Omdena",
    date: "Jan 2020 – Present",
    summary:
      "The public role description covers machine-learning projects, data collection and cleaning, research, and pipeline generation.",
    links: [{ label: "LinkedIn role", href: linkedIn }],
  },
  {
    id: "nurovo",
    category: "experience",
    title: "Neural Engineering Lead",
    organization: "Nurovo",
    kind: "Development team",
    summary:
      "Listed on Nurovo’s development-team page, which links to the same public LinkedIn profile.",
    links: [
      {
        label: "Nurovo team page",
        href: "https://nurovo.com/development-team",
      },
    ],
  },
  {
    id: "paint-2026",
    category: "publication",
    title:
      "PAiNT: Perspective-Aware AI Identity and Narrative Toolkit for Generating Labeled Digital Footprints",
    organization: "Data · 11(7), 163",
    date: "2026",
    kind: "Research article",
    summary:
      "A generative toolkit for long-horizon persona trajectories and multimodal digital artifacts with ontology-aligned labels.",
    authors:
      "Jisung Shin, Daniel Platnick, Tanayjyot Singh Chawla, Li Zhang, Amardeep Singh, Kazi Rahman, Arnav Chandna, Marjan Alirezaie, and Hossein Rahnama.",
    citation:
      "Shin, J., Platnick, D., Singh Chawla, T., Zhang, L., Singh, A., Rahman, K., Chandna, A., Alirezaie, M., & Rahnama, H. (2026). PAiNT: Perspective-Aware AI Identity and Narrative Toolkit for Generating Labeled Digital Footprints. Data, 11(7), 163. https://doi.org/10.3390/data11070163",
    links: [
      {
        label: "Publisher article",
        href: "https://www.mdpi.com/2306-5729/11/7/163",
      },
      {
        label: "DOI",
        href: "https://doi.org/10.3390/data11070163",
      },
    ],
  },
  {
    id: "microplastics-2023",
    category: "publication",
    title: "Implementing Edge Based Object Detection For Microplastic Debris",
    organization: "arXiv:2307.16289",
    date: "2023",
    kind: "Preprint · course report",
    summary:
      "Explores image-based detection approaches for plastic debris and edge-oriented deployment constraints.",
    authors: "Amardeep Singh, Charles Jia, and Donald Kirk.",
    citation:
      "Singh, A., Jia, C., & Kirk, D. (2023). Implementing Edge Based Object Detection For Microplastic Debris. arXiv:2307.16289. https://doi.org/10.48550/arXiv.2307.16289",
    links: [
      {
        label: "arXiv record",
        href: "https://arxiv.org/abs/2307.16289",
      },
      {
        label: "Full text",
        href: "https://arxiv.org/pdf/2307.16289",
      },
    ],
  },
  {
    id: "biofuel-2023",
    category: "publication",
    title:
      "The Study and Optimization Of Production/Fermentation Processes In Biofuel Production",
    organization: "arXiv:2308.00717",
    date: "2023",
    kind: "Preprint",
    summary:
      "Reviews process variables and optimization approaches for biofuel production and fermentation.",
    authors: "Amardeep Singh.",
    citation:
      "Singh, A. (2023). The Study and Optimization Of Production/Fermentation Processes In Biofuel Production. arXiv:2308.00717. https://doi.org/10.48550/arXiv.2308.00717",
    links: [
      {
        label: "arXiv record",
        href: "https://arxiv.org/abs/2308.00717",
      },
      {
        label: "Full text",
        href: "https://arxiv.org/pdf/2308.00717",
      },
    ],
  },
  {
    id: "coffee-stain-2019",
    category: "publication",
    title: "Simulation Of Coffee Stain Effects Using ANSYS Fluent",
    organization: "Journal of Physics: Conference Series · 1276(1), 012004",
    date: "2019",
    kind: "Conference proceedings",
    summary:
      "A computational-fluid-dynamics study of coffee-stain effects using ANSYS Fluent.",
    authors: "Amardeep Singh.",
    citation:
      "Singh, A. (2019). Simulation Of Coffee Stain Effects Using ANSYS Fluent. Journal of Physics: Conference Series, 1276(1), 012004. https://doi.org/10.1088/1742-6596/1276/1/012004",
    links: [
      {
        label: "IOP publisher",
        href: "https://iopscience.iop.org/article/10.1088/1742-6596/1276/1/012004",
      },
      {
        label: "DOI",
        href: "https://doi.org/10.1088/1742-6596/1276/1/012004",
      },
    ],
  },
  {
    id: "themis-2020",
    category: "project",
    title: "Themis · AI-assisted legal document drafting",
    organization: "University of Toronto Entrepreneurship Hatchery",
    date: "2020",
    kind: "Co-founder · $20,000 Hatchery Prize",
    summary:
      "Themis built an AI-assisted Microsoft Office add-in for legal contract drafting. U of T Engineering identifies Amardeep as a co-founder and reports the team won the Hatchery’s $20,000 top prize.",
    links: [
      {
        label: "U of T award coverage",
        href: "https://chem-eng.utoronto.ca/news/cheme-students-take-home-top-prizes-at-hatcherys-2020-demo-day",
      },
      {
        label: "U of T startup feature",
        href: "https://news.engineering.utoronto.ca/four-emerging-startups-to-watch-from-hatcherys-virtual-demo-day-2020/",
      },
    ],
  },
  {
    id: "green4c-r42",
    category: "project",
    title: "R42 program · SuperBio machine-learning MVP",
    organization: "Green4C individual profile",
    date: "2022 profile",
    kind: "Applied research project",
    summary:
      "The Green4C profile describes work on an automated ML platform MVP intended to help biology researchers model biological datasets.",
    links: [
      {
        label: "Green4C profile",
        href: "https://www.greenforcare.eu/joing4c/amardeep-singh/",
      },
    ],
  },
  {
    id: "altereco-2020",
    category: "project",
    title: "Altereco",
    organization: "Personal portfolio project listing",
    date: "2020",
    kind: "Sustainable finance",
    summary:
      "The earlier portfolio describes a sustainable-finance application focused on greener shopping alternatives.",
    links: [{ label: "Portfolio archive", href: portfolioArchive }],
  },
  {
    id: "snowbirds-2025",
    category: "project",
    title: "Snowbirds Travel Assistant",
    organization: "Personal portfolio project listing",
    date: "2025",
    kind: "Travel product concept",
    summary:
      "The earlier portfolio lists a travel-assistant concept designed for snowbirds. No award amount is stated here.",
    links: [{ label: "Portfolio archive", href: portfolioArchive }],
  },
  {
    id: "uoft-meng",
    category: "education",
    title: "MEng · Chemical Engineering & Applied Chemistry",
    organization: "University of Toronto · Biomanufacturing emphasis",
    date: "2021 graduate spotlight",
    summary:
      "U of T Chemical Engineering’s graduate feature describes an MEng graduate with a Biomanufacturing emphasis.",
    links: [
      {
        label: "U of T graduate spotlight",
        href: "https://chem-eng.utoronto.ca/news/grad-shout-out-amardeep-singh/",
      },
      { label: "LinkedIn education", href: linkedIn },
    ],
  },
  {
    id: "uoft-beng",
    category: "education",
    title: "Bachelor of Engineering",
    organization: "University of Toronto",
    kind: "Education listed on LinkedIn",
    summary: "Degree listing transcribed from the public LinkedIn profile.",
    links: [{ label: "LinkedIn education", href: linkedIn }],
  },
  {
    id: "bits-beng",
    category: "education",
    title: "Bachelor of Engineering",
    organization: "BITS Pilani, Dubai Campus",
    kind: "Education listed on LinkedIn",
    summary: "Degree listing transcribed from the public LinkedIn profile.",
    links: [{ label: "LinkedIn education", href: linkedIn }],
  },
];
