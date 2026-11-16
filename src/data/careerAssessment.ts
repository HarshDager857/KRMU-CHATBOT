import {
  PROGRAMME_CATALOG,
  type ProgrammeCatalogItem,
} from '../utils/programmeCatalog';

export interface AssessmentQuestion {
  id: string;
  prompt: string;
  options: Array<{
    id: string;
    label: string;
    detail: string;
    clusterWeights?: Record<string, number>;
  }>;
}

export interface CareerClusterInfo {
  id: string;
  title: string;
  school: string;
  summary: string;
  programmeIds: string[];
}

export const CAREER_CLUSTERS: CareerClusterInfo[] = [
  {
    id: 'computing-engineering',
    title: 'Engineering, AI & Computing Systems',
    school: 'School of Engineering & Technology (SOET)',
    summary:
      'Suited for analytical problem-solvers interested in software development, data science, cybersecurity, robotics, and core engineering.',
    programmeIds: ['btech-cse', 'btech-aiml', 'bca', 'mca', 'mca-aiml'],
  },
  {
    id: 'business-analytics',
    title: 'Business Strategy, Finance & Management',
    school: 'School of Management & Commerce (SOMC)',
    summary:
      'Suited for structured planners, entrepreneurs, and leaders interested in corporate strategy, finance, marketing, and commerce.',
    programmeIds: ['bba', 'bba-bia', 'bcom-hons', 'mba'],
  },
  {
    id: 'law-policy',
    title: 'Law, Governance & Public Advocacy',
    school: 'School of Legal Studies (SOLS)',
    summary:
      'Suited for strong readers, communicators, and critical thinkers drawn to corporate law, litigation, and legal policy.',
    programmeIds: ['ba-bba-llb', 'llb'],
  },
  {
    id: 'health-sciences',
    title: 'Pharmacy, Healthcare & Applied Sciences',
    school: 'School of Medical & Allied Sciences / Basic & Applied Sciences',
    summary:
      'Suited for lab-oriented learners drawn to clinical care, pharmaceutical sciences, physiotherapy, and forensic sciences.',
    programmeIds: ['bpharm', 'bpt', 'bsc-forensic'],
  },
  {
    id: 'design-media-humanities',
    title: 'Architecture, Design, Media & Liberal Arts',
    school: 'SOAD / SJMC / SOLA / SOED',
    summary:
      'Suited for visual thinkers, storytellers, and educators exploring architecture, design studios, journalism, and psychology.',
    programmeIds: ['bdes', 'bajmc', 'ba-psych', 'barch'],
  },
];

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'level',
    prompt: '1. Which degree level are you planning to enter?',
    options: [
      {
        id: 'UG',
        label: 'Undergraduate (After Class 12)',
        detail: 'Bachelor degrees like B.Tech, BBA, BCA, B.Pharm, BA LL.B., B.Des',
      },
      {
        id: 'PG',
        label: 'Postgraduate (After Graduation)',
        detail: 'Master degrees like MBA, MCA, or specialist PG pathways',
      },
    ],
  },
  {
    id: 'interest',
    prompt: '2. Which type of work energises you most?',
    options: [
      {
        id: 'tech',
        label: 'Building software, systems & technical models',
        detail: 'Coding, AI tools, hardware, problem decomposition',
        clusterWeights: { 'computing-engineering': 3 },
      },
      {
        id: 'biz',
        label: 'Leading teams, markets & financial decisions',
        detail: 'Business models, entrepreneurship, operations, analytics',
        clusterWeights: { 'business-analytics': 3 },
      },
      {
        id: 'law',
        label: 'Debating policy, rights, contracts & reasoning',
        detail: 'Case analysis, advocacy, legal writing, governance',
        clusterWeights: { 'law-policy': 3 },
      },
      {
        id: 'health',
        label: 'Healthcare labs, life sciences & clinical support',
        detail: 'Pharmaceutical research, rehabilitation, forensic analysis',
        clusterWeights: { 'health-sciences': 3 },
      },
      {
        id: 'creative',
        label: 'Designing products, spaces, media & human stories',
        detail: 'UX design, architecture, journalism, behavioural psychology',
        clusterWeights: { 'design-media-humanities': 3 },
      },
    ],
  },
  {
    id: 'style',
    prompt: '3. What kind of college learning environment do you prefer?',
    options: [
      {
        id: 'labs',
        label: 'Hands-on computing or scientific labs',
        detail: 'Projects, prototypes, experiments, coding studios',
        clusterWeights: { 'computing-engineering': 2, 'health-sciences': 2 },
      },
      {
        id: 'cases',
        label: 'Case studies, teamwork & industry briefs',
        detail: 'Presentations, business simulations, live client projects',
        clusterWeights: { 'business-analytics': 2, 'law-policy': 1 },
      },
      {
        id: 'studios',
        label: 'Design studios, critique sessions & field work',
        detail: 'Portfolios, spatial models, newsroom & community projects',
        clusterWeights: { 'design-media-humanities': 2 },
      },
      {
        id: 'moot',
        label: 'Reading, research seminars & structured arguments',
        detail: 'Moot courts, research papers, policy debates',
        clusterWeights: { 'law-policy': 2, 'business-analytics': 1 },
      },
    ],
  },
  {
    id: 'subjects',
    prompt: '4. Which Class 12 / prior subject comfort feels closest to you?',
    options: [
      {
        id: 'pcm',
        label: 'Physics, Chemistry & Mathematics (PCM)',
        detail: 'Strong quantitative and engineering foundation',
        clusterWeights: { 'computing-engineering': 2, 'design-media-humanities': 1 },
      },
      {
        id: 'pcb',
        label: 'Physics, Chemistry & Biology (PCB)',
        detail: 'Medical, life science & allied health background',
        clusterWeights: { 'health-sciences': 3 },
      },
      {
        id: 'commerce',
        label: 'Commerce / Economics / Business / Accountancy',
        detail: 'Business, finance & management orientation',
        clusterWeights: { 'business-analytics': 2, 'law-policy': 1 },
      },
      {
        id: 'humanities',
        label: 'Humanities / Arts / Communication / Mixed',
        detail: 'Social sciences, legal studies, media, or UX design',
        clusterWeights: { 'law-policy': 2, 'design-media-humanities': 2 },
      },
    ],
  },
  {
    id: 'goal',
    prompt: '5. What matters most in your first career milestone after graduation?',
    options: [
      {
        id: 'product',
        label: 'Software / Tech product or engineering roles',
        detail: 'Developing systems, applications, and technical solutions',
        clusterWeights: { 'computing-engineering': 2 },
      },
      {
        id: 'mgmt',
        label: 'Corporate management, consulting or venture building',
        detail: 'Driving business growth, operations, or finance',
        clusterWeights: { 'business-analytics': 2 },
      },
      {
        id: 'practice',
        label: 'Licensed or regulated professional practice',
        detail: 'Legal bar practice, pharmacy, physiotherapy, or architecture',
        clusterWeights: { 'law-policy': 1, 'health-sciences': 2, 'design-media-humanities': 1 },
      },
      {
        id: 'creative-impact',
        label: 'Creative communication, UX design or counselling impact',
        detail: 'Media production, product experience, or behavioural sciences',
        clusterWeights: { 'design-media-humanities': 2 },
      },
    ],
  },
];

export interface CareerAssessmentEvaluation {
  level: 'UG' | 'PG';
  interestTrack: string;
  topClusters: CareerClusterInfo[];
  matchedProgrammes: ProgrammeCatalogItem[];
}

export function evaluateCareerAssessment(
  answers: Record<string, string>,
): CareerAssessmentEvaluation {
  const level: 'UG' | 'PG' = answers.level === 'PG' ? 'PG' : 'UG';
  const scores = new Map<string, number>();

  for (const cluster of CAREER_CLUSTERS) {
    scores.set(cluster.id, 0);
  }

  for (const question of ASSESSMENT_QUESTIONS) {
    const selectedId = answers[question.id];
    const selectedOpt = question.options.find((opt) => opt.id === selectedId);
    if (!selectedOpt?.clusterWeights) continue;
    for (const [clusterId, weight] of Object.entries(selectedOpt.clusterWeights)) {
      scores.set(clusterId, (scores.get(clusterId) ?? 0) + weight);
    }
  }

  const rankedClusters = [...CAREER_CLUSTERS].sort((a, b) => {
    const diff = (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0);
    return diff;
  });

  const topClusters = rankedClusters.slice(0, 2);

  // Filter real KRMU programmes matching level and top clusters
  const candidateIds = new Set<string>();
  for (const cluster of topClusters) {
    for (const id of cluster.programmeIds) {
      candidateIds.add(id);
    }
  }

  const matchesLevel = (prog: ProgrammeCatalogItem) =>
    level === 'UG'
      ? prog.degreeLevel === 'UG' || prog.degreeLevel === 'Integrated'
      : prog.degreeLevel === 'PG';

  let matchedProgrammes = PROGRAMME_CATALOG.filter(
    (prog) => matchesLevel(prog) && candidateIds.has(prog.id),
  );

  // If PG level was selected and fewer matches exist in top 2 clusters, include PG programmes cleanly
  if (matchedProgrammes.length === 0) {
    matchedProgrammes = PROGRAMME_CATALOG.filter((prog) => matchesLevel(prog));
  }

  return {
    level,
    interestTrack: topClusters[0]?.title || 'Interdisciplinary Pathways',
    topClusters,
    matchedProgrammes: matchedProgrammes.slice(0, 5),
  };
}
