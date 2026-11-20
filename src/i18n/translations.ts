import type { VoiceLang } from '../types/chat';

export interface TranslatedTopic {
  id: string;
  label: string;
  subtitle: string;
  question: string;
}

export interface UiCopy {
  brandTitle: string;
  tagline: string;
  online: string;
  newChat: string;
  downloadChat: string;
  darkMode: string;
  lightMode: string;
  moreOptions: string;
  openTopicsMenu: string;
  quickTopics: string;
  exploreProgrammes: string;
  exploreProgrammesSub: string;
  findMyProgramme: string;
  findMyProgrammeSub: string;
  campusAddress: string;
  admissionsHelpline: string;
  preferCall: string;
  callVoiceAssistant: string;
  welcomeMessage: string;
  welcomeChips: string[];
  topics: TranslatedTopic[];
  admissionTopics: TranslatedTopic[];
  newStudentTopics: TranslatedTopic[];
  moreTopicsLabel: string;
  journey: {
    admissionModeLabel: string;
    newStudentModeLabel: string;
    switchLabel: string;
    homeTitle: string;
    homeSubtitle: string;
    admissionCardTitle: string;
    admissionCardAudience: string;
    admissionCardBullets: string[];
    newStudentCardTitle: string;
    newStudentCardAudience: string;
    newStudentCardBullets: string[];
    homeInputPlaceholder: string;
    admissionInputPlaceholder: string;
    newStudentInputPlaceholder: string;
    admittedWelcomeMessage: string;
    admittedQuickChips: string[];
    switchToNewStudentSuggestion: string;
    switchToAdmissionSuggestion: string;
  };
  inputPlaceholder: string;
  listeningPlaceholder: string;
  emptyInputNotice: string;
  disclaimer: string;
  lastUpdatedNote: string;
  copy: string;
  copied: string;
  listen: string;
  stop: string;
  retry: string;
  showDetails: string;
  hideDetails: string;
  notAvailable: {
    heading: string;
    subtitle: string;
    askAdmissions: string;
    callHelpline: string;
    relatedTopics: string;
  };
  voiceStates: {
    listening: string;
    thinking: string;
    speaking: string;
    idle: string;
  };
  feeCard: {
    duration: string;
    feePerYear: string;
    approxTotal: string;
    note: string;
  };
  escalation: {
    title: string;
    subtitle: string;
    fullName: string;
    phone: string;
    emailOptional: string;
    programme: string;
    programmeArea: string;
    specialisationOptional: string;
    notSureGeneral: string;
    query: string;
    consent: string;
    submit: string;
    submitting: string;
    helplineLabel: string;
    successTitle: string;
    successSubtitle: string;
  };
  finder: {
    title: string;
    subtitle: string;
    stepOf: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    back: string;
    next: string;
    showMatches: string;
    matchesTitle: string;
    matchesSubtitle: string;
    eligibilityLabel: string;
    feeLabel: string;
    durationLabel: string;
    askMore: string;
    startOver: string;
    close: string;
  };
  explore: {
    title: string;
    subtitle: string;
    back: string;
    close: string;
    stepSchool: string;
    stepLevel: string;
    stepProgramme: string;
    stepSpecialisation: string;
    chooseSchool: string;
    chooseLevel: string;
    chooseProgramme: string;
    chooseSpecialisation: string;
    notOffered: string;
    durationLabel: string;
    eligibilityLabel: string;
    feeLabel: string;
    feeNote: string;
    askKavya: string;
    requestCallback: string;
    officialFeePage: string;
    programmeLabel: string;
    programmesPlural: string;
    specialisationLabel: string;
    specialisationsPlural: string;
  };
  voiceCall: {
    preferVoiceHeading: string;
    getACallHeading: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    consent: string;
    callMe: string;
    requesting: string;
    callOnItsWay: string;
    callOnItsWayDetail: string;
    requestAnother: string;
  };
  webCall: {
    talkToKavya: string;
    talkToKavyaBrowser: string;
    talkShort: string;
    connecting: string;
    listening: string;
    speaking: string;
    ended: string;
    endCall: string;
    callAgain: string;
    close: string;
    mute: string;
    unmute: string;
    headphoneTip: string;
    footerNote: string;
    errMicDenied: string;
    errAutoplayBlocked: string;
    errAtCapacity: string;
    errAlreadyActive: string;
    errSession: string;
    sessionCallsLastMinLabel: string;
  };
  platform: {
    skipToMain: string;
    languageToggleLabel: string;
    languageShortEn: string;
    languageShortHi: string;
    header: {
      platformTitle: string;
      hubTitleAttr: string;
      campusLocationShort: string;
      platformHub: string;
      studentLogin: string;
      studentPrefix: string;
      signIn: string;
      signInWithGoogle: string;
      staffDashboard: string;
      openStaffDashboard: string;
      demoScript: string;
      deleteMyData: string;
      privacyAndDelete: string;
      signOut: string;
      roleLabel: string;
    };
    hub: {
      heroBadge: string;
      previewBadge: string;
      title: string;
      subtitle: string;
      publicSubtitle: string;
      signedInAs: string;
      roleSyncActive: string;
      guestHint: string;
      modulesAriaLabel: string;
      modules: {
        helpdesk: {
          name: string;
          badge: string;
          description: string;
          footer: string;
        };
        assessment: {
          name: string;
          badge: string;
          description: string;
          footer: string;
        };
        student_dashboard: {
          name: string;
          badge: string;
          description: string;
          footerDefault: string;
          footerOpenPrefix: string;
        };
        campus_community: {
          name: string;
          badge: string;
          description: string;
          footerDefault: string;
          footerVerifiedPrefix: string;
          footerVerifiedSuffix: string;
        };
      };
    };
    footer: {
      aboutRoadmap: string;
      privacy: string;
      terms: string;
      communityGuidelines: string;
      helplineLabel: string;
      github: string;
      replayTour: string;
      staffDashboard: string;
      demoScript: string;
      draftNotice: string;
    };
    tour: {
      dialogLabel: string;
      stepOfPrefix: string;
      stepOfMiddle: string;
      skip: string;
      back: string;
      next: string;
      finish: string;
      overviewPublicDescription: string;
      steps: Array<{
        moduleKey: 'overview' | 'helpdesk' | 'assessment' | 'student_dashboard' | 'campus_community';
        tag: string;
        title: string;
        description: string;
      }>;
    };
    trust: {
      modalTitle: string;
      draftBadge: string;
      subtitle: string;
      closeLabel: string;
      draftBanner: string;
      tabs: {
        about: string;
        privacy: string;
        terms: string;
        community_guidelines: string;
      };
      communityGuidelinesTitle: string;
      communityGuidelinesSubtitle: string;
      communityGuidelinesFooterNote: string;
    };
    ageConsent: {
      signupTitle: string;
      assessmentTitle: string;
      versionPrefix: string;
      draftSuffix: string;
      closeLabel: string;
      step1Label: string;
      age18Label: string;
      age18SignupDesc: string;
      age18AssessmentDesc: string;
      ageUnder18Label: string;
      ageUnder18SignupDesc: string;
      ageUnder18AssessmentDesc: string;
      under18BlockedTitle: string;
      under18BlockedBodyPrefix: string;
      useHelpdeskWithoutSaving: string;
      whatHappensTitle: string;
      signupDetail: string;
      assessmentDetail: string;
      readPrivacy: string;
      readTerms: string;
      consentPrefix: string;
      consentDocName: string;
      consentForSignup: string;
      consentForAssessment: string;
      consentMiddle: string;
      consentSuffix: string;
      cancel: string;
      agreeSignup: string;
      agreeAssessment: string;
    };
    demoBanner: {
      title: string;
    };
    assessment: {
      backToHub: string;
      betaBadge: string;
      disclaimer: string;
      title: string;
      partsPrefix: string;
      partsList: string;
      restart: string;
      pauseAndSave: string;
      startHeadline: string;
      under18ProtectionNotice: string;
      consentStorageLabel: string;
      consentShareLabel: string;
    };
    studentDashboard: {
      backToHub: string;
      verifiedPrefix: string;
      demoSessionPrefix: string;
      exitDemoMode: string;
      switchStudent: string;
      studentLogin: string;
      portalTitle: string;
      portalDemoBannerDetail: string;
      officialSystemsLabel: string;
      realSystemsNote: string;
      openErp: string;
      openLms: string;
      tabs: {
        profile: string;
        attendance: string;
        timetable: string;
        courses: string;
        results: string;
        fees: string;
        notices: string;
        services: string;
        kavya: string;
      };
    };
    campusCommunity: {
      backToHub: string;
      hubShort: string;
      pilotBadge: string;
      rulesSummary: string;
      title: string;
      lockedSubtitle: string;
      safetyRulesHeading: string;
      safetyRules: [string, string, string];
      privacyDefaultHeading: string;
      privacyDefaultRules: [string, string, string];
      verifyCta: string;
      joinHeading: string;
      guidelinesHeading: string;
      guidelinesMeta: string;
      privacyDefaultBanner: string;
      confirm18Plus: string;
      confirmGuidelines: string;
      acceptAndEnter: string;
      creatingProfile: string;
      demoContentLabel: string;
      demoContentDesc: string;
      refresh: string;
      tabs: {
        feed: string;
        people: string;
        groups: string;
        notifications: string;
        profile: string;
        moderation: string;
      };
      backToHubMenu: string;
      safetyAndBlocking: string;
      followersLabel: string;
      markAllRead: string;
      loadMore: string;
      noNotificationsYet: string;
      createTestNotification: string;
    };
  };
}

export const UI_TRANSLATIONS: Record<VoiceLang, UiCopy> = {
  'en-IN': {
    brandTitle: 'KRMU Helpdesk',
    tagline: 'AI Admissions & Student Onboarding Assistant',
    online: 'Online',
    newChat: 'New chat',
    downloadChat: 'Download chat',
    darkMode: 'Dark mode',
    lightMode: 'Light mode',
    moreOptions: 'More options',
    openTopicsMenu: 'Open topics menu',
    quickTopics: 'Quick Topics',
    exploreProgrammes: 'Explore programmes',
    exploreProgrammesSub: 'Browse by school, degree & fees',
    findMyProgramme: 'Find my programme',
    findMyProgrammeSub: 'AI Course & Career Matchmaker',
    campusAddress: 'K.R. Mangalam University, Sohna Road, Gurugram, Haryana',
    admissionsHelpline: 'Admissions Helpline',
    preferCall: 'Prefer speaking on a call?',
    callVoiceAssistant: 'Call our voice assistant',
    welcomeMessage:
      'Namaste! 😊 I am **Kavya**, the virtual helpdesk assistant for **K.R. Mangalam University (KRMU)**, Sohna Road, Gurugram.\n\nI can help you with admissions, courses, fees, eligibility, scholarships, hostel facilities, and campus life. Choose a topic below or ask me anything!',
    welcomeChips: [
      'Admission Counsellor',
      'Smart Eligibility Checker',
      'Admission process',
      'B.Tech fees',
      'Scholarships',
      'Talk to a human',
    ],
    topics: [
      {
        id: 'admissions',
        label: 'Admissions',
        subtitle: 'Steps & application guide',
        question: 'What is the admission process at KRMU?',
      },
      {
        id: 'courses',
        label: 'Courses',
        subtitle: 'Schools & programmes',
        question: 'What undergraduate and postgraduate courses does KRMU offer?',
      },
      {
        id: 'fees',
        label: 'Fees',
        subtitle: 'Tuition & fee policy',
        question: 'What is the fee structure for popular programmes at KRMU?',
      },
      {
        id: 'eligibility',
        label: 'Eligibility',
        subtitle: 'Academic requirements',
        question: 'What are the eligibility criteria for admission?',
      },
      {
        id: 'scholarships',
        label: 'Scholarships',
        subtitle: 'Merit & financial aid',
        question: 'What scholarships are available at KRMU?',
      },
      {
        id: 'hostel',
        label: 'Hostel',
        subtitle: 'Rooms, dining & safety',
        question: 'Tell me about hostel facilities and campus accommodation.',
      },
      {
        id: 'placements',
        label: 'Placements',
        subtitle: 'Career development',
        question: 'How does KRMU support student placements and internships?',
      },
      {
        id: 'contact',
        label: 'Contact',
        subtitle: 'Location & helpline',
        question: 'What is the campus address and admissions helpline for KRMU?',
      },
    ],
    admissionTopics: [
      {
        id: 'find-programme',
        label: 'Find my programme',
        subtitle: 'Course & career matchmaker',
        question: 'What undergraduate and postgraduate courses does KRMU offer?',
      },
      {
        id: 'eligibility-checker',
        label: 'Eligibility checker',
        subtitle: 'Advisory criteria check',
        question: 'What are the eligibility criteria for admission at KRMU?',
      },
      {
        id: 'admission-process',
        label: 'Admission process',
        subtitle: 'Steps to apply',
        question: 'What is the admission process at KRMU?',
      },
      {
        id: 'documents',
        label: 'Documents',
        subtitle: 'Required paperwork',
        question: 'What documents are required for admission at KRMU?',
      },
      {
        id: 'fees-scholarships',
        label: 'Fees and scholarships',
        subtitle: 'Tuition & merit waivers',
        question: 'What are the programme fees and scholarships available at KRMU?',
      },
      {
        id: 'confused-admission',
        label: "I'm confused about my admission",
        subtitle: 'Guidance to get started',
        question: 'I am confused about my admission process and choosing courses at KRMU. What are the steps?',
      },
    ],
    newStudentTopics: [
      {
        id: 'onboarding-checklist',
        label: 'Onboarding checklist',
        subtitle: 'Post-admission steps',
        question: 'What is the onboarding and Aarambh orientation checklist for newly admitted students at KRMU?',
      },
      {
        id: 'university-systems',
        label: 'University systems setup',
        subtitle: 'Portal & ERP access',
        question: 'How do students log in to the KRMU student portal or ERP and set up university systems?',
      },
      {
        id: 'academic-life',
        label: 'Academic life explained',
        subtitle: 'Attendance, exams & mentors',
        question: 'How do academics, continuous evaluation, mentoring, and minimum attendance work at KRMU?',
      },
      {
        id: 'first-day',
        label: 'First day at KRMU',
        subtitle: 'Aarambh & orientation',
        question: 'What happens during the Aarambh freshmen orientation and first day at KRMU?',
      },
      {
        id: 'campus-guide',
        label: 'Campus guide',
        subtitle: 'Hostel, library & buses',
        question: 'Tell me about KRMU campus facilities, library, hostel, sports, and transport.',
      },
      {
        id: 'terminology-translator',
        label: 'Terminology translator',
        subtitle: 'Credits, evaluation & terms',
        question: 'Explain credits, evaluation, attendance, mentoring, and student portal at KRMU.',
      },
    ],
    moreTopicsLabel: 'More',
    journey: {
      admissionModeLabel: 'Admission Mode',
      newStudentModeLabel: 'New Student Mode',
      switchLabel: 'Switch',
      homeTitle: 'KAVYA, Your KRMU AI Admissions and Onboarding Assistant',
      homeSubtitle:
        "Let's make your KRMU journey easier. Whether you're exploring admission or preparing for your first day, I'm here to guide you.",
      admissionCardTitle: "I'm exploring admission",
      admissionCardAudience: 'For prospective students and parents',
      admissionCardBullets: [
        'Find the right programme',
        'Check eligibility',
        'Understand admission requirements',
        'Admission checklist',
      ],
      newStudentCardTitle: "I've been admitted to KRMU",
      newStudentCardAudience: 'For newly admitted students',
      newStudentCardBullets: [
        'Complete onboarding',
        'Understand university systems',
        'Prepare for the first day',
        'Explore the campus',
      ],
      homeInputPlaceholder: 'Or simply ask Kavya anything...',
      admissionInputPlaceholder: 'Ask about programmes, fees, eligibility...',
      newStudentInputPlaceholder: 'Ask about onboarding, ERP, timetable, campus...',
      admittedWelcomeMessage:
        "Congratulations! I can't verify admission status, so I'll trust what you tell me. Official confirmation always comes from the university.\n\nChoose an onboarding topic below or ask me about university systems, Aarambh orientation, campus facilities, or preparing for your first day!",
      admittedQuickChips: [
        'Onboarding checklist',
        'University systems setup',
        'First day at KRMU',
        'Campus guide',
      ],
      switchToNewStudentSuggestion: 'This looks like a new student question. Switch mode?',
      switchToAdmissionSuggestion: 'This looks like an admission question. Switch mode?',
    },
    inputPlaceholder: 'Ask about admissions, onboarding, courses, fees, hostel...',
    listeningPlaceholder: 'Listening (English)...',
    emptyInputNotice: 'Please type a question before sending.',
    disclaimer: 'AI assistant. Please confirm fees and dates with the admissions office.',
    lastUpdatedNote: 'Last updated: November 2026. Source: official KRMU website.',
    copy: 'Copy',
    copied: 'Copied',
    listen: 'Listen',
    stop: 'Stop',
    retry: 'Retry',
    showDetails: 'Show details',
    hideDetails: 'Hide details',
    notAvailable: {
      heading: "I don't have confirmed information on this yet",
      subtitle: 'Our admissions counsellors can check the latest details and help you directly.',
      askAdmissions: 'Ask the admissions team',
      callHelpline: 'Call the helpline',
      relatedTopics: 'You can also ask about:',
    },
    voiceStates: {
      listening: 'Listening',
      thinking: 'Thinking',
      speaking: 'Speaking',
      idle: 'Idle',
    },
    feeCard: {
      duration: 'Duration',
      feePerYear: 'Fee per year',
      approxTotal: 'Approximate total',
      note: 'Fees are subject to revision. Confirm with admissions.',
    },
    escalation: {
      title: 'Let me connect you with our admissions team',
      subtitle: 'Share your contact details for a callback, or call',
      fullName: 'Full Name',
      phone: 'Phone Number',
      emailOptional: 'Email (optional)',
      programme: 'Programme of Interest',
      programmeArea: 'Programme area',
      specialisationOptional: 'Specialisation (optional)',
      notSureGeneral: 'Not sure yet / General',
      query: 'Query',
      consent: 'I agree to be contacted by KRMU admissions about my query',
      submit: 'Submit',
      submitting: 'Submitting...',
      helplineLabel: 'Helpline:',
      successTitle: 'Thank you! A representative will contact you soon.',
      successSubtitle: 'Need immediate assistance? Call our admissions helpline at',
    },
    finder: {
      title: 'Find my programme — Course & Career Matchmaker',
      subtitle: 'Answer 3 quick steps with chips for personalised KRMU programme suggestions',
      stepOf: 'Step',
      step1Title: 'What is your Class 12 stream or current qualification?',
      step2Title: 'Which area of study interests you most?',
      step3Title: 'What is your preferred annual tuition budget?',
      back: 'Back',
      next: 'Next',
      showMatches: 'Show top 3 matches',
      matchesTitle: 'Top 3 KRMU Programme Matches',
      matchesSubtitle: 'Transparently scored from your answers, eligibility, and official KRMU sources:',
      eligibilityLabel: 'Eligibility',
      feeLabel: 'Fee / year',
      durationLabel: 'Duration',
      askMore: 'Ask Kavya',
      startOver: 'Start over',
      close: 'Close',
    },
    explore: {
      title: 'Explore programmes',
      subtitle: 'Browse KRMU courses by School, degree level, and specialisation',
      back: 'Back',
      close: 'Close',
      stepSchool: 'School',
      stepLevel: 'Degree level',
      stepProgramme: 'Programme',
      stepSpecialisation: 'Specialisation',
      chooseSchool: 'Select a School',
      chooseLevel: 'Select Degree level',
      chooseProgramme: 'Select a Programme',
      chooseSpecialisation: 'Select a Specialisation',
      notOffered: 'Not listed',
      durationLabel: 'Duration',
      eligibilityLabel: 'Eligibility',
      feeLabel: 'Fee per year (2026-27)',
      feeNote: 'Fees are subject to revision. Confirm with admissions.',
      askKavya: 'Ask Kavya about this',
      requestCallback: 'Request a callback',
      officialFeePage: 'Official fee page',
      programmeLabel: 'programme',
      programmesPlural: 'programmes',
      specialisationLabel: 'specialisation',
      specialisationsPlural: 'specialisations',
    },
    voiceCall: {
      preferVoiceHeading: 'Prefer voice?',
      getACallHeading: 'Get a call from Kavya',
      title: 'Prefer a call? Kavya will call you',
      subtitle: 'Get an instant AI voice callback from KRMU helpdesk.',
      nameLabel: 'Your Name',
      namePlaceholder: 'e.g. Aarav Sharma',
      phoneLabel: 'Mobile Number',
      phonePlaceholder: '10-digit Indian mobile',
      consent: "I agree to receive a call from KRMU's AI assistant",
      callMe: 'Call me',
      requesting: 'Requesting...',
      callOnItsWay: 'Call on its way. Please keep your phone nearby.',
      callOnItsWayDetail: 'Calling',
      requestAnother: 'Request another call',
    },
    webCall: {
      talkToKavya: 'Talk to Kavya',
      talkToKavyaBrowser: 'Talk to Kavya (in browser)',
      talkShort: 'Talk',
      connecting: 'Connecting',
      listening: 'Listening',
      speaking: 'Speaking',
      ended: 'Ended',
      endCall: 'End call',
      callAgain: 'Talk again',
      close: 'Close',
      mute: 'Mute',
      unmute: 'Unmute',
      headphoneTip: 'Use headphones for the best sound',
      footerNote: 'AI voice assistant. Please confirm fees and dates with the admissions office.',
      errMicDenied:
        'Microphone access was denied. Please allow microphone permission in your browser and try again.',
      errAutoplayBlocked: 'Please tap the button again',
      errAtCapacity: 'Kavya is busy right now, please try again',
      errAlreadyActive: 'A voice call with Kavya is already in progress.',
      errSession: 'Unable to start the voice call right now. Please try again.',
      sessionCallsLastMinLabel: '/api/bolna-session calls (last 1 min):',
    },
    platform: {
      skipToMain: 'Skip to main content',
      languageToggleLabel: 'Switch display language between English and Hindi',
      languageShortEn: 'EN',
      languageShortHi: 'हिं',
      header: {
        platformTitle: 'KRMU Campus Platform',
        hubTitleAttr: 'Go to KRMU Campus Platform Hub',
        campusLocationShort: 'K.R. Mangalam University · Sohna Road, Gurugram',
        platformHub: 'Platform Hub',
        studentLogin: 'Roll or Admission Number',
        studentPrefix: 'Unlocked',
        signIn: 'Sign in with Google',
        signInWithGoogle: 'Sign in with Google',
        staffDashboard: 'Staff Dashboard',
        openStaffDashboard: 'Open Staff Dashboard',
        demoScript: 'Demo script',
        deleteMyData: 'Delete my data',
        privacyAndDelete: 'Privacy & Delete my data',
        signOut: 'Sign out',
        roleLabel: 'Role',
      },
      hub: {
        heroBadge: 'K.R. Mangalam University · Gurugram',
        previewBadge: 'Google Sign-In Only',
        title: 'KRMU Campus Platform',
        subtitle:
          'Admission Helpdesk, Career-Fit Assessment, Student Dashboard, and Campus Community for verified admitted students and staff.',
        publicSubtitle:
          'Admission Helpdesk (Kavya) and Career-Fit Assessment are open to prospective students, parents, and newly admitted students.',
        signedInAs: 'Signed in as',
        roleSyncActive: 'Google account active',
        guestHint: 'Sign in with Google to save checklists, assessment progress, or verify a roll or admission number.',
        modulesAriaLabel: 'Campus platform modules',
        modules: {
          helpdesk: {
            name: 'Admission Helpdesk',
            badge: 'Always Open',
            description:
              'Chat with Kavya in English, Hindi, or Hinglish, select your KRMU course, and complete the demo fee step (₹0 real charge) to receive your roll or admission number via Gmail.',
            footer: 'Always open · Course selection & demo fee inside',
          },
          assessment: {
            name: 'Career-Fit Assessment',
            badge: 'Always Open',
            description:
              'Choose Quick Assessment (~5 min, indicative top-3 results) or Detailed Assessment (~20–25 min, full 2–3 page report & charts) to discover matching KRMU degree programmes.',
            footer: 'Quick (~5 min) & Detailed (~20–25 min) · Guidance only',
          },
          student_dashboard: {
            name: 'Student Dashboard',
            badge: 'Verified Admitted Students',
            description:
              'View & manage your course, attendance, timetable, fees & student services.',
            footerDefault: 'Open Student Dashboard',
            footerOpenPrefix: 'Unlocked for',
          },
          campus_community: {
            name: 'Campus Community',
            badge: 'Verified Admitted Students',
            description:
              'Verified 18+ peer space for groups, topics, teammate discovery, and achievements.',
            footerDefault: 'Open Campus Community',
            footerVerifiedPrefix: 'Unlocked',
            footerVerifiedSuffix: 'Community active',
          },
        },
      },
      footer: {
        aboutRoadmap: 'About and Roadmap',
        privacy: 'Privacy',
        terms: 'Terms',
        communityGuidelines: 'Community guidelines',
        helplineLabel: 'Helpline',
        github: 'GitHub',
        replayTour: 'Replay tour',
        staffDashboard: 'Staff Dashboard',
        demoScript: 'Demo script',
        draftNotice: 'Draft, to be reviewed by the university',
      },
      tour: {
        dialogLabel: 'KRMU Campus Platform guided tour',
        stepOfPrefix: 'Step',
        stepOfMiddle: 'of',
        skip: 'Skip',
        back: 'Back',
        next: 'Next',
        finish: 'Finish tour',
        overviewPublicDescription:
          'Explore Kavya, K.R. Mangalam University’s AI Admission & Onboarding Helpdesk, and the Career-Fit Assessment. Switch language (EN / हिं) or theme anytime from the top bar, and review About, Privacy, and Terms in the footer.',
        steps: [
          {
            moduleKey: 'overview',
            tag: 'Welcome',
            title: 'Welcome to KRMU Campus Platform',
            description:
              'Explore four focused university modules built around Kavya, K.R. Mangalam University’s AI assistant. Switch language (EN / हिं) or theme anytime from the top bar, and review Privacy, Terms, and Guidelines in the footer.',
          },
          {
            moduleKey: 'helpdesk',
            tag: 'Module 1 · Live',
            title: 'Admission Helpdesk with Kavya',
            description:
              'Get grounded answers from official KRMU handbooks and fees in English, Hindi, or Hinglish—plus Eligibility Checker, Programme Matchmaker, AI Document Check, New Student Onboarding, Campus Guide, Voice Calls, and Counsellor Escalations.',
          },
          {
            moduleKey: 'assessment',
            tag: 'Module 2 · Beta',
            title: 'Career-Fit Assessment',
            description:
              'Choose between Quick (~5 min, 15 questions, indicative fit levels with seamless upgrade) and Detailed (~20–25 min, 51 questions, full report & charts). Protected by consent and guidance-only disclaimers.',
          },
          {
            moduleKey: 'student_dashboard',
            tag: 'Module 3 · Demo',
            title: 'Student Dashboard (Demo)',
            description:
              'Preview the post-admission student experience with demo roll numbers (DEMO-001 to DEMO-003) and on-screen OTP: attendance tracking, timetables, courses, results, fee receipts, service tickets, and embedded Kavya support.',
          },
          {
            moduleKey: 'campus_community',
            tag: 'Module 4 · Pilot, invite-only',
            title: 'Campus Community',
            description:
              'An 18+ verified peer space with strict safety-by-default rules: text and HTTPS links only, no DMs, profile sections private by default, faculty-verified achievements, and Report, Block & Mute controls on every post.',
          },
        ],
      },
      trust: {
        modalTitle: 'Platform Information, Privacy & Terms',
        draftBadge: 'Draft, to be reviewed by the university',
        subtitle: 'Plain-language disclosure for KRMU Campus Platform prototype',
        closeLabel: 'Close modal',
        draftBanner:
          'Draft, to be reviewed by the university. This document describes the prototype implementation honestly and is pending formal legal/administrative review by K.R. Mangalam University.',
        tabs: {
          about: 'About & Roadmap',
          privacy: 'Privacy Notice',
          terms: 'Terms',
          community_guidelines: 'Community guidelines',
        },
        communityGuidelinesTitle: 'KRMU Campus Community Guidelines (Pilot Draft)',
        communityGuidelinesSubtitle:
          'Applies to all 18+ verified students, seniors, faculty, and clubs participating in the Campus Community pilot.',
        communityGuidelinesFooterNote:
          'Safety-by-default: text and safe HTTPS links only, no direct messages, no image uploads, and "Only me" default profile visibility.',
      },
      ageConsent: {
        signupTitle: 'Age Confirmation & Account Consent',
        assessmentTitle: 'Age Check & Career-Fit Assessment Consent',
        versionPrefix: 'Consent version',
        draftSuffix: 'Draft, to be reviewed by the university',
        closeLabel: 'Close modal',
        step1Label: 'Step 1 · Confirm your age group',
        age18Label: 'I am 18 or older',
        age18SignupDesc:
          'Eligible to sign in with Google and save profile, trackers, and assessment results.',
        age18AssessmentDesc:
          'Eligible to take the Career-Fit Assessment and save results if signed in.',
        ageUnder18Label: 'I am under 18 and a parent or guardian is with me',
        ageUnder18SignupDesc:
          'Account sign-up is restricted for users under 18 in this prototype.',
        ageUnder18AssessmentDesc:
          'Can explore the Career-Fit Assessment in this browser session without creating an account.',
        under18BlockedTitle:
          'Accounts cannot be created for users under 18 in this prototype',
        under18BlockedBodyPrefix:
          'To protect student privacy, please use the Admission Helpdesk without creating an account or saving personal data to the cloud. A parent or guardian can speak directly with our admissions helpline on',
        useHelpdeskWithoutSaving: 'Use Admission Helpdesk without saving data',
        whatHappensTitle: 'What happens when you continue',
        signupDetail:
          'Signing in with Google creates an applicant account record and lets you sync your saved academic profile, admission checklist, onboarding checklist, and assessments. You can delete all saved records at any time using "Delete my data".',
        assessmentDetail:
          'Your assessment answers match you with KRMU programme areas using rules from our verified programme directory. Results are only saved to the cloud if you are 18+ and signed in.',
        readPrivacy: 'Read Privacy Notice',
        readTerms: 'Read Terms',
        consentPrefix: 'I confirm my age selection above and agree to the',
        consentDocName: 'KRMU Campus Platform Privacy Notice & Terms (Draft)',
        consentForSignup: 'account creation and synced personal trackers',
        consentForAssessment: 'running the Beta Career-Fit Assessment',
        consentMiddle: 'for',
        consentSuffix: 'My consent timestamp and version will be recorded:',
        cancel: 'Cancel',
        agreeSignup: 'Agree & Continue to Google Sign-In',
        agreeAssessment: 'Agree & Start Assessment',
      },
      demoBanner: {
        title: 'DEMO DATA. Not real student information.',
      },
      assessment: {
        backToHub: 'Back to Platform Hub',
        betaBadge: 'Beta Module',
        disclaimer: 'Guidance tool, not a clinical or official test.',
        title: 'Career-Fit Assessment',
        partsPrefix: 'Formats:',
        partsList: 'Quick (~5 min · Indicative) or Detailed (~20–25 min · Full Report)',
        restart: 'Restart',
        pauseAndSave: 'Pause & save',
        startHeadline: 'Explore which KRMU programmes fit your strengths and goals',
        under18ProtectionNotice:
          'Under-18 privacy protection: your results will stay in this browser session only and will not be saved to a cloud account.',
        consentStorageLabel:
          'Consent for storing results *: I agree to process my responses for Career-Fit programme matching.',
        consentShareLabel:
          'Optional parent / guardian share link: Allow generating a revocable, read-only share summary when completed.',
      },
      studentDashboard: {
        backToHub: 'Back to Platform Hub',
        verifiedPrefix: 'Verified:',
        demoSessionPrefix: 'Demo Session:',
        exitDemoMode: 'Exit Demo Mode',
        switchStudent: 'Switch Student',
        studentLogin: 'Student Login',
        portalTitle: 'Student Dashboard (Demo Mode)',
        portalDemoBannerDetail:
          'Sign in via Student Login (Demo Mode) to view sample attendance, timetable, courses, results, fees & services.',
        officialSystemsLabel: 'Official KRMU Systems:',
        realSystemsNote:
          'This portal is a demonstration preview. For official attendance, fee payments, and grades, always use KRMU ERP and LMS.',
        openErp: 'Open ERP',
        openLms: 'Open LMS',
        tabs: {
          profile: 'Profile',
          attendance: 'Attendance',
          timetable: 'Timetable',
          courses: 'Courses',
          results: 'Results & Exams',
          fees: 'Fees',
          notices: 'Notices & Events',
          services: 'Services',
          kavya: 'Kavya (New Student)',
        },
      },
      campusCommunity: {
        backToHub: 'Back to Platform Hub',
        hubShort: 'Hub',
        pilotBadge: 'Pilot, invite-only',
        rulesSummary: '18+ verified students · Text & links only · No DMs · No relationship status',
        title: 'Campus Community',
        lockedSubtitle:
          'Available exclusively to verified students (signed in with Google and linked to a verified roll or admission number).',
        safetyRulesHeading: 'Pilot Safety Rules',
        safetyRules: [
          '18+ verified students only',
          'Text and safe HTTPS links only (no image or file uploads)',
          'No direct messages or relationship status fields',
        ],
        privacyDefaultHeading: 'Privacy by Default',
        privacyDefaultRules: [
          'Contact details hidden by default',
          'Every profile section defaults to "Only me"',
          'Report, Block, and Mute on every post, comment & profile',
        ],
        verifyCta: 'Verify Roll or Admission Number & Sign In with Google',
        joinHeading: 'Join Campus Community (18+ & Guidelines)',
        guidelinesHeading: 'KRMU Campus Community Guidelines (Pilot Draft)',
        guidelinesMeta: '18+ Only · Text & Links',
        privacyDefaultBanner:
          'Privacy default: Your contact details are hidden by default, and every profile section starts set to Only me (most private).',
        confirm18Plus: 'I confirm that I am 18 years of age or older.',
        confirmGuidelines:
          'I agree to follow the KRMU Campus Community Guidelines (respect, no harassment/hate/bullying/explicit content/spam/private info sharing, text & links only) and understand the consequences of violations.',
        acceptAndEnter: 'Accept & Enter Community',
        creatingProfile: 'Creating profile...',
        demoContentLabel: 'Demo content.',
        demoContentDesc: 'Sample posts are marked Demo until real students join.',
        refresh: 'Refresh',
        tabs: {
          feed: 'Feed',
          people: 'People and Clubs',
          groups: 'Groups',
          notifications: 'Notifications',
          profile: 'My Profile & Privacy',
          moderation: 'Moderation',
        },
        backToHubMenu: 'Back to Hub',
        safetyAndBlocking: 'Safety and blocking',
        followersLabel: 'followers',
        markAllRead: 'Mark all as read',
        loadMore: 'Load more',
        noNotificationsYet:
          'No notifications yet. Likes, replies, follows, group invites, and faculty verifications appear here.',
        createTestNotification: 'Create test notification',
      },
    },
  },
  'hi-IN': {
    brandTitle: 'KRMU हेल्पडेस्क',
    tagline: 'AI प्रवेश और छात्र ऑनबोर्डिंग सहायक',
    online: 'ऑनलाइन',
    newChat: 'नया चैट',
    downloadChat: 'चैट डाउनलोड',
    darkMode: 'डार्क मोड',
    lightMode: 'लाइट मोड',
    moreOptions: 'अन्य विकल्प',
    openTopicsMenu: 'विषय मेनू खोलें',
    quickTopics: 'त्वरित विषय',
    exploreProgrammes: 'कोर्स एक्सप्लोर करें',
    exploreProgrammesSub: 'स्कूल, डिग्री स्तर और फीस देखें',
    findMyProgramme: 'मेरा कोर्स खोजें',
    findMyProgrammeSub: 'AI कोर्स और करियर मैचमेकर',
    campusAddress: 'के.आर. मंगलम विश्वविद्यालय, सोहना रोड, गुरुग्राम, हरियाणा',
    admissionsHelpline: 'प्रवेश हेल्पलाइन',
    preferCall: 'फ़ोन पर बात करना चाहते हैं?',
    callVoiceAssistant: 'वॉयस असिस्टेंट को कॉल करें',
    welcomeMessage:
      'नमस्ते! 😊 मैं **काव्या** हूँ, **के.आर. मंगलम विश्वविद्यालय (KRMU)**, सोहना रोड, गुरुग्राम की वर्चुअल हेल्पडेस्क सहायक।\n\nमैं आपको प्रवेश प्रक्रिया, कोर्स, फीस, पात्रता, छात्रवृत्ति, हॉस्टल सुविधाओं और कैंपस जीवन से जुड़ी जानकारी दे सकती हूँ। नीचे कोई विषय चुनें या अपना प्रश्न पूछें!',
    welcomeChips: [
      'Admission Counsellor',
      'Smart Eligibility Checker',
      'प्रवेश प्रक्रिया क्या है?',
      'B.Tech की फीस कितनी है?',
      'छात्रवृत्ति विकल्प',
      'काउंसलर से बात करें',
    ],
    topics: [
      {
        id: 'admissions',
        label: 'प्रवेश (Admissions)',
        subtitle: 'आवेदन चरण और गाइड',
        question: 'KRMU में प्रवेश प्रक्रिया क्या है?',
      },
      {
        id: 'courses',
        label: 'कोर्स (Courses)',
        subtitle: 'स्कूल और कार्यक्रम',
        question: 'KRMU में कौन-कौन से स्नातक और स्नातकोत्तर कोर्स उपलब्ध हैं?',
      },
      {
        id: 'fees',
        label: 'फीस (Fees)',
        subtitle: 'ट्यूशन और शुल्क नीति',
        question: 'KRMU के प्रमुख कोर्सों की फीस कितनी है?',
      },
      {
        id: 'eligibility',
        label: 'पात्रता (Eligibility)',
        subtitle: 'शैक्षणिक आवश्यकताएं',
        question: 'प्रवेश के लिए पात्रता मानदंड क्या हैं?',
      },
      {
        id: 'scholarships',
        label: 'छात्रवृत्ति (Scholarships)',
        subtitle: 'मेरिट और वित्तीय सहायता',
        question: 'KRMU में कौन-कौन सी छात्रवृत्तियाँ उपलब्ध हैं?',
      },
      {
        id: 'hostel',
        label: 'हॉस्टल (Hostel)',
        subtitle: 'कमरे, भोजन और सुरक्षा',
        question: 'हॉस्टल सुविधाओं और फीस के बारे में बताएं।',
      },
      {
        id: 'placements',
        label: 'प्लेसमेंट (Placements)',
        subtitle: 'करियर और इंटर्नशिप',
        question: 'KRMU में प्लेसमेंट और इंटर्नशिप सहायता कैसी है?',
      },
      {
        id: 'contact',
        label: 'संपर्क (Contact)',
        subtitle: 'पता और हेल्पलाइन',
        question: 'KRMU कैंपस का पता और प्रवेश हेल्पलाइन नंबर क्या है?',
      },
    ],
    admissionTopics: [
      {
        id: 'find-programme',
        label: 'मेरा कोर्स खोजें',
        subtitle: 'कोर्स और करियर मैचमेकर',
        question: 'What undergraduate and postgraduate courses does KRMU offer?',
      },
      {
        id: 'eligibility-checker',
        label: 'पात्रता जांच',
        subtitle: 'शैक्षणिक मानदंड',
        question: 'What are the eligibility criteria for admission at KRMU?',
      },
      {
        id: 'admission-process',
        label: 'प्रवेश प्रक्रिया',
        subtitle: 'आवेदन चरण',
        question: 'What is the admission process at KRMU?',
      },
      {
        id: 'documents',
        label: 'आवश्यक दस्तावेज़',
        subtitle: 'प्रवेश कागजात',
        question: 'What documents are required for admission at KRMU?',
      },
      {
        id: 'fees-scholarships',
        label: 'फीस और छात्रवृत्ति',
        subtitle: 'शुल्क और छूट',
        question: 'What are the programme fees and scholarships available at KRMU?',
      },
      {
        id: 'confused-admission',
        label: 'प्रवेश को लेकर उलझन में हूँ',
        subtitle: 'शुरुआती मार्गदर्शन',
        question: 'I am confused about my admission process and choosing courses at KRMU. What are the steps?',
      },
    ],
    newStudentTopics: [
      {
        id: 'onboarding-checklist',
        label: 'ऑनबोर्डिंग चेकलिस्ट',
        subtitle: 'प्रवेश के बाद के चरण',
        question: 'What is the onboarding and Aarambh orientation checklist for newly admitted students at KRMU?',
      },
      {
        id: 'university-systems',
        label: 'यूनिवर्सिटी सिस्टम सेटअप',
        subtitle: 'पोर्टल और ERP लॉगिन',
        question: 'How do students log in to the KRMU student portal or ERP and set up university systems?',
      },
      {
        id: 'academic-life',
        label: 'शैक्षणिक जीवन की जानकारी',
        subtitle: 'उपस्थिति, परीक्षा और मेंटर',
        question: 'How do academics, continuous evaluation, mentoring, and minimum attendance work at KRMU?',
      },
      {
        id: 'first-day',
        label: 'KRMU में पहला दिन',
        subtitle: 'आरंभ ओरिएंटेशन',
        question: 'What happens during the Aarambh freshmen orientation and first day at KRMU?',
      },
      {
        id: 'campus-guide',
        label: 'कैंपस गाइड',
        subtitle: 'हॉस्टल, लाइब्रेरी और बस',
        question: 'Tell me about KRMU campus facilities, library, hostel, sports, and transport.',
      },
      {
        id: 'terminology-translator',
        label: 'शब्दावली अनुवादक',
        subtitle: 'क्रेडिट, मूल्यांकन और नियम',
        question: 'Explain credits, evaluation, attendance, mentoring, and student portal at KRMU.',
      },
    ],
    moreTopicsLabel: 'अन्य विषय (More)',
    journey: {
      admissionModeLabel: 'प्रवेश मोड',
      newStudentModeLabel: 'नए छात्र मोड',
      switchLabel: 'बदलें',
      homeTitle: 'काव्या, आपकी KRMU AI प्रवेश और ऑनबोर्डिंग सहायक',
      homeSubtitle:
        'आइए आपकी KRMU यात्रा को आसान बनाएं। चाहे आप प्रवेश की जानकारी ले रहे हों या अपने पहले दिन की तैयारी कर रहे हों, मैं मार्गदर्शन के लिए यहाँ हूँ।',
      admissionCardTitle: 'मैं प्रवेश की जानकारी ले रहा/रही हूँ',
      admissionCardAudience: 'भावी छात्रों और अभिभावकों के लिए',
      admissionCardBullets: [
        'सही कोर्स चुनें',
        'पात्रता जांचें',
        'प्रवेश आवश्यकताएं समझें',
        'प्रवेश चेकलिस्ट देखें',
      ],
      newStudentCardTitle: 'मेरा KRMU में प्रवेश हो चुका है',
      newStudentCardAudience: 'नव-प्रवेशित छात्रों के लिए',
      newStudentCardBullets: [
        'ऑनबोर्डिंग पूरी करें',
        'यूनिवर्सिटी सिस्टम समझें',
        'पहले दिन की तैयारी करें',
        'कैंपस को जानें',
      ],
      homeInputPlaceholder: 'या काव्या से कुछ भी पूछें...',
      admissionInputPlaceholder: 'कोर्स, फीस, पात्रता के बारे में पूछें...',
      newStudentInputPlaceholder: 'ऑनबोर्डिंग, ERP, टाइमटेबल, कैंपस के बारे में पूछें...',
      admittedWelcomeMessage:
        "Congratulations! I can't verify admission status, so I'll trust what you tell me. Official confirmation always comes from the university.\n\nनीचे कोई ऑनबोर्डिंग विषय चुनें या पोर्टल, आरंभ ओरिएंटेशन और कैंपस सुविधाओं के बारे में पूछें!",
      admittedQuickChips: [
        'Onboarding checklist',
        'University systems setup',
        'First day at KRMU',
        'Campus guide',
      ],
      switchToNewStudentSuggestion: 'यह नए छात्र ऑनबोर्डिंग से जुड़ा प्रश्न लगता है। मोड बदलें?',
      switchToAdmissionSuggestion: 'यह प्रवेश से जुड़ा प्रश्न लगता है। मोड बदलें?',
    },
    inputPlaceholder: 'प्रवेश, ऑनबोर्डिंग, कोर्स, फीस, हॉस्टल के बारे में पूछें...',
    listeningPlaceholder: 'सुन रही हूँ (हिंदी)...',
    emptyInputNotice: 'कृपया भेजने से पहले अपना प्रश्न लिखें।',
    disclaimer: 'AI सहायक। कृपया फीस और तिथियों की पुष्टि प्रवेश कार्यालय से करें।',
    lastUpdatedNote: 'अंतिम अपडेट: नवंबर 2026। स्रोत: आधिकारिक KRMU वेबसाइट।',
    copy: 'कॉपी करें',
    copied: 'कॉपी हो गया',
    listen: 'सुनें',
    stop: 'रोकें',
    retry: 'पुनः प्रयास करें',
    showDetails: 'विवरण देखें',
    hideDetails: 'विवरण छिपाएं',
    notAvailable: {
      heading: 'मेरे पास अभी इस विषय की प्रमाणित जानकारी नहीं है',
      subtitle: 'हमारे प्रवेश सलाहकार आपको सटीक और ताज़ा जानकारी दे सकते हैं।',
      askAdmissions: 'प्रवेश टीम से पूछें',
      callHelpline: 'हेल्पलाइन पर कॉल करें',
      relatedTopics: 'आप इन विषयों के बारे में भी पूछ सकते हैं:',
    },
    voiceStates: {
      listening: 'सुन रही हूँ',
      thinking: 'सोच रही हूँ',
      speaking: 'बोल रही हूँ',
      idle: 'तैयार',
    },
    feeCard: {
      duration: 'अवधि',
      feePerYear: 'वार्षिक फीस',
      approxTotal: 'अनुमानित कुल',
      note: 'फीस में बदलाव संभव है। प्रवेश कार्यालय से पुष्टि करें।',
    },
    escalation: {
      title: 'मैं आपको हमारी प्रवेश टीम से जोड़ती हूँ',
      subtitle: 'कॉलबैक के लिए अपना विवरण दें, या कॉल करें',
      fullName: 'पूरा नाम',
      phone: 'मोबाइल नंबर',
      emailOptional: 'ईमेल (वैकल्पिक)',
      programme: 'इच्छित कोर्स',
      programmeArea: 'प्रोग्राम क्षेत्र (Programme area)',
      specialisationOptional: 'विशेषज्ञता (वैकल्पिक)',
      notSureGeneral: 'अभी तय नहीं / सामान्य',
      query: 'आपका प्रश्न',
      consent: 'मैं अपने प्रश्न के संबंध में KRMU प्रवेश टीम द्वारा संपर्क किए जाने की सहमति देता/देती हूँ',
      submit: 'सबमिट करें',
      submitting: 'सबमिट हो रहा है...',
      helplineLabel: 'हेल्पलाइन:',
      successTitle: 'धन्यवाद! हमारे प्रतिनिधि शीघ्र ही आपसे संपर्क करेंगे।',
      successSubtitle: 'तत्काल सहायता के लिए हमारी प्रवेश हेल्पलाइन पर कॉल करें:',
    },
    finder: {
      title: 'मेरा कोर्स खोजें — कोर्स और करियर मैचमेकर',
      subtitle: 'अपने लिए उपयुक्त KRMU कोर्स सुझाव पाने के लिए 3 आसान चरण पूरे करें',
      stepOf: 'चरण',
      step1Title: 'आपकी कक्षा 12 की स्ट्रीम या वर्तमान योग्यता क्या है?',
      step2Title: 'आप किस क्षेत्र में पढ़ाई करना चाहते हैं?',
      step3Title: 'आपका वार्षिक ट्यूशन फीस बजट क्या है?',
      back: 'पीछे',
      next: 'आगे',
      showMatches: 'शीर्ष 3 सुझाव देखें',
      matchesTitle: 'शीर्ष 3 सुझाए गए KRMU कोर्स',
      matchesSubtitle: 'आपके उत्तरों, पात्रता और आधिकारिक KRMU स्रोतों के आधार पर:',
      eligibilityLabel: 'पात्रता',
      feeLabel: 'वार्षिक फीस',
      durationLabel: 'अवधि',
      askMore: 'काव्या से पूछें',
      startOver: 'फिर से शुरू करें',
      close: 'बंद करें',
    },
    explore: {
      title: 'कोर्स एक्सप्लोर करें',
      subtitle: 'स्कूल, डिग्री स्तर और विशेषज्ञता के अनुसार KRMU कोर्स देखें',
      back: 'पीछे',
      close: 'बंद करें',
      stepSchool: 'स्कूल',
      stepLevel: 'डिग्री स्तर',
      stepProgramme: 'प्रोग्राम',
      stepSpecialisation: 'विशेषज्ञता',
      chooseSchool: 'स्कूल चुनें',
      chooseLevel: 'डिग्री स्तर चुनें',
      chooseProgramme: 'प्रोग्राम चुनें',
      chooseSpecialisation: 'विशेषज्ञता चुनें',
      notOffered: 'उपलब्ध नहीं',
      durationLabel: 'अवधि (Duration)',
      eligibilityLabel: 'पात्रता (Eligibility)',
      feeLabel: 'वार्षिक फीस (2026-27)',
      feeNote: 'Fees are subject to revision. Confirm with admissions.',
      askKavya: 'काव्या से इस बारे में पूछें',
      requestCallback: 'कॉलबैक का अनुरोध करें',
      officialFeePage: 'आधिकारिक फीस पेज',
      programmeLabel: 'प्रोग्राम',
      programmesPlural: 'प्रोग्राम',
      specialisationLabel: 'विशेषज्ञता',
      specialisationsPlural: 'विशेषज्ञताएँ',
    },
    voiceCall: {
      preferVoiceHeading: 'वॉयस पर बात करें?',
      getACallHeading: 'काव्या से कॉल पाएं',
      title: 'फ़ोन पर बात करें? काव्या आपको कॉल करेगी',
      subtitle: 'KRMU हेल्पडेस्क से तुरंत AI वॉयस कॉलबैक पाएं।',
      nameLabel: 'आपका नाम',
      namePlaceholder: 'उदा. आरव शर्मा',
      phoneLabel: 'मोबाइल नंबर',
      phonePlaceholder: '10 अंकों का मोबाइल नंबर',
      consent: "मैं KRMU के AI सहायक से कॉल प्राप्त करने के लिए सहमत हूँ",
      callMe: 'मुझे कॉल करें',
      requesting: 'अनुरोध भेजा जा रहा है...',
      callOnItsWay: 'कॉल आ रही है। कृपया अपना फ़ोन पास रखें।',
      callOnItsWayDetail: 'कॉल नंबर:',
      requestAnother: 'एक और कॉल का अनुरोध करें',
    },
    webCall: {
      talkToKavya: 'काव्या से बात करें',
      talkToKavyaBrowser: 'काव्या से बात करें (ब्राउज़र में)',
      talkShort: 'बात करें',
      connecting: 'कनेक्ट हो रहा है',
      listening: 'सुन रही हूँ',
      speaking: 'बोल रही हूँ',
      ended: 'कॉल समाप्त',
      endCall: 'कॉल समाप्त करें',
      callAgain: 'फिर से बात करें',
      close: 'बंद करें',
      mute: 'म्यूट',
      unmute: 'अनम्यूट',
      headphoneTip: 'बेहतर आवाज़ के लिए हेडफ़ोन का उपयोग करें',
      footerNote: 'AI वॉयस असिस्टेंट। कृपया फीस और तिथियों की पुष्टि प्रवेश कार्यालय से करें।',
      errMicDenied:
        'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में माइक्रोफ़ोन की अनुमति दें और फिर प्रयास करें।',
      errAutoplayBlocked: 'कृपया बटन को फिर से टैप करें',
      errAtCapacity: 'काव्या अभी व्यस्त हैं, कृपया थोड़ी देर बाद फिर प्रयास करें',
      errAlreadyActive: 'काव्या के साथ वॉयस कॉल पहले से चल रही है।',
      errSession: 'अभी वॉयस कॉल शुरू नहीं हो पा रही है। कृपया फिर से प्रयास करें।',
      sessionCallsLastMinLabel: 'पिछले 1 मिनट में /api/bolna-session कॉल:',
    },
    platform: {
      skipToMain: 'मुख्य सामग्री पर जाएं',
      languageToggleLabel: 'प्रदर्शन भाषा को अंग्रेजी और हिंदी के बीच बदलें',
      languageShortEn: 'EN',
      languageShortHi: 'हिं',
      header: {
        platformTitle: 'KRMU कैंपस प्लेटफ़ॉर्म',
        hubTitleAttr: 'KRMU कैंपस प्लेटफ़ॉर्म हब पर जाएं',
        campusLocationShort: 'के.आर. मंगलम विश्वविद्यालय · सोहना रोड, गुरुग्राम',
        platformHub: 'प्लेटफ़ॉर्म हब',
        studentLogin: 'रोल या प्रवेश संख्या',
        studentPrefix: 'अनलॉक',
        signIn: 'Google से साइन इन',
        signInWithGoogle: 'Google से साइन इन करें',
        staffDashboard: 'स्टाफ डैशबोर्ड',
        openStaffDashboard: 'स्टाफ डैशबोर्ड खोलें',
        demoScript: 'डेमो स्क्रिप्ट',
        deleteMyData: 'मेरा डेटा हटाएं',
        privacyAndDelete: 'गोपनीयता और मेरा डेटा हटाएं',
        signOut: 'साइन आउट',
        roleLabel: 'भूमिका',
      },
      hub: {
        heroBadge: 'के.आर. मंगलम विश्वविद्यालय · गुरुग्राम',
        previewBadge: 'केवल Google लॉगिन',
        title: 'KRMU कैंपस प्लेटफ़ॉर्म',
        subtitle:
          'प्रवेश हेल्पडेस्क, करियर-फ़िट मूल्यांकन, और सत्यापित छात्रों व स्टाफ के लिए छात्र डैशबोर्ड व कैंपस कम्युनिटी।',
        publicSubtitle:
          'प्रवेश हेल्पडेस्क (काव्या) और करियर-फ़िट मूल्यांकन भावी छात्रों, अभिभावकों और नव-प्रवेशित छात्रों के लिए खुले हैं।',
        signedInAs: 'साइन इन:',
        roleSyncActive: 'Google खाता सक्रिय',
        guestHint: 'अपनी चेकलिस्ट, मूल्यांकन प्रगति सहेजने या रोल या प्रवेश संख्या सत्यापित करने के लिए Google से साइन इन करें।',
        modulesAriaLabel: 'कैंपस प्लेटफ़ॉर्म मॉड्यूल',
        modules: {
          helpdesk: {
            name: 'प्रवेश हेल्पडेस्क',
            badge: 'हमेशा खुला',
            description:
              'काव्या के साथ हिंदी, अंग्रेजी या हिंग्लिश में बात करें, अपना KRMU कोर्स चुनें और डेमो फीस प्रक्रिया (₹0 वास्तविक शुल्क) पूरी करके Gmail पर अपना रोल या प्रवेश संख्या प्राप्त करें।',
            footer: 'हमेशा खुला · कोर्स चयन और डेमो फीस प्रक्रिया अंदर उपलब्ध',
          },
          assessment: {
            name: 'करियर-फ़िट मूल्यांकन',
            badge: 'हमेशा खुला',
            description:
              'क्विक मूल्यांकन (~5 मिनट, संकेतात्मक शीर्ष-3 परिणाम) या विस्तृत मूल्यांकन (~20–25 मिनट, पूर्ण 2–3 पेज रिपोर्ट और चार्ट) चुनें और उपयुक्त KRMU कोर्स खोजें।',
            footer: 'क्विक (~5 मिनट) व विस्तृत (~20–25 मिनट) · केवल मार्गदर्शन',
          },
          student_dashboard: {
            name: 'छात्र डैशबोर्ड',
            badge: 'सत्यापित प्रवेशित छात्र',
            description:
              'अपना कोर्स, उपस्थिति, समय-सारणी, फीस और छात्र सेवाएं देखें व प्रबंधित करें।',
            footerDefault: 'छात्र डैशबोर्ड खोलें',
            footerOpenPrefix: 'अनलॉक संख्या:',
          },
          campus_community: {
            name: 'कैंपस कम्युनिटी',
            badge: 'सत्यापित प्रवेशित छात्र',
            description:
              'समूहों, चर्चाओं और टीममेट खोज के लिए सत्यापित 18+ छात्र समुदाय।',
            footerDefault: 'कैंपस कम्युनिटी खोलें',
            footerVerifiedPrefix: 'अनलॉक',
            footerVerifiedSuffix: 'कम्युनिटी सक्रिय',
          },
        },
      },
      footer: {
        aboutRoadmap: 'परिचय और रोडमैप',
        privacy: 'गोपनीयता',
        terms: 'नियम व शर्तें',
        communityGuidelines: 'कम्युनिटी दिशानिर्देश',
        helplineLabel: 'हेल्पलाइन',
        github: 'GitHub',
        replayTour: 'टूर फिर से देखें',
        staffDashboard: 'स्टाफ डैशबोर्ड',
        demoScript: 'डेमो स्क्रिप्ट',
        draftNotice: 'प्रारूप (Draft), विश्वविद्यालय द्वारा समीक्षा के लिए',
      },
      tour: {
        dialogLabel: 'KRMU कैंपस प्लेटफ़ॉर्म मार्गदर्शित टूर',
        stepOfPrefix: 'चरण',
        stepOfMiddle: '/',
        skip: 'छोड़ें (Skip)',
        back: 'पिछला',
        next: 'अगला',
        finish: 'टूर समाप्त करें',
        overviewPublicDescription:
          'के.आर. मंगलम विश्वविद्यालय की AI प्रवेश व ऑनबोर्डिंग सहायक काव्या और करियर-फ़िट मूल्यांकन देखें। शीर्ष बार से कभी भी भाषा (EN / हिं) या थीम बदलें, और फ़ुटर में परिचय, गोपनीयता और नियम पढ़ें।',
        steps: [
          {
            moduleKey: 'overview',
            tag: 'स्वागत है',
            title: 'KRMU कैंपस प्लेटफ़ॉर्म में आपका स्वागत है',
            description:
              'के.आर. मंगलम विश्वविद्यालय की AI सहायक काव्या के चारों प्रमुख मॉड्यूल देखें। शीर्ष बार से कभी भी भाषा (EN / हिं) या थीम बदलें, और फ़ुटर में गोपनीयता, नियम और कम्युनिटी दिशानिर्देश पढ़ें।',
          },
          {
            moduleKey: 'helpdesk',
            tag: 'मॉड्यूल 1 · लाइव',
            title: 'काव्या के साथ प्रवेश हेल्पडेस्क',
            description:
              'आधिकारिक KRMU हैंडबुक और शुल्क जानकारी पर आधारित उत्तर हिंदी, अंग्रेजी या हिंग्लिश में पाएं—पात्रता जांच, प्रोग्राम मैचमेकर, AI दस्तावेज़ जांच, नए छात्र ऑनबोर्डिंग, कैंपस गाइड और काउंसलर कॉलबैक के साथ।',
          },
          {
            moduleKey: 'assessment',
            tag: 'मॉड्यूल 2 · बीटा',
            title: 'करियर-फ़िट मूल्यांकन',
            description:
              'क्विक (~5 मिनट, 15 प्रश्न, संकेतात्मक परिणाम और अपग्रेड विकल्प) या विस्तृत (~20–25 मिनट, 51 प्रश्न, पूर्ण रिपोर्ट व चार्ट) में से चुनें। सहमति और केवल-मार्गदर्शन अस्वीकरण के साथ सुरक्षित।',
          },
          {
            moduleKey: 'student_dashboard',
            tag: 'मॉड्यूल 3 · डेमो',
            title: 'छात्र डैशबोर्ड (डेमो)',
            description:
              'डेमो रोल नंबर (DEMO-001 से DEMO-003) और ऑन-स्क्रीन OTP के साथ प्रवेश के बाद का छात्र पोर्टल देखें: उपस्थिति नियम, समय-सारणी, कोर्स, परिणाम, फीस रसीदें, सेवा टिकट और काव्या सहायता।',
          },
          {
            moduleKey: 'campus_community',
            tag: 'मॉड्यूल 4 · पायलट, आमंत्रण आधारित',
            title: 'कैंपस कम्युनिटी',
            description:
              '18+ सत्यापित छात्रों के लिए सुरक्षा-प्रथम समुदाय: केवल टेक्स्ट और सुरक्षित HTTPS लिंक, कोई DM नहीं, डिफ़ॉल्ट रूप से निजी प्रोफ़ाइल अनुभाग, संकाय-सत्यापित उपलब्धियाँ और हर पोस्ट पर रिपोर्ट, ब्लॉक व म्यूट सुविधा।',
          },
        ],
      },
      trust: {
        modalTitle: 'प्लेटफ़ॉर्म जानकारी, गोपनीयता और शर्तें',
        draftBadge: 'प्रारूप (Draft), विश्वविद्यालय समीक्षाधीन',
        subtitle: 'KRMU कैंपस प्लेटफ़ॉर्म प्रोटोटाइप के लिए सरल भाषा में प्रकटीकरण',
        closeLabel: 'मोडल बंद करें',
        draftBanner:
          'स्थिति: प्रारूप (Draft), विश्वविद्यालय द्वारा समीक्षा के लिए। यह दस्तावेज़ प्रोटोटाइप कार्यान्वयन का ईमानदार विवरण है और के.आर. मंगलम विश्वविद्यालय की औपचारिक प्रशासनिक/कानूनी समीक्षा के अधीन है।',
        tabs: {
          about: 'परिचय और रोडमैप',
          privacy: 'गोपनीयता सूचना',
          terms: 'नियम व शर्तें',
          community_guidelines: 'कम्युनिटी दिशानिर्देश',
        },
        communityGuidelinesTitle: 'KRMU कैंपस कम्युनिटी दिशानिर्देश (पायलट प्रारूप)',
        communityGuidelinesSubtitle:
          'कैंपस कम्युनिटी पायलट में भाग लेने वाले सभी 18+ सत्यापित छात्रों, सीनियर्स, संकाय और क्लबों पर लागू।',
        communityGuidelinesFooterNote:
          'डिफ़ॉल्ट सुरक्षा: केवल टेक्स्ट और सुरक्षित HTTPS लिंक, कोई डायरेक्ट मैसेज या इमेज अपलोड नहीं, और प्रोफ़ाइल दृश्यता डिफ़ॉल्ट रूप से "केवल मैं" पर सेट रहती है।',
      },
      ageConsent: {
        signupTitle: 'आयु पुष्टि और खाता सहमति',
        assessmentTitle: 'आयु जांच और करियर-फ़िट मूल्यांकन सहमति',
        versionPrefix: 'सहमति संस्करण',
        draftSuffix: 'प्रारूप, विश्वविद्यालय समीक्षा के लिए',
        closeLabel: 'मोडल बंद करें',
        step1Label: 'चरण 1 · अपने आयु वर्ग की पुष्टि करें',
        age18Label: 'मेरी आयु 18 वर्ष या उससे अधिक है',
        age18SignupDesc:
          'Google से साइन इन करने और प्रोफ़ाइल, चेकलिस्ट व मूल्यांकन परिणाम सहेजने के लिए पात्र।',
        age18AssessmentDesc:
          'करियर-फ़िट मूल्यांकन देने और साइन इन होने पर परिणाम सहेजने के लिए पात्र।',
        ageUnder18Label: 'मेरी आयु 18 से कम है और मेरे माता-पिता या अभिभावक साथ हैं',
        ageUnder18SignupDesc:
          'इस प्रोटोटाइप में 18 वर्ष से कम आयु के उपयोगकर्ताओं के लिए खाता पंजीकरण प्रतिबंधित है।',
        ageUnder18AssessmentDesc:
          'बिना खाता बनाए इस ब्राउज़र सत्र में करियर-फ़िट मूल्यांकन देख सकते हैं।',
        under18BlockedTitle:
          'इस प्रोटोटाइप में 18 वर्ष से कम आयु के उपयोगकर्ताओं के लिए खाते नहीं बनाए जा सकते',
        under18BlockedBodyPrefix:
          'छात्र गोपनीयता की सुरक्षा के लिए, कृपया बिना खाता बनाए या क्लाउड पर व्यक्तिगत डेटा सहेजे प्रवेश हेल्पडेस्क का उपयोग करें। माता-पिता या अभिभावक सीधे हमारी प्रवेश हेल्पलाइन पर बात कर सकते हैं:',
        useHelpdeskWithoutSaving: 'डेटा सहेजे बिना प्रवेश हेल्पडेस्क उपयोग करें',
        whatHappensTitle: 'आगे बढ़ने पर क्या होता है',
        signupDetail:
          'Google से साइन इन करने पर आपका आवेदक खाता बनता है जिससे आप अपनी शैक्षणिक प्रोफ़ाइल, प्रवेश चेकलिस्ट, ऑनबोर्डिंग चेकलिस्ट और मूल्यांकन सिंक कर सकते हैं। आप "मेरा डेटा हटाएं" बटन से कभी भी सारा डेटा मिटा सकते हैं।',
        assessmentDetail:
          'आपके उत्तर सत्यापित KRMU कोर्स निर्देशिका के नियमों से मिलान करते हैं। परिणाम केवल तभी क्लाउड में सहेजे जाते हैं जब आप 18+ हों और साइन इन हों।',
        readPrivacy: 'गोपनीयता सूचना पढ़ें',
        readTerms: 'नियम व शर्तें पढ़ें',
        consentPrefix: 'मैं ऊपर अपने आयु चयन की पुष्टि करता/करती हूँ और',
        consentDocName: 'KRMU कैंपस प्लेटफ़ॉर्म गोपनीयता सूचना और शर्तें (प्रारूप)',
        consentForSignup: 'खाता निर्माण और व्यक्तिगत ट्रैकर सिंक',
        consentForAssessment: 'बीटा करियर-फ़िट मूल्यांकन संचालन',
        consentMiddle: 'से सहमत हूँ — उद्देश्य:',
        consentSuffix: 'मेरा सहमति समय और संस्करण दर्ज किया जाएगा:',
        cancel: 'रद्द करें',
        agreeSignup: 'सहमत हूँ और Google साइन-इन जारी रखें',
        agreeAssessment: 'सहमत हूँ और मूल्यांकन शुरू करें',
      },
      demoBanner: {
        title: 'डेमो डेटा (DEMO DATA). यह वास्तविक छात्र जानकारी नहीं है।',
      },
      assessment: {
        backToHub: 'प्लेटफ़ॉर्म हब पर लौटें',
        betaBadge: 'बीटा मॉड्यूल',
        disclaimer: 'यह केवल एक मार्गदर्शन उपकरण है, कोई नैदानिक (क्लीनिकल) या आधिकारिक परीक्षा नहीं।',
        title: 'करियर-फ़िट मूल्यांकन',
        partsPrefix: 'विकल्प:',
        partsList: 'क्विक (~5 मिनट · संकेतात्मक) या विस्तृत (~20–25 मिनट · पूर्ण रिपोर्ट)',
        restart: 'फिर से शुरू करें',
        pauseAndSave: 'रोकें और सहेजें',
        startHeadline: 'जानें कि कौन से KRMU कोर्स आपकी क्षमताओं और लक्ष्यों के अनुकूल हैं',
        under18ProtectionNotice:
          '18 वर्ष से कम आयु सुरक्षा: आपके परिणाम केवल इसी ब्राउज़र सत्र में रहेंगे और किसी क्लाउड खाते में सहेजे नहीं जाएंगे।',
        consentStorageLabel:
          'परिणाम सहेजने की सहमति *: मैं करियर-फ़िट कोर्स मिलान के लिए अपने उत्तर संसाधित करने की सहमति देता/देती हूँ।',
        consentShareLabel:
          'वैकल्पिक अभिभावक साझाकरण लिंक: पूर्ण होने पर केवल-पढ़ने योग्य सारांश लिंक बनाने की अनुमति दें।',
      },
      studentDashboard: {
        backToHub: 'प्लेटफ़ॉर्म हब पर लौटें',
        verifiedPrefix: 'सत्यापित:',
        demoSessionPrefix: 'डेमो सत्र:',
        exitDemoMode: 'डेमो मोड से बाहर निकलें',
        switchStudent: 'छात्र बदलें',
        studentLogin: 'छात्र लॉगिन',
        portalTitle: 'छात्र डैशबोर्ड (डेमो मोड)',
        portalDemoBannerDetail:
          'नमूना उपस्थिति, समय-सारणी, कोर्स, परिणाम, फीस और सेवाएं देखने के लिए छात्र लॉगिन (डेमो मोड) से साइन इन करें।',
        officialSystemsLabel: 'आधिकारिक KRMU सिस्टम:',
        realSystemsNote:
          'यह पोर्टल केवल एक प्रदर्शन (डेमो) प्रीव्यू है। आधिकारिक उपस्थिति, फीस भुगतान और अंकों के लिए हमेशा KRMU ERP और LMS का उपयोग करें।',
        openErp: 'ERP खोलें',
        openLms: 'LMS खोलें',
        tabs: {
          profile: 'प्रोफ़ाइल',
          attendance: 'उपस्थिति',
          timetable: 'समय-सारणी',
          courses: 'कोर्स',
          results: 'परिणाम और परीक्षा',
          fees: 'फीस',
          notices: 'सूचनाएं और कार्यक्रम',
          services: 'सेवाएं',
          kavya: 'काव्या (नया छात्र)',
        },
      },
      campusCommunity: {
        backToHub: 'प्लेटफ़ॉर्म हब पर लौटें',
        hubShort: 'हब',
        pilotBadge: 'पायलट, केवल आमंत्रण',
        rulesSummary: 'केवल 18+ सत्यापित छात्र · केवल टेक्स्ट व लिंक · कोई DM नहीं · कोई रिलेशनशिप फ़ील्ड नहीं',
        title: 'कैंपस कम्युनिटी',
        lockedSubtitle:
          'केवल सत्यापित छात्रों (Google से साइन इन और सत्यापित रोल या प्रवेश संख्या से लिंक) के लिए उपलब्ध।',
        safetyRulesHeading: 'पायलट सुरक्षा नियम',
        safetyRules: [
          'केवल 18+ सत्यापित छात्र',
          'केवल टेक्स्ट और सुरक्षित HTTPS लिंक (कोई इमेज या फ़ाइल अपलोड नहीं)',
          'कोई डायरेक्ट मैसेज (DM) या रिलेशनशिप स्टेटस फ़ील्ड नहीं',
        ],
        privacyDefaultHeading: 'डिफ़ॉल्ट गोपनीयता',
        privacyDefaultRules: [
          'संपर्क विवरण डिफ़ॉल्ट रूप से छिपे रहते हैं',
          'प्रत्येक प्रोफ़ाइल अनुभाग डिफ़ॉल्ट रूप से "केवल मैं" पर सेट होता है',
          'हर पोस्ट, टिप्पणी और प्रोफ़ाइल पर रिपोर्ट, ब्लॉक और म्यूट विकल्प',
        ],
        verifyCta: 'रोल या प्रवेश संख्या सत्यापित करें और Google से साइन इन करें',
        joinHeading: 'कैंपस कम्युनिटी से जुड़ें (18+ और दिशानिर्देश)',
        guidelinesHeading: 'KRMU कैंपस कम्युनिटी दिशानिर्देश (पायलट प्रारूप)',
        guidelinesMeta: 'केवल 18+ · टेक्स्ट व लिंक',
        privacyDefaultBanner:
          'गोपनीयता डिफ़ॉल्ट: आपका संपर्क विवरण छिपा रहता है और सभी प्रोफ़ाइल अनुभाग "केवल मैं" (अधिकतम निजी) पर शुरू होते हैं।',
        confirm18Plus: 'मैं पुष्टि करता/करती हूँ कि मेरी आयु 18 वर्ष या उससे अधिक है।',
        confirmGuidelines:
          'मैं KRMU कैंपस कम्युनिटी दिशानिर्देशों (सम्मान, उत्पीड़न/नफ़रत/रैगिंग/स्पैम/निजी जानकारी साझा करने पर रोक, केवल टेक्स्ट व लिंक) का पालन करने और उल्लंघन के परिणामों से सहमत हूँ।',
        acceptAndEnter: 'सहमत हूँ और कम्युनिटी में प्रवेश करें',
        creatingProfile: 'प्रोफ़ाइल बनाई जा रही है...',
        demoContentLabel: 'डेमो सामग्री।',
        demoContentDesc: 'वास्तविक छात्रों के जुड़ने तक नमूना पोस्ट Demo के रूप में चिह्नित हैं।',
        refresh: 'रिफ़्रेश करें',
        tabs: {
          feed: 'फ़ीड',
          people: 'लोग और क्लब',
          groups: 'समूह (Groups)',
          notifications: 'सूचनाएं',
          profile: 'मेरी प्रोफ़ाइल और गोपनीयता',
          moderation: 'मॉडरेशन',
        },
        backToHubMenu: 'हब पर लौटें',
        safetyAndBlocking: 'सुरक्षा और ब्लॉकिंग',
        followersLabel: 'फ़ॉलोअर्स',
        markAllRead: 'सभी को पढ़ा हुआ चिह्नित करें',
        loadMore: 'और लोड करें',
        noNotificationsYet:
          'अभी कोई सूचना नहीं है। लाइक, उत्तर, फ़ॉलो, समूह आमंत्रण और फ़ैकल्टी सत्यापन यहाँ दिखाई देते हैं।',
        createTestNotification: 'परीक्षण सूचना बनाएं',
      },
    },
  },
};
