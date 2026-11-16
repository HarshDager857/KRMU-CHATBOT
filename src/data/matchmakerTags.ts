export type FavouriteSubjectId =
  | 'accountancy_business'
  | 'maths_stats'
  | 'economics_finance'
  | 'cs_coding'
  | 'physics_chemistry'
  | 'biology_health'
  | 'media_writing'
  | 'design_arts'
  | 'law_social'
  | 'psychology';

export type StrengthId =
  | 'analytical'
  | 'creative'
  | 'communication'
  | 'hands-on'
  | 'leadership';

export type PreferredIndustryId =
  | 'analytics_consulting'
  | 'tech_ai'
  | 'finance_banking'
  | 'marketing_media'
  | 'law_policy'
  | 'design_ux'
  | 'healthcare_pharma'
  | 'education_research'
  | 'startups_entrepreneurship';

export type CareerAspirationId =
  | 'business_data_analyst'
  | 'software_ai_engineer'
  | 'management_leader'
  | 'finance_specialist'
  | 'legal_professional'
  | 'designer_architect'
  | 'healthcare_specialist'
  | 'educator_researcher';

export type LongTermGoalId =
  | 'industry_job'
  | 'higher_studies'
  | 'entrepreneurship'
  | 'research_phd'
  | 'public_legal_service';

export type RoutePreferenceId = '3yr' | '4yr' | 'any';

export interface ChipOption<T extends string> {
  id: T;
  en: string;
  hi: string;
}

export const FAVOURITE_SUBJECT_OPTIONS: ChipOption<FavouriteSubjectId>[] = [
  { id: 'accountancy_business', en: 'Accountancy & Business Studies', hi: 'लेखाशास्त्र एवं व्यवसाय अध्ययन' },
  { id: 'maths_stats', en: 'Mathematics & Statistics', hi: 'गणित एवं सांख्यिकी' },
  { id: 'economics_finance', en: 'Economics & Finance', hi: 'अर्थशास्त्र एवं वित्त' },
  { id: 'cs_coding', en: 'Computer Science & Coding', hi: 'कंप्यूटर साइंस एवं कोडिंग' },
  { id: 'physics_chemistry', en: 'Physics & Chemistry', hi: 'भौतिकी एवं रसायन विज्ञान' },
  { id: 'biology_health', en: 'Biology & Health Sciences', hi: 'जीवविज्ञान एवं स्वास्थ्य विज्ञान' },
  { id: 'media_writing', en: 'English, Writing & Media', hi: 'अंग्रेज़ी, लेखन एवं मीडिया' },
  { id: 'design_arts', en: 'Fine Arts & Visual Design', hi: 'ललित कला एवं डिज़ाइन' },
  { id: 'law_social', en: 'Law, Civics & Social Studies', hi: 'कानून, नागरिक शास्त्र एवं समाजशास्त्र' },
  { id: 'psychology', en: 'Psychology & Education', hi: 'मनोविज्ञान एवं शिक्षा' },
];

export const STRENGTH_OPTIONS: ChipOption<StrengthId>[] = [
  { id: 'analytical', en: 'Analytical', hi: 'विश्लेषणात्मक (Analytical)' },
  { id: 'creative', en: 'Creative', hi: 'रचनात्मक (Creative)' },
  { id: 'communication', en: 'Communication', hi: 'संचार कौशल (Communication)' },
  { id: 'hands-on', en: 'Hands-on', hi: 'व्यावहारिक / प्रैक्टिकल (Hands-on)' },
  { id: 'leadership', en: 'Leadership', hi: 'नेतृत्व क्षमता (Leadership)' },
];

export const PREFERRED_INDUSTRY_OPTIONS: ChipOption<PreferredIndustryId>[] = [
  { id: 'analytics_consulting', en: 'Business Analytics & Consulting', hi: 'बिज़नेस एनालिटिक्स एवं कंसल्टिंग' },
  { id: 'tech_ai', en: 'Tech, AI & Software', hi: 'टेक, AI एवं सॉफ्टवेयर' },
  { id: 'finance_banking', en: 'Finance, Banking & Accounting', hi: 'वित्त, बैंकिंग एवं अकाउंटिंग' },
  { id: 'marketing_media', en: 'Marketing, Media & Digital', hi: 'मार्केटिंग, मीडिया एवं डिजिटल' },
  { id: 'law_policy', en: 'Law & Corporate Policy', hi: 'कानून एवं कॉर्पोरेट नीति' },
  { id: 'design_ux', en: 'Design, Architecture & UX', hi: 'डिज़ाइन, आर्किटेक्चर एवं UX' },
  { id: 'healthcare_pharma', en: 'Healthcare, Pharma & Biotech', hi: 'हेल्थकेयर, फार्मा एवं बायोटेक' },
  { id: 'education_research', en: 'Education & Research', hi: 'शिक्षा एवं शोध' },
  { id: 'startups_entrepreneurship', en: 'Entrepreneurship & Startups', hi: 'उद्यमिता एवं स्टार्टअप्स' },
];

export const CAREER_ASPIRATION_OPTIONS: ChipOption<CareerAspirationId>[] = [
  { id: 'business_data_analyst', en: 'Business / Data Analyst', hi: 'बिज़नेस / डेटा एनालिस्ट' },
  { id: 'software_ai_engineer', en: 'Software / AI / Cyber Engineer', hi: 'सॉफ्टवेयर / AI / साइबर इंजीनियर' },
  { id: 'management_leader', en: 'Management & Strategy Lead', hi: 'प्रबंधन एवं रणनीति नेतृत्व' },
  { id: 'finance_specialist', en: 'Finance / Accounting Specialist', hi: 'वित्त / अकाउंटिंग विशेषज्ञ' },
  { id: 'legal_professional', en: 'Legal / Corporate Counsel', hi: 'कानूनी / कॉर्पोरेट सलाहकार' },
  { id: 'designer_architect', en: 'Designer / Architect / Creator', hi: 'डिज़ाइनर / आर्किटेक्ट / क्रिएटर' },
  { id: 'healthcare_specialist', en: 'Healthcare / Clinical / Pharma Specialist', hi: 'हेल्थकेयर / क्लिनिकल / फार्मा विशेषज्ञ' },
  { id: 'educator_researcher', en: 'Educator / Academic Researcher', hi: 'शिक्षक / शैक्षणिक शोधकर्ता' },
];

export const LONG_TERM_GOAL_OPTIONS: ChipOption<LongTermGoalId>[] = [
  { id: 'industry_job', en: 'Enter industry right after graduation', hi: 'स्नातक के तुरंत बाद इंडस्ट्री में प्रवेश' },
  { id: 'higher_studies', en: "MBA / Master's / Higher studies", hi: 'MBA / मास्टर्स / उच्च अध्ययन' },
  { id: 'entrepreneurship', en: 'Build a startup / family business', hi: 'स्टार्टअप या व्यवसाय शुरू करना' },
  { id: 'research_phd', en: 'Research & Doctoral studies (PhD)', hi: 'शोध एवं डॉक्टरेट (PhD)' },
  { id: 'public_legal_service', en: 'Legal practice / Policy / Regulatory roles', hi: 'कानूनी अभ्यास / नीति / नियामक भूमिकाएँ' },
];

export const ROUTE_PREFERENCE_OPTIONS: ChipOption<RoutePreferenceId>[] = [
  { id: '3yr', en: '3-year degree route', hi: '3-वर्षीय डिग्री मार्ग' },
  { id: '4yr', en: '4-year Honours / Research route', hi: '4-वर्षीय ऑनर्स / रिसर्च मार्ग' },
  { id: 'any', en: 'Flexible (3-year, 4-year, or 5-year)', hi: 'लचीला (3, 4 या 5-वर्षीय)' },
];

export interface ProgrammeInterestTags {
  subjects: FavouriteSubjectId[];
  strengths: StrengthId[];
  industries: PreferredIndustryId[];
  aspirations: CareerAspirationId[];
  longTermGoals: LongTermGoalId[];
  routes: Array<'3yr' | '4yr'>;
}

export interface SpecialisationMatchmakerMeta {
  eligibilityRuleId: string;
  interestTags: ProgrammeInterestTags;
  academicSupportNote?: string;
  careerDirections: string[];
  pdfQuery: string;
  officialPageUrl: string;
}

export const MATCHMAKER_META_BY_SPEC: Record<string, SpecialisationMatchmakerMeta> = {
  // B.Tech
  'CSE': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['cs_coding', 'physics_chemistry', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'startups_entrepreneurship'],
      aspirations: ['software_ai_engineer'],
      longTermGoals: ['industry_job', 'higher_studies', 'entrepreneurship'],
      routes: ['4yr'],
    },
    careerDirections: ['Software Developer', 'Systems Engineer', 'Cloud & Backend Developer', 'Technology Analyst'],
    pdfQuery: 'B.Tech Computer Science and Engineering CSE curriculum subjects programming algorithms',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'CSE (AI & ML)': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats', 'physics_chemistry'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'analytics_consulting'],
      aspirations: ['software_ai_engineer', 'business_data_analyst'],
      longTermGoals: ['industry_job', 'research_phd', 'higher_studies'],
      routes: ['4yr'],
    },
    academicSupportNote: 'Offered with IBM and Microsoft certification support (confirm current modules with admissions).',
    careerDirections: ['AI / Machine Learning Engineer', 'Data Scientist', 'Applied ML Developer', 'Research Associate'],
    pdfQuery: 'B.Tech CSE Artificial Intelligence and Machine Learning AI ML curriculum subjects PSO',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'CSE (Data Science)': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats', 'physics_chemistry'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'analytics_consulting'],
      aspirations: ['business_data_analyst', 'software_ai_engineer'],
      longTermGoals: ['industry_job', 'higher_studies', 'research_phd'],
      routes: ['4yr'],
    },
    academicSupportNote: 'Offered with IBM and Microsoft certification support (confirm current modules with admissions).',
    careerDirections: ['Data Engineer', 'Data Scientist', 'Analytics Engineer', 'Quantitative Systems Analyst'],
    pdfQuery: 'B.Tech CSE Data Science curriculum subjects predictive analytics database PSO',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'CSE (Cyber Security)': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['cs_coding', 'physics_chemistry', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai'],
      aspirations: ['software_ai_engineer'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['4yr'],
    },
    academicSupportNote: 'Offered with EC-Council academic support for Cyber Security.',
    careerDirections: ['Cyber Security Analyst', 'Network Security Engineer', 'SOC Analyst', 'Information Security Specialist'],
    pdfQuery: 'B.Tech CSE Cyber Security curriculum subjects EC-Council',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'CSE (Full Stack Development)': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats', 'physics_chemistry'],
      strengths: ['hands-on', 'creative', 'analytical'],
      industries: ['tech_ai', 'startups_entrepreneurship'],
      aspirations: ['software_ai_engineer'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['4yr'],
    },
    academicSupportNote: 'Offered with ImaginXP industry support.',
    careerDirections: ['Full Stack Web Developer', 'Frontend / Backend Engineer', 'Product Engineer', 'Application Developer'],
    pdfQuery: 'B.Tech CSE Full Stack Development curriculum subjects ImaginXP',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'CSE (UX/UI)': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['cs_coding', 'design_arts'],
      strengths: ['creative', 'hands-on', 'communication'],
      industries: ['design_ux', 'tech_ai'],
      aspirations: ['designer_architect', 'software_ai_engineer'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['4yr'],
    },
    academicSupportNote: 'Offered with ImaginXP industry support.',
    careerDirections: ['UI/UX Engineer', 'Product Designer', 'Front-end Interaction Developer', 'Usability Specialist'],
    pdfQuery: 'B.Tech CSE UX UI curriculum subjects design thinking ImaginXP',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'CSE (Robotics & AI)': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['physics_chemistry', 'cs_coding', 'maths_stats'],
      strengths: ['hands-on', 'analytical'],
      industries: ['tech_ai'],
      aspirations: ['software_ai_engineer'],
      longTermGoals: ['industry_job', 'research_phd'],
      routes: ['4yr'],
    },
    careerDirections: ['Robotics Systems Engineer', 'Automation Engineer', 'Embedded AI Developer', 'Computer Vision Specialist'],
    pdfQuery: 'B.Tech CSE Robotics and AI curriculum subjects automation',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'Lateral Entry B.Tech': {
    eligibilityRuleId: 'btech',
    interestTags: {
      subjects: ['cs_coding', 'physics_chemistry', 'maths_stats'],
      strengths: ['hands-on', 'analytical'],
      industries: ['tech_ai'],
      aspirations: ['software_ai_engineer'],
      longTermGoals: ['industry_job'],
      routes: ['3yr'],
    },
    careerDirections: ['Software Developer', 'Systems Engineer', 'Technical Lead'],
    pdfQuery: 'Lateral Entry B.Tech curriculum engineering',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // BBA
  'BBA (General: HR, Marketing, Finance, International Business, Travel & Tourism)': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance', 'media_writing'],
      strengths: ['leadership', 'communication'],
      industries: ['marketing_media', 'finance_banking', 'analytics_consulting'],
      aspirations: ['management_leader', 'finance_specialist'],
      longTermGoals: ['industry_job', 'higher_studies', 'entrepreneurship'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Management Trainee', 'HR / Talent Associate', 'Marketing Coordinator', 'Operations & Client Executive'],
    pdfQuery: 'BBA HR Marketing Finance International Business curriculum courses SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA Business Intelligence & Analytics (with EY)': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance', 'maths_stats', 'cs_coding'],
      strengths: ['analytical', 'leadership', 'communication'],
      industries: ['analytics_consulting', 'finance_banking', 'tech_ai'],
      aspirations: ['business_data_analyst', 'management_leader'],
      longTermGoals: ['industry_job', 'higher_studies', 'entrepreneurship'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Offered with academic support from EY (available as a 3-year degree or 4-year Honours with Research route).',
    careerDirections: ['Business Intelligence Analyst', 'Data & Operations Analyst', 'Management Consulting Associate', 'Market & Financial Analytics Associate'],
    pdfQuery: 'BBA Business Intelligence and Analytics Python SQL Advanced Excel Financial Modelling HR Analytics Supply Chain Analytics Econometrics',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA Entrepreneurship': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance'],
      strengths: ['leadership', 'creative', 'communication', 'hands-on'],
      industries: ['startups_entrepreneurship', 'marketing_media'],
      aspirations: ['management_leader'],
      longTermGoals: ['entrepreneurship', 'industry_job'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Offered with academic support from GCEC Global Foundation and KEIC incubation support.',
    careerDirections: ['Startup Founder / Venture Builder', 'Business Development Associate', 'Product & Growth Manager', 'Family Business Lead'],
    pdfQuery: 'BBA Entrepreneurship GCEC incubation curriculum courses SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA Digital Marketing': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'media_writing'],
      strengths: ['creative', 'communication', 'analytical'],
      industries: ['marketing_media', 'startups_entrepreneurship', 'analytics_consulting'],
      aspirations: ['management_leader', 'business_data_analyst'],
      longTermGoals: ['industry_job', 'entrepreneurship', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Offered with academic support from IIDE (Digital Marketing).',
    careerDirections: ['Digital Marketing Strategist', 'Performance & Growth Marketer', 'Brand & Content Manager', 'Marketing Analytics Associate'],
    pdfQuery: 'BBA Digital Marketing IIDE curriculum courses SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA Logistics & Supply Chain': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'maths_stats', 'economics_finance'],
      strengths: ['analytical', 'hands-on', 'leadership'],
      industries: ['analytics_consulting', 'startups_entrepreneurship'],
      aspirations: ['management_leader', 'business_data_analyst'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Offered with industry support from Safexpress.',
    careerDirections: ['Supply Chain Analyst', 'Logistics Operations Coordinator', 'Procurement Associate', 'Inventory Planning Lead'],
    pdfQuery: 'BBA Logistics and Supply Chain Safexpress curriculum courses SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA International Accounting & Finance (ACCA)': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance', 'maths_stats'],
      strengths: ['analytical', 'leadership'],
      industries: ['finance_banking', 'analytics_consulting'],
      aspirations: ['finance_specialist', 'business_data_analyst'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Offered with academic support from Grant Thornton under ACCA, UK.',
    careerDirections: ['Financial Analyst', 'Audit & Assurance Associate', 'Corporate Accounting Specialist', 'Management Accountant'],
    pdfQuery: 'BBA International Accounting and Finance ACCA Grant Thornton curriculum courses SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA Honours (4-year)': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance'],
      strengths: ['leadership', 'communication', 'analytical'],
      industries: ['analytics_consulting', 'finance_banking', 'marketing_media'],
      aspirations: ['management_leader', 'finance_specialist'],
      longTermGoals: ['higher_studies', 'industry_job', 'research_phd'],
      routes: ['4yr'],
    },
    careerDirections: ['Management Associate', 'Corporate Strategy Trainee', 'Business Operations Analyst'],
    pdfQuery: 'BBA Honours 4-year curriculum courses SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA Honours with Research': {
    eligibilityRuleId: 'bba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance', 'maths_stats'],
      strengths: ['analytical', 'leadership', 'communication'],
      industries: ['analytics_consulting', 'education_research', 'finance_banking'],
      aspirations: ['management_leader', 'business_data_analyst', 'educator_researcher'],
      longTermGoals: ['research_phd', 'higher_studies'],
      routes: ['4yr'],
    },
    careerDirections: ['Management Research Associate', 'Business Strategy Analyst', 'Policy & Market Researcher'],
    pdfQuery: 'BBA Honours with Research 4-year curriculum research SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // B.Com
  'B.Com (Hons)': {
    eligibilityRuleId: 'bcom-hons',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance', 'maths_stats'],
      strengths: ['analytical'],
      industries: ['finance_banking', 'analytics_consulting'],
      aspirations: ['finance_specialist', 'business_data_analyst'],
      longTermGoals: ['higher_studies', 'industry_job'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Accounting & Tax Associate', 'Financial Operations Analyst', 'Banking & Audit Executive'],
    pdfQuery: 'B.Com Hons curriculum subjects accounting finance SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Com (Hons) International Accounting & Finance (ACCA)': {
    eligibilityRuleId: 'bcom-hons',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance', 'maths_stats'],
      strengths: ['analytical'],
      industries: ['finance_banking', 'analytics_consulting'],
      aspirations: ['finance_specialist'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Course contents developed with Grant Thornton under ACCA, UK.',
    careerDirections: ['International Accounting Specialist', 'Audit & Tax Analyst', 'Corporate Finance Associate'],
    pdfQuery: 'B.Com International Accounting and Finance ACCA Grant Thornton financial standards taxation',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Com Programme': {
    eligibilityRuleId: 'bcom-hons',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance'],
      strengths: ['analytical', 'communication'],
      industries: ['finance_banking'],
      aspirations: ['finance_specialist', 'management_leader'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr'],
    },
    careerDirections: ['Accounts Executive', 'Banking Associate', 'Commerce & Business Operations Trainee'],
    pdfQuery: 'B.Com Programme commerce accounting curriculum SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // BCA
  'BCA (AI & Data Science)': {
    eligibilityRuleId: 'bca',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'analytics_consulting'],
      aspirations: ['software_ai_engineer', 'business_data_analyst'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Offered with IBM and Microsoft certification support.',
    careerDirections: ['Junior Data Analyst', 'Python / AI Application Developer', 'BI & Database Associate'],
    pdfQuery: 'BCA AI Data Science curriculum subjects machine learning data analytics coding SOET',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BCA (Cyber Security)': {
    eligibilityRuleId: 'bca',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai'],
      aspirations: ['software_ai_engineer'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Security Operations Associate', 'Network & Systems Administrator', 'Application Security Analyst'],
    pdfQuery: 'BCA Cyber Security curriculum subjects SOET Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BCA Honours (4-year)': {
    eligibilityRuleId: 'bca',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'analytics_consulting'],
      aspirations: ['software_ai_engineer', 'business_data_analyst'],
      longTermGoals: ['higher_studies', 'research_phd', 'industry_job'],
      routes: ['4yr'],
    },
    careerDirections: ['Software Developer', 'Data & Cloud Systems Analyst', 'Technical Consultant'],
    pdfQuery: 'BCA Honours 4-year curriculum computer applications SOET',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // MBA & Integrated
  'MBA (with IBM support)': {
    eligibilityRuleId: 'mba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance', 'maths_stats'],
      strengths: ['leadership', 'analytical', 'communication'],
      industries: ['analytics_consulting', 'finance_banking', 'marketing_media'],
      aspirations: ['management_leader', 'business_data_analyst', 'finance_specialist'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['3yr', '4yr'],
    },
    academicSupportNote: 'Offered with IBM academic support.',
    careerDirections: ['Management Consultant', 'Product / Strategy Manager', 'Financial or Business Analytics Manager'],
    pdfQuery: 'MBA IBM curriculum management analytics finance marketing SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'Integrated BBA + MBA': {
    eligibilityRuleId: 'integrated-bba-mba',
    interestTags: {
      subjects: ['accountancy_business', 'economics_finance'],
      strengths: ['leadership', 'communication', 'analytical'],
      industries: ['analytics_consulting', 'finance_banking', 'startups_entrepreneurship'],
      aspirations: ['management_leader', 'finance_specialist'],
      longTermGoals: ['higher_studies', 'industry_job', 'entrepreneurship'],
      routes: ['4yr'],
    },
    careerDirections: ['Corporate Management Trainee', 'Business Strategy Associate', 'Operations & Finance Manager'],
    pdfQuery: 'Integrated BBA MBA curriculum SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // MCA / M.Tech
  'MCA': {
    eligibilityRuleId: 'mca',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai'],
      aspirations: ['software_ai_engineer'],
      longTermGoals: ['industry_job'],
      routes: ['3yr'],
    },
    careerDirections: ['Software Engineer', 'Backend & Database Developer', 'Enterprise Systems Analyst'],
    pdfQuery: 'MCA Master of Computer Applications curriculum subjects SOET',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'MCA (AI & ML)': {
    eligibilityRuleId: 'mca',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'analytics_consulting'],
      aspirations: ['software_ai_engineer', 'business_data_analyst'],
      longTermGoals: ['industry_job', 'research_phd'],
      routes: ['3yr'],
    },
    careerDirections: ['ML Engineer', 'Data Science Specialist', 'AI Software Developer'],
    pdfQuery: 'MCA AI and ML curriculum subjects SOET',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'M.Tech': {
    eligibilityRuleId: 'mtech',
    interestTags: {
      subjects: ['cs_coding', 'physics_chemistry', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'education_research'],
      aspirations: ['software_ai_engineer', 'educator_researcher'],
      longTermGoals: ['research_phd', 'industry_job'],
      routes: ['3yr'],
    },
    careerDirections: ['Senior R&D Engineer', 'Systems Architect', 'Engineering Researcher / Lecturer'],
    pdfQuery: 'M.Tech curriculum subjects SOET',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // Law
  'BA LLB (Hons)': {
    eligibilityRuleId: 'ba-bba-llb',
    interestTags: {
      subjects: ['law_social', 'media_writing', 'economics_finance'],
      strengths: ['communication', 'analytical', 'leadership'],
      industries: ['law_policy', 'education_research'],
      aspirations: ['legal_professional'],
      longTermGoals: ['public_legal_service', 'industry_job', 'higher_studies'],
      routes: ['4yr'],
    },
    careerDirections: ['Advocate / Litigation Associate', 'Legal Researcher', 'Policy & Compliance Analyst', 'Judicial Services Aspirant'],
    pdfQuery: 'BA LLB Hons moot court legal studies curriculum SOLS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BBA LLB (Hons)': {
    eligibilityRuleId: 'ba-bba-llb',
    interestTags: {
      subjects: ['law_social', 'accountancy_business', 'economics_finance'],
      strengths: ['analytical', 'communication', 'leadership'],
      industries: ['law_policy', 'finance_banking', 'analytics_consulting'],
      aspirations: ['legal_professional', 'management_leader'],
      longTermGoals: ['public_legal_service', 'industry_job'],
      routes: ['4yr'],
    },
    careerDirections: ['Corporate Law Associate', 'Mergers & Compliance Analyst', 'In-house Legal Counsel Trainee'],
    pdfQuery: 'BBA LLB Hons corporate law business management moot court curriculum SOLS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'LLB (Hons, 3-year)': {
    eligibilityRuleId: 'llb-3yr',
    interestTags: {
      subjects: ['law_social', 'media_writing'],
      strengths: ['communication', 'analytical'],
      industries: ['law_policy'],
      aspirations: ['legal_professional'],
      longTermGoals: ['public_legal_service', 'industry_job'],
      routes: ['3yr'],
    },
    careerDirections: ['Advocate', 'Legal Compliance Executive', 'Corporate Legal Associate'],
    pdfQuery: 'LLB 3-year curriculum moot court legal studies SOLS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'LLM': {
    eligibilityRuleId: 'llm',
    interestTags: {
      subjects: ['law_social'],
      strengths: ['analytical', 'communication'],
      industries: ['law_policy', 'education_research'],
      aspirations: ['legal_professional', 'educator_researcher'],
      longTermGoals: ['research_phd', 'public_legal_service'],
      routes: ['3yr'],
    },
    careerDirections: ['Legal Academic / Researcher', 'Specialized Legal Counsel', 'Policy Advisor'],
    pdfQuery: 'LLM Master of Laws curriculum SOLS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // Pharmacy & Health
  'B.Pharm': {
    eligibilityRuleId: 'bpharm',
    interestTags: {
      subjects: ['biology_health', 'physics_chemistry'],
      strengths: ['hands-on', 'analytical'],
      industries: ['healthcare_pharma'],
      aspirations: ['healthcare_specialist'],
      longTermGoals: ['industry_job', 'higher_studies', 'research_phd'],
      routes: ['4yr'],
    },
    careerDirections: ['Pharmacist / Clinical Drug Specialist', 'Pharma Quality & Regulatory Associate', 'Drug Research Trainee'],
    pdfQuery: 'B.Pharm Bachelor of Pharmacy curriculum pharmacology laboratories SMAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'D.Pharm': {
    eligibilityRuleId: 'dpharm',
    interestTags: {
      subjects: ['biology_health', 'physics_chemistry'],
      strengths: ['hands-on'],
      industries: ['healthcare_pharma'],
      aspirations: ['healthcare_specialist'],
      longTermGoals: ['industry_job'],
      routes: ['3yr'],
    },
    careerDirections: ['Dispensing Pharmacist', 'Hospital Pharmacy Technician', 'Medical Store / Healthcare Operations'],
    pdfQuery: 'D.Pharm Diploma in Pharmacy curriculum SMAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'M.Pharm': {
    eligibilityRuleId: 'mpharm',
    interestTags: {
      subjects: ['biology_health', 'physics_chemistry'],
      strengths: ['analytical', 'hands-on'],
      industries: ['healthcare_pharma', 'education_research'],
      aspirations: ['healthcare_specialist', 'educator_researcher'],
      longTermGoals: ['research_phd', 'industry_job'],
      routes: ['3yr'],
    },
    careerDirections: ['Pharmaceutical Formulation Scientist', 'Clinical Research Lead', 'Regulatory Affairs Specialist'],
    pdfQuery: 'M.Pharm curriculum SMAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BPT': {
    eligibilityRuleId: 'bpt',
    interestTags: {
      subjects: ['biology_health', 'physics_chemistry'],
      strengths: ['hands-on', 'communication'],
      industries: ['healthcare_pharma'],
      aspirations: ['healthcare_specialist'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['4yr'],
    },
    careerDirections: ['Clinical Physiotherapist', 'Sports & Rehab Therapist', 'Hospital Rehabilitation Specialist'],
    pdfQuery: 'BPT Bachelor of Physiotherapy Clinical Training Electrotherapy musculoskeletal SMAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // Science
  'B.Sc (Hons) Computer Science / Cyber Security / Data Science': {
    eligibilityRuleId: 'bsc-cs',
    interestTags: {
      subjects: ['cs_coding', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['tech_ai', 'analytics_consulting'],
      aspirations: ['software_ai_engineer', 'business_data_analyst'],
      longTermGoals: ['higher_studies', 'industry_job', 'research_phd'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Data Analyst', 'Software & Security Associate', 'Computing Researcher'],
    pdfQuery: 'B.Sc Hons Computer Science Cyber Security Data Science curriculum SBAS SOET',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Sc (Hons) Physics / Chemistry / Maths': {
    eligibilityRuleId: 'bsc-cs',
    interestTags: {
      subjects: ['physics_chemistry', 'maths_stats'],
      strengths: ['analytical', 'hands-on'],
      industries: ['education_research', 'analytics_consulting'],
      aspirations: ['educator_researcher', 'business_data_analyst'],
      longTermGoals: ['research_phd', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Scientific Researcher', 'Quantitative Analyst', 'Academic / Teaching Aspirant'],
    pdfQuery: 'B.Sc Hons Physics Chemistry Mathematics curriculum SBAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Sc (Hons) Forensic Science': {
    eligibilityRuleId: 'bsc-cs',
    interestTags: {
      subjects: ['biology_health', 'physics_chemistry'],
      strengths: ['analytical', 'hands-on'],
      industries: ['healthcare_pharma', 'law_policy', 'education_research'],
      aspirations: ['healthcare_specialist', 'educator_researcher'],
      longTermGoals: ['higher_studies', 'research_phd', 'public_legal_service'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Forensic Lab Analyst', 'Crime Scene & Toxicology Technician', 'Scientific Investigator'],
    pdfQuery: 'B.Sc Hons Forensic Science curriculum laboratories SBAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'Integrated B.Sc-M.Sc Forensic Science': {
    eligibilityRuleId: 'bsc-cs',
    interestTags: {
      subjects: ['biology_health', 'physics_chemistry'],
      strengths: ['analytical', 'hands-on'],
      industries: ['healthcare_pharma', 'law_policy', 'education_research'],
      aspirations: ['healthcare_specialist', 'educator_researcher'],
      longTermGoals: ['research_phd', 'higher_studies'],
      routes: ['4yr'],
    },
    careerDirections: ['Forensic Scientist', 'Forensic Toxicology Researcher', 'Lab Quality Specialist'],
    pdfQuery: 'Integrated B.Sc M.Sc Forensic Science curriculum SBAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Sc (Hons) Finance': {
    eligibilityRuleId: 'bsc-cs',
    interestTags: {
      subjects: ['economics_finance', 'maths_stats', 'accountancy_business'],
      strengths: ['analytical'],
      industries: ['finance_banking', 'analytics_consulting'],
      aspirations: ['finance_specialist', 'business_data_analyst'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Quantitative Finance Analyst', 'Investment & Risk Associate', 'Financial Planning Analyst'],
    pdfQuery: 'B.Sc Hons Finance curriculum quantitative economics SBAS SOMC',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Sc (Hons) Agriculture': {
    eligibilityRuleId: 'bsc-cs',
    interestTags: {
      subjects: ['biology_health', 'physics_chemistry'],
      strengths: ['hands-on', 'analytical'],
      industries: ['healthcare_pharma', 'education_research'],
      aspirations: ['healthcare_specialist', 'educator_researcher'],
      longTermGoals: ['industry_job', 'research_phd'],
      routes: ['4yr'],
    },
    careerDirections: ['Agronomy & Soil Specialist', 'Agri-Business Operations Trainee', 'Agricultural Research Associate'],
    pdfQuery: 'B.Sc Hons Agriculture curriculum agronomy SOAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Sc Clinical Psychology (Hons)': {
    eligibilityRuleId: 'bsc-cs',
    interestTags: {
      subjects: ['psychology', 'biology_health'],
      strengths: ['communication', 'analytical'],
      industries: ['healthcare_pharma', 'education_research'],
      aspirations: ['healthcare_specialist', 'educator_researcher'],
      longTermGoals: ['higher_studies', 'research_phd'],
      routes: ['4yr'],
    },
    careerDirections: ['Clinical Psychology Trainee', 'Counselling Support Specialist', 'Behavioural Health Researcher'],
    pdfQuery: 'B.Sc Clinical Psychology Hons curriculum SOHS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'M.Sc': {
    eligibilityRuleId: 'msc',
    interestTags: {
      subjects: ['physics_chemistry', 'maths_stats', 'biology_health'],
      strengths: ['analytical', 'hands-on'],
      industries: ['education_research', 'healthcare_pharma'],
      aspirations: ['educator_researcher', 'healthcare_specialist'],
      longTermGoals: ['research_phd', 'industry_job'],
      routes: ['3yr'],
    },
    careerDirections: ['Research Scientist', 'Lab Specialist', 'Academic Lecturer'],
    pdfQuery: 'M.Sc Master of Science curriculum SBAS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // Humanities, Media, Education
  'BA (Hons) English / Economics / Political Science': {
    eligibilityRuleId: 'ba-hons',
    interestTags: {
      subjects: ['media_writing', 'economics_finance', 'law_social'],
      strengths: ['communication', 'analytical', 'creative'],
      industries: ['education_research', 'law_policy', 'marketing_media'],
      aspirations: ['educator_researcher', 'legal_professional'],
      longTermGoals: ['higher_studies', 'public_legal_service', 'research_phd'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Policy & Economic Analyst', 'Content & Editorial Specialist', 'Public Affairs & Civil Services Aspirant'],
    pdfQuery: 'BA Hons English Economics Political Science curriculum SOHS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BA (Hons) Psychology': {
    eligibilityRuleId: 'ba-psych',
    interestTags: {
      subjects: ['psychology', 'media_writing'],
      strengths: ['communication', 'analytical'],
      industries: ['healthcare_pharma', 'education_research', 'marketing_media'],
      aspirations: ['healthcare_specialist', 'educator_researcher'],
      longTermGoals: ['higher_studies', 'research_phd'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Counselling Assistant', 'HR & Organisational Behaviour Associate', 'Psychology Researcher'],
    pdfQuery: 'BA Hons Psychology curriculum SOHS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BA Journalism & Mass Communication': {
    eligibilityRuleId: 'bajmc',
    interestTags: {
      subjects: ['media_writing', 'design_arts'],
      strengths: ['communication', 'creative', 'hands-on'],
      industries: ['marketing_media'],
      aspirations: ['designer_architect', 'management_leader'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['3yr', '4yr'],
    },
    careerDirections: ['Digital Journalist / Reporter', 'PR & Corporate Communications Executive', 'Content & Media Producer'],
    pdfQuery: 'BA Journalism and Mass Communication curriculum SJMC studios media',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Ed': {
    eligibilityRuleId: 'bed',
    interestTags: {
      subjects: ['psychology', 'media_writing'],
      strengths: ['communication', 'leadership'],
      industries: ['education_research'],
      aspirations: ['educator_researcher'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['3yr'],
    },
    careerDirections: ['School Educator / Teacher', 'Curriculum Designer', 'Academic Coordinator'],
    pdfQuery: 'B.Ed Bachelor of Education curriculum pedagogy SOED Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.El.Ed': {
    eligibilityRuleId: 'bed',
    interestTags: {
      subjects: ['psychology', 'media_writing'],
      strengths: ['communication', 'creative', 'leadership'],
      industries: ['education_research'],
      aspirations: ['educator_researcher'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['4yr'],
    },
    careerDirections: ['Elementary School Educator', 'Child Learning Specialist', 'Educational Content Creator'],
    pdfQuery: 'B.El.Ed Bachelor of Elementary Education curriculum SOED Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'MA': {
    eligibilityRuleId: 'ma',
    interestTags: {
      subjects: ['media_writing', 'law_social', 'psychology'],
      strengths: ['communication', 'analytical'],
      industries: ['education_research', 'law_policy'],
      aspirations: ['educator_researcher'],
      longTermGoals: ['research_phd', 'public_legal_service'],
      routes: ['3yr'],
    },
    careerDirections: ['Academic Researcher', 'Editorial & Policy Specialist', 'Higher Education Aspirant'],
    pdfQuery: 'MA Master of Arts curriculum SOHS',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // Architecture & Design
  'B.Des Fashion': {
    eligibilityRuleId: 'bdes',
    interestTags: {
      subjects: ['design_arts', 'media_writing'],
      strengths: ['creative', 'hands-on'],
      industries: ['design_ux', 'marketing_media', 'startups_entrepreneurship'],
      aspirations: ['designer_architect'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['4yr'],
    },
    careerDirections: ['Fashion Designer', 'Apparel Stylist & Merchandiser', 'Textile & Brand Creative'],
    pdfQuery: 'B.Des Fashion Design curriculum studio SOAD Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Des Interior': {
    eligibilityRuleId: 'bdes',
    interestTags: {
      subjects: ['design_arts', 'physics_chemistry'],
      strengths: ['creative', 'hands-on'],
      industries: ['design_ux'],
      aspirations: ['designer_architect'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['4yr'],
    },
    careerDirections: ['Interior & Spatial Designer', 'Exhibition Designer', 'Design Studio Associate'],
    pdfQuery: 'B.Des Interior Design curriculum studio SOAD Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Des Game Design & Animation': {
    eligibilityRuleId: 'bdes',
    interestTags: {
      subjects: ['design_arts', 'cs_coding'],
      strengths: ['creative', 'hands-on'],
      industries: ['design_ux', 'tech_ai', 'marketing_media'],
      aspirations: ['designer_architect', 'software_ai_engineer'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['4yr'],
    },
    careerDirections: ['Game Designer', '3D Animation & VFX Artist', 'Interactive Media Designer'],
    pdfQuery: 'B.Des Game Design and Animation curriculum studio SOAD Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Des UX/UI & Interaction': {
    eligibilityRuleId: 'bdes',
    interestTags: {
      subjects: ['design_arts', 'cs_coding', 'psychology'],
      strengths: ['creative', 'analytical', 'hands-on'],
      industries: ['design_ux', 'tech_ai'],
      aspirations: ['designer_architect'],
      longTermGoals: ['industry_job', 'entrepreneurship'],
      routes: ['4yr'],
    },
    careerDirections: ['UX/UI Designer', 'Product Experience Designer', 'Interaction Researcher'],
    pdfQuery: 'B.Des UX UI Interaction Design curriculum studio SOAD Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'BFA': {
    eligibilityRuleId: 'bfa',
    interestTags: {
      subjects: ['design_arts', 'media_writing'],
      strengths: ['creative', 'hands-on'],
      industries: ['design_ux', 'marketing_media'],
      aspirations: ['designer_architect'],
      longTermGoals: ['industry_job', 'higher_studies'],
      routes: ['4yr'],
    },
    careerDirections: ['Visual Artist', 'Illustrator & Art Director', 'Creative Studio Specialist'],
    pdfQuery: 'BFA Bachelor of Fine Arts curriculum studio SOAD',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
  'B.Arch': {
    eligibilityRuleId: 'barch',
    interestTags: {
      subjects: ['design_arts', 'physics_chemistry', 'maths_stats'],
      strengths: ['creative', 'analytical', 'hands-on'],
      industries: ['design_ux'],
      aspirations: ['designer_architect'],
      longTermGoals: ['industry_job', 'higher_studies', 'entrepreneurship'],
      routes: ['4yr'],
    },
    careerDirections: ['Architectural Designer', 'Urban & Sustainable Space Planner', 'Building Systems Associate'],
    pdfQuery: 'B.Arch Bachelor of Architecture curriculum studio design SOAD Handbook',
    officialPageUrl: 'https://krmangalam.edu.in',
  },

  // PhD
  'PhD': {
    eligibilityRuleId: 'phd',
    interestTags: {
      subjects: ['economics_finance', 'cs_coding', 'physics_chemistry', 'biology_health', 'law_social', 'psychology'],
      strengths: ['analytical', 'communication'],
      industries: ['education_research'],
      aspirations: ['educator_researcher'],
      longTermGoals: ['research_phd'],
      routes: ['4yr'],
    },
    careerDirections: ['University Faculty / Professor', 'Principal Researcher', 'Policy & R&D Specialist'],
    pdfQuery: 'PhD doctoral research methodology entrance test',
    officialPageUrl: 'https://krmangalam.edu.in',
  },
};
