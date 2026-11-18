export type CommunityAccountType = 'student' | 'senior' | 'faculty' | 'club';

export type ProfileVisibility = 'everyone' | 'my_groups' | 'only_me';

export type ProfileSectionVisibilityKey =
  | 'academic'
  | 'bio'
  | 'interests'
  | 'skills'
  | 'achievements'
  | 'collaborate'
  | 'contact';

export type CommunitySectionVisibility = Record<
  ProfileSectionVisibilityKey,
  ProfileVisibility
>;

export interface CommunityNotificationSettings {
  likes: boolean;
  replies: boolean;
  follows: boolean;
  groupInvites: boolean;
}

export interface CommunityAchievementItem {
  id: string;
  category: 'certificate' | 'project';
  title: string;
  issuerOrContext: string;
  linkUrl: string;
  year: string;
}

export interface CommunityProfileDoc {
  uid: string;
  rollNumber: string;
  accountType: CommunityAccountType;
  realName: string;
  programme: string;
  year: string;
  bio: string;
  interests: string[];
  skills: string[];
  achievements: CommunityAchievementItem[];
  openToCollaborate: boolean;
  contactHidden: boolean;
  contactNote: string;
  sectionVisibility: CommunitySectionVisibility;
  notificationSettings: CommunityNotificationSettings;
  mutedUserIds: string[];
  followersCount: number;
  followingCount: number;
  age18PlusVerified: boolean;
  guidelinesAccepted: boolean;
  guidelinesAcceptedAtIso: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CommunityGroupCategory =
  | 'course'
  | 'hobby'
  | 'club'
  | 'hostel'
  | 'project';

export type CommunityGroupVisibility = 'public' | 'private' | 'invite_only';

export interface CommunityGroupDoc {
  id: string;
  name: string;
  category: CommunityGroupCategory;
  visibility: CommunityGroupVisibility;
  description: string;
  rulesText: string;
  creatorUid: string;
  creatorName: string;
  memberCount: number;
  isDemo: boolean;
  createdAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CommunityMembershipRole = 'admin' | 'member';
export type CommunityMembershipStatus = 'active' | 'invited' | 'pending';

export interface CommunityMembershipDoc {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  role: CommunityMembershipRole;
  status: CommunityMembershipStatus;
  invitedByUid: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityFollowDoc {
  id: string;
  followerUid: string;
  targetProfileId: string;
  targetAccountType: CommunityAccountType;
  isDemo: boolean;
  createdAt?: unknown;
}

export type CommunityTopicId =
  | 'academics'
  | 'placements'
  | 'tech'
  | 'careers'
  | 'campus-life'
  | 'well-being';

export type CommunityPostType =
  | 'discussion'
  | 'link'
  | 'find_teammates'
  | 'achievement';

export type CommunityTeammateKind = '' | 'project' | 'hackathon' | 'study_group';
export type CommunityAchievementCategory = '' | 'certificate' | 'project';

export interface CommunityPostDoc {
  id: string;
  authorUid: string;
  authorName: string;
  authorAccountType: CommunityAccountType;
  postType: CommunityPostType;
  topicId: CommunityTopicId;
  visibilityScope: 'campus' | 'group';
  groupId: string;
  groupName: string;
  title: string;
  body: string;
  linkUrl: string;
  teammateKind: CommunityTeammateKind;
  rolesNeeded: string;
  achievementCategory: CommunityAchievementCategory;
  facultyVerified: boolean;
  verifiedByFacultyUid: string;
  verifiedByFacultyName: string;
  sharedFromPostId: string;
  sharedPreview: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  removed: boolean;
  isDemo: boolean;
  createdAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityCommentDoc {
  id: string;
  postId: string;
  authorUid: string;
  authorName: string;
  authorAccountType: CommunityAccountType;
  body: string;
  linkUrl: string;
  removed: boolean;
  isDemo: boolean;
  createdAtIso: string;
  createdAt?: unknown;
}

export interface CommunityLikeDoc {
  id: string;
  postId: string;
  userId: string;
  isDemo: boolean;
  createdAt?: unknown;
}

export interface CommunityTopicDoc {
  id: CommunityTopicId;
  label: string;
  description: string;
  active: boolean;
  updatedAt?: unknown;
}

export type CommunityNotificationType =
  | 'like'
  | 'reply'
  | 'follow'
  | 'group_invite'
  | 'faculty_verification';

export type CommunitySubView = 'profile' | 'notifications' | null;

export interface CommunityNotificationDoc {
  type: CommunityNotificationType;
  actorUid: string;
  actorName: string;
  targetType: string;
  targetId: string;
  text: string;
  read: boolean;
  createdAt?: unknown;
}

export interface CommunityNotificationItem extends CommunityNotificationDoc {
  id: string;
  createdAtIso: string;
}

export interface CommunityBlockDoc {
  id: string;
  blockerUid: string;
  blockedProfileId: string;
  blockedName: string;
  createdAtIso: string;
  createdAt?: unknown;
}

export type CommunityReportTargetType = 'post' | 'comment' | 'profile';

export type CommunityReportReason =
  | 'harassment'
  | 'hate_speech'
  | 'bullying'
  | 'explicit_content'
  | 'spam'
  | 'private_info_doxxing'
  | 'impersonation'
  | 'other';

export type CommunityReportStatus = 'Open' | 'Resolved' | 'Dismissed';

export interface CommunityReportDoc {
  id: string;
  reporterUid: string;
  targetType: CommunityReportTargetType;
  targetId: string;
  targetAuthorUid: string;
  reason: CommunityReportReason;
  details: string;
  status: CommunityReportStatus;
  resolutionNote: string;
  resolvedByUid: string;
  createdAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CommunityModerationAction =
  | 'remove_post'
  | 'remove_comment'
  | 'resolve_report'
  | 'dismiss_report'
  | 'verify_faculty_achievement'
  | 'create_faculty_club_account';

export interface CommunityModerationLogDoc {
  id: string;
  moderatorUid: string;
  moderatorEmail: string;
  action: CommunityModerationAction;
  targetType: 'post' | 'comment' | 'profile' | 'report';
  targetId: string;
  note: string;
  createdAtIso: string;
  createdAt?: unknown;
}

export interface CommunitySnapshot {
  profiles: CommunityProfileDoc[];
  groups: CommunityGroupDoc[];
  memberships: CommunityMembershipDoc[];
  follows: CommunityFollowDoc[];
  posts: CommunityPostDoc[];
  myLikes: CommunityLikeDoc[];
  topics: CommunityTopicDoc[];
  blocksByMe: CommunityBlockDoc[];
  blocksAgainstMe: CommunityBlockDoc[];
  reports: CommunityReportDoc[];
  moderationLog: CommunityModerationLogDoc[];
}

export function isValidCommunityId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

/**
 * Allows only empty string or an http(s) URL up to 500 characters with no whitespace.
 * Rejects javascript:, data:, file:, etc.
 */
export function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500 || /\s/.test(trimmed)) {
    throw new Error('Links must be a valid http:// or https:// URL without spaces (max 500 characters).');
  }
  if (!/^https?:\/\/[^\s]+$/i.test(trimmed)) {
    throw new Error('Only http:// or https:// links are allowed.');
  }
  return trimmed;
}
