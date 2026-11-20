import type {
  CommunityCommentDoc,
  CommunityFollowDoc,
  CommunityGroupDoc,
  CommunityMembershipDoc,
  CommunityNotificationSettings,
  CommunityPostDoc,
  CommunityProfileDoc,
  CommunityReportReason,
  CommunitySectionVisibility,
  CommunityTopicDoc,
} from '../types/community';

export const COMMUNITY_GUIDELINES_VERSION = '2025-pilot-v1';

export const DEFAULT_SECTION_VISIBILITY: CommunitySectionVisibility = {
  academic: 'only_me',
  bio: 'only_me',
  interests: 'only_me',
  skills: 'only_me',
  achievements: 'only_me',
  collaborate: 'only_me',
  contact: 'only_me',
};

export const DEFAULT_NOTIFICATION_SETTINGS: CommunityNotificationSettings = {
  likes: true,
  replies: true,
  follows: true,
  groupInvites: true,
};

export interface CommunityGuidelineSection {
  title: string;
  summary: string;
}

export const COMMUNITY_GUIDELINES_SECTIONS: CommunityGuidelineSection[] = [
  {
    title: '1. Respect & Dignity Across Campus',
    summary:
      'Treat fellow students, seniors, faculty, and clubs with courtesy. Constructive disagreement is welcome; personal attacks, mockery, and intimidation are not.',
  },
  {
    title: '2. Zero Tolerance for Harassment, Hate Speech, or Bullying',
    summary:
      'Harassment, targeted bullying, ragging, slurs, or discrimination based on gender, caste, religion, region, disability, or background are strictly prohibited.',
  },
  {
    title: '3. Text & Links Only — No Explicit Content or Spam',
    summary:
      'This pilot supports text and safe HTTPS links only (no image or file uploads, no direct messages, and no relationship status fields). Explicit/NSFW links, commercial promotions, phishing, and repetitive spam are banned.',
  },
  {
    title: '4. Protect Private Information',
    summary:
      'Never post phone numbers, residential addresses, Aadhaar/ID documents, private screenshots, or another student’s personal information without explicit permission. Contact details on profiles are hidden by default.',
  },
  {
    title: '5. Authentic Academic & Project Claims',
    summary:
      'Share genuine certificates, hackathon builds, and study notes. Faculty verification badges reflect faculty review on submitted links and must not be misrepresented.',
  },
  {
    title: '6. Moderation, Safety Controls & Consequences',
    summary:
      'Every post, comment, and profile includes Report, Block, and Mute. Blocked users cannot see or interact with each other. Confirmed violations result in immediate content removal, pilot access suspension, and escalation to the KRMU Student Conduct Committee when required.',
  },
];

export const COMMUNITY_REPORT_REASONS: Array<{
  value: CommunityReportReason;
  label: string;
}> = [
  { value: 'harassment', label: 'Harassment or unwanted targeting' },
  { value: 'hate_speech', label: 'Hate speech or discrimination' },
  { value: 'bullying', label: 'Bullying or ragging' },
  { value: 'explicit_content', label: 'Explicit or unsafe link/content' },
  { value: 'spam', label: 'Spam or commercial promotion' },
  { value: 'private_info_doxxing', label: 'Sharing private information (doxxing)' },
  { value: 'impersonation', label: 'Impersonation or misleading account' },
  { value: 'other', label: 'Other safety or guidelines concern' },
];

export const OFFICIAL_COMMUNITY_TOPICS: Array<Omit<CommunityTopicDoc, 'updatedAt'>> = [
  {
    id: 'academics',
    label: 'Academics',
    description: 'Coursework discussions, study circles, exam prep, and syllabus doubts.',
    active: true,
  },
  {
    id: 'placements',
    label: 'Placements',
    description: 'Interview prep, resume reviews, placement drives, and career readiness.',
    active: true,
  },
  {
    id: 'tech',
    label: 'Tech',
    description: 'Software engineering, AI, robotics, open-source builds, and hackathons.',
    active: true,
  },
  {
    id: 'careers',
    label: 'Careers',
    description: 'Internships, fellowships, higher studies, and alumni guidance.',
    active: true,
  },
  {
    id: 'campus-life',
    label: 'Campus life',
    description: 'Clubs, cultural events, hostel life, and Sohna Road campus updates.',
    active: true,
  },
  {
    id: 'well-being',
    label: 'Well-being',
    description: 'Peer support, balance, study habits, and campus counselling resources.',
    active: true,
  },
];

export const DEMO_COMMUNITY_PROFILES: Array<
  Omit<CommunityProfileDoc, 'createdAt' | 'updatedAt'>
> = [
  {
    uid: 'demo_student_arjun',
    rollNumber: 'DEMO-001',
    accountType: 'student',
    realName: 'Demo Student Arjun',
    programme: 'B.Tech. Computer Science & Engineering (AI & ML)',
    year: '2nd Year (Batch 2024-28)',
    bio: 'Demo profile: Exploring applied ML, campus study groups, and weekend coding builds.',
    interests: ['Artificial Intelligence', 'Competitive Coding', 'Robotics'],
    skills: ['Python', 'TypeScript', 'React', 'Data Structures'],
    achievements: [
      {
        id: 'demo-ach-1',
        category: 'project',
        title: 'Demo Campus Timetable Helper (Web)',
        issuerOrContext: 'SOET Student Mini-Project Showcase',
        linkUrl: 'https://www.krmangalam.edu.in/',
        year: '2025',
      },
    ],
    openToCollaborate: true,
    contactHidden: true,
    contactNote: '',
    sectionVisibility: {
      academic: 'everyone',
      bio: 'my_groups',
      interests: 'everyone',
      skills: 'everyone',
      achievements: 'everyone',
      collaborate: 'everyone',
      contact: 'only_me',
    },
    notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    mutedUserIds: [],
    followersCount: 1,
    followingCount: 2,
    age18PlusVerified: true,
    guidelinesAccepted: true,
    guidelinesAcceptedAtIso: '2025-08-01T10:00:00.000Z',
    isDemo: true,
  },
  {
    uid: 'demo_senior_meera',
    rollNumber: 'DEMO-002',
    accountType: 'senior',
    realName: 'Demo Senior Meera',
    programme: 'B.Tech. Computer Science & Engineering',
    year: '4th Year (Batch 2022-26)',
    bio: 'Demo senior mentor profile: Helping juniors prepare for DSA interviews and hackathon pitches.',
    interests: ['System Design', 'Placements', 'Peer Mentoring'],
    skills: ['Java', 'Node.js', 'SQL', 'System Design'],
    achievements: [
      {
        id: 'demo-ach-2',
        category: 'certificate',
        title: 'Demo Cloud Architecture Foundations Certificate',
        issuerOrContext: 'Demo Student Technical Track',
        linkUrl: 'https://www.krmangalam.edu.in/schools/school-of-engineering-and-technology/',
        year: '2025',
      },
    ],
    openToCollaborate: true,
    contactHidden: true,
    contactNote: '',
    sectionVisibility: {
      academic: 'everyone',
      bio: 'everyone',
      interests: 'everyone',
      skills: 'everyone',
      achievements: 'everyone',
      collaborate: 'everyone',
      contact: 'only_me',
    },
    notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    mutedUserIds: [],
    followersCount: 2,
    followingCount: 1,
    age18PlusVerified: true,
    guidelinesAccepted: true,
    guidelinesAcceptedAtIso: '2025-08-01T10:00:00.000Z',
    isDemo: true,
  },
  {
    uid: 'demo_faculty_sharma',
    rollNumber: 'FAC-DEMO-01',
    accountType: 'faculty',
    realName: 'Demo Faculty Dr. R. Sharma',
    programme: 'School of Engineering & Technology (SOET)',
    year: 'Faculty Advisor · Demo Account',
    bio: 'Demo faculty profile created by Admin. Reviews student technical project submissions and mentors undergraduate research.',
    interests: ['Applied AI', 'Undergraduate Research', 'Academic Integrity'],
    skills: ['Research Mentoring', 'Machine Learning', 'Curriculum Guidance'],
    achievements: [],
    openToCollaborate: true,
    contactHidden: true,
    contactNote: '',
    sectionVisibility: {
      academic: 'everyone',
      bio: 'everyone',
      interests: 'everyone',
      skills: 'everyone',
      achievements: 'only_me',
      collaborate: 'everyone',
      contact: 'only_me',
    },
    notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    mutedUserIds: [],
    followersCount: 1,
    followingCount: 0,
    age18PlusVerified: true,
    guidelinesAccepted: true,
    guidelinesAcceptedAtIso: '2025-08-01T10:00:00.000Z',
    isDemo: true,
  },
  {
    uid: 'demo_club_robotics',
    rollNumber: 'CLUB-DEMO-01',
    accountType: 'club',
    realName: 'Demo KRMU Robotics & AI Club',
    programme: 'Student Societies & Technical Clubs',
    year: 'Official Club Account (Demo)',
    bio: 'Demo club profile created by Admin. Organizes weekly hardware workshops, build sprints, and national hackathon teams.',
    interests: ['Embedded Systems', 'Autonomous Bots', 'Hackathons'],
    skills: ['ROS2', 'Arduino', 'CAD', 'Computer Vision'],
    achievements: [],
    openToCollaborate: true,
    contactHidden: true,
    contactNote: '',
    sectionVisibility: {
      academic: 'everyone',
      bio: 'everyone',
      interests: 'everyone',
      skills: 'everyone',
      achievements: 'only_me',
      collaborate: 'everyone',
      contact: 'only_me',
    },
    notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    mutedUserIds: [],
    followersCount: 1,
    followingCount: 0,
    age18PlusVerified: true,
    guidelinesAccepted: true,
    guidelinesAcceptedAtIso: '2025-08-01T10:00:00.000Z',
    isDemo: true,
  },
];

export const DEMO_COMMUNITY_GROUPS: Array<
  Omit<CommunityGroupDoc, 'createdAt' | 'updatedAt'>
> = [
  {
    id: 'demo_group_cse',
    name: 'Demo B.Tech CSE Study Circle',
    category: 'course',
    visibility: 'public',
    description:
      'Demo course group for sharing OS, DBMS, and DSA reading lists and exam preparation schedules.',
    rulesText:
      '1. Keep discussions focused on coursework and study notes.\n2. Share links only — no pirated textbooks or leaked exam papers.\n3. Be respectful to first-year and lateral-entry peers.',
    creatorUid: 'demo_senior_meera',
    creatorName: 'Demo Senior Meera',
    memberCount: 2,
    isDemo: true,
    createdAtIso: '2025-08-02T09:00:00.000Z',
  },
  {
    id: 'demo_group_robotics',
    name: 'Demo Robotics & Makers Club',
    category: 'club',
    visibility: 'private',
    description:
      'Demo private club space for lab equipment checkouts, firmware notes, and inter-college bot competitions.',
    rulesText:
      '1. Request membership using your verified student roll number.\n2. Follow SOET workshop safety procedures at all times.\n3. Credit all team contributors when sharing build links.',
    creatorUid: 'demo_club_robotics',
    creatorName: 'Demo KRMU Robotics & AI Club',
    memberCount: 2,
    isDemo: true,
    createdAtIso: '2025-08-03T11:30:00.000Z',
  },
  {
    id: 'demo_group_hackathon',
    name: 'Demo Smart India Hackathon Squad',
    category: 'project',
    visibility: 'invite_only',
    description:
      'Demo invite-only project cohort coordinating problem statements, architecture docs, and demo links.',
    rulesText:
      '1. Invite-only team workspace managed by project leads.\n2. Keep prototype repositories and pitch links clean and accessible to team members.',
    creatorUid: 'demo_senior_meera',
    creatorName: 'Demo Senior Meera',
    memberCount: 1,
    isDemo: true,
    createdAtIso: '2025-08-04T14:15:00.000Z',
  },
];

export const DEMO_COMMUNITY_MEMBERSHIPS: Array<
  Omit<CommunityMembershipDoc, 'createdAt' | 'updatedAt'>
> = [
  {
    id: 'demo_group_cse__demo_student_arjun',
    groupId: 'demo_group_cse',
    userId: 'demo_student_arjun',
    userName: 'Demo Student Arjun',
    role: 'member',
    status: 'active',
    invitedByUid: '',
    isDemo: true,
  },
  {
    id: 'demo_group_cse__demo_senior_meera',
    groupId: 'demo_group_cse',
    userId: 'demo_senior_meera',
    userName: 'Demo Senior Meera',
    role: 'admin',
    status: 'active',
    invitedByUid: '',
    isDemo: true,
  },
  {
    id: 'demo_group_robotics__demo_club_robotics',
    groupId: 'demo_group_robotics',
    userId: 'demo_club_robotics',
    userName: 'Demo KRMU Robotics & AI Club',
    role: 'admin',
    status: 'active',
    invitedByUid: '',
    isDemo: true,
  },
  {
    id: 'demo_group_robotics__demo_student_arjun',
    groupId: 'demo_group_robotics',
    userId: 'demo_student_arjun',
    userName: 'Demo Student Arjun',
    role: 'member',
    status: 'active',
    invitedByUid: 'demo_club_robotics',
    isDemo: true,
  },
  {
    id: 'demo_group_hackathon__demo_senior_meera',
    groupId: 'demo_group_hackathon',
    userId: 'demo_senior_meera',
    userName: 'Demo Senior Meera',
    role: 'admin',
    status: 'active',
    invitedByUid: '',
    isDemo: true,
  },
];

export const DEMO_COMMUNITY_FOLLOWS: Array<Omit<CommunityFollowDoc, 'createdAt'>> = [
  {
    id: 'demo_student_arjun__demo_senior_meera',
    followerUid: 'demo_student_arjun',
    targetProfileId: 'demo_senior_meera',
    targetAccountType: 'senior',
    isDemo: true,
  },
  {
    id: 'demo_student_arjun__demo_club_robotics',
    followerUid: 'demo_student_arjun',
    targetProfileId: 'demo_club_robotics',
    targetAccountType: 'club',
    isDemo: true,
  },
  {
    id: 'demo_senior_meera__demo_faculty_sharma',
    followerUid: 'demo_senior_meera',
    targetProfileId: 'demo_faculty_sharma',
    targetAccountType: 'faculty',
    isDemo: true,
  },
];

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export function formatCommunityPostTitle(title: string, isDemo?: boolean): string {
  if (!isDemo) return title;
  return title.replace(/^Demo(?:\s+(?:Achievement|Group\s+Note|Post))?\s*:\s*/i, '').trim() || title;
}

// Initial counters and facultyVerified are 0/false so demo seed creation passes
// strict create-time security rules on /posts/{postId}.
export const DEMO_COMMUNITY_POSTS: Array<
  Omit<CommunityPostDoc, 'createdAt' | 'updatedAt'>
> = [
  {
    id: 'demo_post_1',
    authorUid: 'demo_senior_meera',
    authorName: 'Demo Senior Meera',
    authorAccountType: 'senior',
    postType: 'discussion',
    topicId: 'placements',
    visibilityScope: 'campus',
    groupId: '',
    groupName: '',
    title: 'Placement Prep Checklist for 3rd Year Students',
    body: 'Focus on core CS fundamentals (OS, DBMS, CN) alongside two solid projects you can explain end-to-end. Check the official KRMU Career Development & Placements portal for campus drive policies.',
    linkUrl: 'https://www.krmangalam.edu.in/placements/',
    teammateKind: '',
    rolesNeeded: '',
    achievementCategory: '',
    facultyVerified: false,
    verifiedByFacultyUid: '',
    verifiedByFacultyName: '',
    sharedFromPostId: '',
    sharedPreview: '',
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    removed: false,
    isDemo: true,
    createdAtIso: daysAgoIso(4),
  },
  {
    id: 'demo_post_2',
    authorUid: 'demo_student_arjun',
    authorName: 'Demo Student Arjun',
    authorAccountType: 'student',
    postType: 'find_teammates',
    topicId: 'tech',
    visibilityScope: 'campus',
    groupId: '',
    groupName: '',
    title: 'Looking for 2 Teammates for Campus Accessibility Hackathon',
    body: 'Building a text-first campus navigation & study schedule helper for the upcoming student hackathon. Looking for one UI designer and one backend developer.',
    linkUrl: '',
    teammateKind: 'hackathon',
    rolesNeeded: 'UI/UX Designer, TypeScript/Backend Developer',
    achievementCategory: '',
    facultyVerified: false,
    verifiedByFacultyUid: '',
    verifiedByFacultyName: '',
    sharedFromPostId: '',
    sharedPreview: '',
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    removed: false,
    isDemo: true,
    createdAtIso: daysAgoIso(2),
  },
  {
    id: 'demo_post_3',
    authorUid: 'demo_student_arjun',
    authorName: 'Demo Student Arjun',
    authorAccountType: 'student',
    postType: 'achievement',
    topicId: 'academics',
    visibilityScope: 'campus',
    groupId: '',
    groupName: '',
    title: 'Open-Source Lab Notes Formatter Project',
    body: 'Built a clean Markdown-to-PDF lab report formatter for SOET practical submissions. Faculty and staff accounts can verify authentic student achievements directly from the post menu.',
    linkUrl: 'https://www.krmangalam.edu.in/schools/school-of-engineering-and-technology/',
    teammateKind: '',
    rolesNeeded: '',
    achievementCategory: 'project',
    facultyVerified: false,
    verifiedByFacultyUid: '',
    verifiedByFacultyName: '',
    sharedFromPostId: '',
    sharedPreview: '',
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    removed: false,
    isDemo: true,
    createdAtIso: daysAgoIso(1),
  },
  {
    id: 'demo_post_4',
    authorUid: 'demo_club_robotics',
    authorName: 'Demo KRMU Robotics & AI Club',
    authorAccountType: 'club',
    postType: 'link',
    topicId: 'campus-life',
    visibilityScope: 'group',
    groupId: 'demo_group_robotics',
    groupName: 'Demo Robotics & Makers Club',
    title: 'Embedded Workshop Reading & Safety Guide',
    body: 'Group reading shared inside the Robotics & Makers Club. Please review the lab rules before signing up for microcontroller bench slots.',
    linkUrl: 'https://www.krmangalam.edu.in/campus-life/',
    teammateKind: '',
    rolesNeeded: '',
    achievementCategory: '',
    facultyVerified: false,
    verifiedByFacultyUid: '',
    verifiedByFacultyName: '',
    sharedFromPostId: '',
    sharedPreview: '',
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    removed: false,
    isDemo: true,
    createdAtIso: hoursAgoIso(5),
  },
];

export const DEMO_COMMUNITY_COMMENTS: Array<Omit<CommunityCommentDoc, 'createdAt'>> = [
  {
    id: 'demo_comment_1',
    postId: 'demo_post_1',
    authorUid: 'demo_faculty_sharma',
    authorName: 'Demo Faculty Dr. R. Sharma',
    authorAccountType: 'faculty',
    body: 'Good summary. Students should also check the official LMS announcements for scheduled mock interview slots.',
    linkUrl: 'https://lms.krmangalam.edu.in',
    removed: false,
    isDemo: true,
    createdAtIso: daysAgoIso(3),
  },
  {
    id: 'demo_comment_2',
    postId: 'demo_post_2',
    authorUid: 'demo_senior_meera',
    authorName: 'Demo Senior Meera',
    authorAccountType: 'senior',
    body: 'Happy to review your problem statement architecture in the CSE Study Circle this weekend.',
    linkUrl: '',
    removed: false,
    isDemo: true,
    createdAtIso: daysAgoIso(1),
  },
];
