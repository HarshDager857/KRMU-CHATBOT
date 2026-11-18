import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BadgeCheck,
  Ban,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Flag,
  GraduationCap,
  Heart,
  Home,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  VolumeX,
} from 'lucide-react';
import {
  COMMUNITY_GUIDELINES_SECTIONS,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SECTION_VISIBILITY,
  OFFICIAL_COMMUNITY_TOPICS,
} from '../data/communityPilot';
import type { UserAccountRecord } from '../types/platform';
import type { StudentLinkDoc, StudentRecordDoc } from '../types/student';
import type {
  CommunityAchievementCategory,
  CommunityAchievementItem,
  CommunityCommentDoc,
  CommunityGroupCategory,
  CommunityGroupDoc,
  CommunityNotificationItem,
  CommunityNotificationSettings,
  CommunityPostDoc,
  CommunityPostType,
  CommunityProfileDoc,
  CommunityReportDoc,
  CommunityReportReason,
  CommunityReportTargetType,
  CommunitySectionVisibility,
  CommunitySnapshot,
  CommunitySubView,
  CommunityTeammateKind,
  CommunityTopicId,
  ProfileSectionVisibilityKey,
  ProfileVisibility,
} from '../types/community';
import { sanitizeHttpUrl } from '../types/community';
import {
  adminCreateFacultyOrClubProfile,
  approveOrDeclineGroupRequest,
  blockCommunityUser,
  createAdminTestNotification,
  createCommunityComment,
  createCommunityGroup,
  createCommunityPost,
  createMyCommunityProfile,
  ensureCommunitySeedData,
  inviteMemberToGroup,
  joinOrRequestCommunityGroup,
  leaveCommunityGroup,
  loadCommentsForPost,
  loadCommunitySnapshot,
  loadUserNotificationsPage,
  markAllCommunityNotificationsRead,
  markCommunityNotificationRead,
  moderatorResolveReport,
  respondToGroupInvite,
  sharePostInPlatform,
  submitCommunityReport,
  toggleCommunityPostLike,
  toggleFollowCommunityProfile,
  toggleMuteCommunityUser,
  unblockCommunityUser,
  updateMyCommunityProfile,
  verifyAchievementByFaculty,
} from '../utils/communityFirebase';
import { isBootstrappedAdminEmail } from '../utils/platformFirebase';
import { UI_TRANSLATIONS, type UiCopy } from '../i18n/translations';
import {
  CommunityReportModal,
  CommunityShareModal,
  CreateGroupModal,
  ProfileDetailModal,
} from './CampusCommunityModals';

type CommunityPrimaryTab = 'feed' | 'people' | 'groups' | 'moderation';

type FeedScope = 'my_feed' | 'all' | 'find_teammates' | 'achievements';

interface CampusCommunityViewProps {
  signedInUser: { uid: string; email: string; displayName: string } | null;
  userAccount: UserAccountRecord | null;
  studentLink: StudentLinkDoc | null;
  studentRecord: StudentRecordDoc | null;
  onOpenStudentLogin: () => void;
  onBackToHub: () => void;
  uiCopy?: UiCopy;
  unreadNotifCount?: number;
  unreadNotifBadge?: string | null;
  externalSubView?: CommunitySubView;
  onExternalSubViewConsumed?: () => void;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^Demo\s+/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'KM';
}

function formatDateShort(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function formatDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const SECTION_LABELS: Array<{
  key: ProfileSectionVisibilityKey;
  label: string;
  hint: string;
}> = [
  { key: 'academic', label: 'Programme & Year', hint: 'Degree, branch, and batch/year' },
  { key: 'bio', label: 'Bio', hint: 'Short text introduction' },
  { key: 'interests', label: 'Interests', hint: 'Academic or club interests' },
  { key: 'skills', label: 'Skills', hint: 'Technical or campus skills' },
  { key: 'achievements', label: 'Achievements', hint: 'Certificates and project links' },
  { key: 'collaborate', label: 'Open to Collaborate', hint: 'Availability for projects/hackathons' },
  { key: 'contact', label: 'Contact Details', hint: 'Hidden by default unless explicitly shared' },
];

export function CampusCommunityView({
  signedInUser,
  userAccount,
  studentLink,
  studentRecord,
  onOpenStudentLogin,
  onBackToHub,
  uiCopy = UI_TRANSLATIONS['en-IN'],
  unreadNotifCount = 0,
  unreadNotifBadge = null,
  externalSubView = null,
  onExternalSubViewConsumed,
}: CampusCommunityViewProps) {
  const cCopy = uiCopy.platform.campusCommunity;
  const isAdmin = Boolean(
    signedInUser &&
      (userAccount?.role === 'admin' || isBootstrappedAdminEmail(signedInUser.email)),
  );
  const isStaffOrAdmin = Boolean(
    isAdmin || (signedInUser && userAccount?.role === 'staff'),
  );
  const canSeeModerationTab = Boolean(
    signedInUser && (isAdmin || userAccount?.role === 'moderator'),
  );
  const isModeratorOrAdmin = Boolean(
    isStaffOrAdmin || (signedInUser && userAccount?.role === 'moderator'),
  );
  const isVerifiedParticipant = Boolean(
    signedInUser && (isModeratorOrAdmin || studentLink !== null),
  );

  const [snapshot, setSnapshot] = useState<CommunitySnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<CommunityPrimaryTab>('feed');
  const [activeSubScreen, setActiveSubScreen] = useState<CommunitySubView>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  // Lazy-loaded paginated Notifications state (20 per page, loaded ONLY when Notifications screen open)
  const [notifItems, setNotifItems] = useState<CommunityNotificationItem[]>([]);
  const [notifCursor, setNotifCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(
    null,
  );
  const [notifHasMore, setNotifHasMore] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifLoadingMore, setNotifLoadingMore] = useState(false);
  const [notifMarkingAll, setNotifMarkingAll] = useState(false);
  const [creatingTestNotif, setCreatingTestNotif] = useState(false);

  const [feedScope, setFeedScope] = useState<FeedScope>('all');
  const [selectedTopic, setSelectedTopic] = useState<CommunityTopicId | 'all'>('all');
  const [showMutedNotice, setShowMutedNotice] = useState(false);

  // Onboarding (Guidelines + 18+ gate) state
  const [onboardingName, setOnboardingName] = useState('');
  const [onboardingProgramme, setOnboardingProgramme] = useState('');
  const [onboardingYear, setOnboardingYear] = useState('');
  const [onboardingAccountType, setOnboardingAccountType] = useState<'student' | 'senior'>(
    'student',
  );
  const [onboardingBio, setOnboardingBio] = useState('');
  const [onboarding18Plus, setOnboarding18Plus] = useState(false);
  const [onboardingGuidelines, setOnboardingGuidelines] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);

  // Post composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [postType, setPostType] = useState<CommunityPostType>('discussion');
  const [postTopic, setPostTopic] = useState<CommunityTopicId>('academics');
  const [postScope, setPostScope] = useState<'campus' | 'group'>('campus');
  const [postGroupId, setPostGroupId] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postLinkUrl, setPostLinkUrl] = useState('');
  const [teammateKind, setTeammateKind] = useState<CommunityTeammateKind>('project');
  const [rolesNeeded, setRolesNeeded] = useState('');
  const [achievementCategory, setAchievementCategory] =
    useState<CommunityAchievementCategory>('project');
  const [postingBusy, setPostingBusy] = useState(false);

  // Expanded comments cache by postId
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({});
  const [commentsByPost, setCommentsByPost] = useState<
    Record<string, CommunityCommentDoc[]>
  >({});
  const [commentDrafts, setCommentDrafts] = useState<
    Record<string, { body: string; linkUrl: string }>
  >({});
  const [commentBusyPostId, setCommentBusyPostId] = useState<string | null>(null);

  // People directory state
  const [peopleSearch, setPeopleSearch] = useState('');
  const [peopleFilter, setPeopleFilter] = useState<
    'all' | 'student' | 'senior' | 'faculty' | 'club' | 'collaborate'
  >('all');
  const [adminCreateOpen, setAdminCreateOpen] = useState(false);
  const [adminNewType, setAdminNewType] = useState<'faculty' | 'club'>('faculty');
  const [adminNewName, setAdminNewName] = useState('');
  const [adminNewSchool, setAdminNewSchool] = useState('');
  const [adminNewTerm, setAdminNewTerm] = useState('');
  const [adminNewBio, setAdminNewBio] = useState('');
  const [adminNewBusy, setAdminNewBusy] = useState(false);

  // Groups state
  const [groupCategoryFilter, setGroupCategoryFilter] = useState<
    CommunityGroupCategory | 'all'
  >('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [inviteTargetUid, setInviteTargetUid] = useState('');

  // Profile editor state
  const [editRealName, setEditRealName] = useState('');
  const [editAccountType, setEditAccountType] = useState<'student' | 'senior'>('student');
  const [editProgramme, setEditProgramme] = useState('');
  const [editYear, setEditYear] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editInterestsText, setEditInterestsText] = useState('');
  const [editSkillsText, setEditSkillsText] = useState('');
  const [editOpenToCollaborate, setEditOpenToCollaborate] = useState(false);
  const [editContactHidden, setEditContactHidden] = useState(true);
  const [editContactNote, setEditContactNote] = useState('');
  const [editVisibility, setEditVisibility] = useState<CommunitySectionVisibility>({
    ...DEFAULT_SECTION_VISIBILITY,
  });
  const [editNotifSettings, setEditNotifSettings] =
    useState<CommunityNotificationSettings>({ ...DEFAULT_NOTIFICATION_SETTINGS });
  const [editAchievements, setEditAchievements] = useState<CommunityAchievementItem[]>([]);
  const [newAchCategory, setNewAchCategory] = useState<'certificate' | 'project'>(
    'project',
  );
  const [newAchTitle, setNewAchTitle] = useState('');
  const [newAchIssuer, setNewAchIssuer] = useState('');
  const [newAchYear, setNewAchYear] = useState('2025');
  const [newAchLink, setNewAchLink] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Modals
  const [viewingProfile, setViewingProfile] = useState<CommunityProfileDoc | null>(null);
  const [sharingPost, setSharingPost] = useState<CommunityPostDoc | null>(null);
  const [reportingTarget, setReportingTarget] = useState<{
    type: CommunityReportTargetType;
    id: string;
    authorUid: string;
    label: string;
  } | null>(null);

  // Moderation resolution draft notes
  const [modNotes, setModNotes] = useState<Record<string, string>>({});

  // Sync onboarding defaults when student info arrives
  useEffect(() => {
    if (!signedInUser) return;
    setOnboardingName((prev) => prev || studentRecord?.name || signedInUser.displayName || '');
    setOnboardingProgramme((prev) => prev || studentRecord?.programme || '');
    setOnboardingYear((prev) => prev || studentRecord?.semester || '');
  }, [signedInUser, studentRecord]);

  const refreshCommunity = useCallback(async () => {
    if (!signedInUser || !isVerifiedParticipant) return;
    setLoading(true);
    setStatusError(null);
    try {
      await ensureCommunitySeedData();
      const data = await loadCommunitySnapshot(signedInUser.uid, isModeratorOrAdmin);
      setSnapshot(data);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Unable to load Campus Community right now.',
      );
    } finally {
      setLoading(false);
    }
  }, [isModeratorOrAdmin, isVerifiedParticipant, signedInUser]);

  useEffect(() => {
    if (isVerifiedParticipant) {
      void refreshCommunity();
    } else {
      setSnapshot(null);
    }
  }, [isVerifiedParticipant, refreshCommunity]);

  const myProfile = useMemo(() => {
    if (!signedInUser || !snapshot) return null;
    return snapshot.profiles.find((p) => p.uid === signedInUser.uid) ?? null;
  }, [signedInUser, snapshot]);

  // Populate editor fields when myProfile loads/changes
  useEffect(() => {
    if (!myProfile) return;
    setEditRealName(myProfile.realName);
    setEditAccountType(myProfile.accountType === 'senior' ? 'senior' : 'student');
    setEditProgramme(myProfile.programme);
    setEditYear(myProfile.year);
    setEditBio(myProfile.bio);
    setEditInterestsText(myProfile.interests.join(', '));
    setEditSkillsText(myProfile.skills.join(', '));
    setEditOpenToCollaborate(myProfile.openToCollaborate);
    setEditContactHidden(myProfile.contactHidden);
    setEditContactNote(myProfile.contactNote);
    setEditVisibility({
      ...DEFAULT_SECTION_VISIBILITY,
      ...(myProfile.sectionVisibility ?? {}),
    });
    setEditNotifSettings({
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...(myProfile.notificationSettings ?? {}),
    });
    setEditAchievements(myProfile.achievements ?? []);
  }, [myProfile]);

  const blockedSet = useMemo(() => {
    const s = new Set<string>();
    if (!snapshot) return s;
    snapshot.blocksByMe.forEach((b) => s.add(b.blockedProfileId));
    snapshot.blocksAgainstMe.forEach((b) => s.add(b.blockerUid));
    return s;
  }, [snapshot]);

  const loadNotificationsInitial = useCallback(async () => {
    if (!signedInUser) return;
    setNotifLoading(true);
    try {
      const page = await loadUserNotificationsPage({
        uid: signedInUser.uid,
        blockedUidSet: blockedSet,
        pageSize: 20,
      });
      setNotifItems(page.items);
      setNotifCursor(page.nextCursor);
      setNotifHasMore(page.hasMore);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to load notifications right now.',
      );
    } finally {
      setNotifLoading(false);
    }
  }, [blockedSet, signedInUser]);

  const loadMoreNotifications = useCallback(async () => {
    if (!signedInUser || !notifHasMore || notifLoadingMore || !notifCursor) return;
    setNotifLoadingMore(true);
    try {
      const page = await loadUserNotificationsPage({
        uid: signedInUser.uid,
        blockedUidSet: blockedSet,
        pageSize: 20,
        cursor: notifCursor,
      });
      setNotifItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const next = page.items.filter((item) => !seen.has(item.id));
        return [...prev, ...next];
      });
      setNotifCursor(page.nextCursor);
      setNotifHasMore(page.hasMore);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to load more notifications.',
      );
    } finally {
      setNotifLoadingMore(false);
    }
  }, [blockedSet, notifCursor, notifHasMore, notifLoadingMore, signedInUser]);

  // Lazy-load notifications ONLY while the Notifications sub-screen is open
  useEffect(() => {
    if (activeSubScreen === 'notifications' && signedInUser && isVerifiedParticipant) {
      void loadNotificationsInitial();
    }
  }, [activeSubScreen, isVerifiedParticipant, loadNotificationsInitial, signedInUser]);

  // Sync external sub-screen requests (e.g. from global top-right Account Menu)
  useEffect(() => {
    if (!externalSubView) return;
    setActiveSubScreen(externalSubView);
    setProfileMenuOpen(false);
    onExternalSubViewConsumed?.();
  }, [externalSubView, onExternalSubViewConsumed]);

  // Fall back from moderation tab if user does not hold moderator/admin role
  useEffect(() => {
    if (activeTab === 'moderation' && !canSeeModerationTab) {
      setActiveTab('feed');
    }
  }, [activeTab, canSeeModerationTab]);

  // Profile dropdown menu outside-click, Escape, arrow-key navigation & focus return
  const closeProfileMenu = useCallback((returnFocus = false) => {
    setProfileMenuOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => profileButtonRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;

    const getMenuItems = (): HTMLButtonElement[] => {
      if (!profileMenuRef.current) return [];
      return Array.from(
        profileMenuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
      );
    };

    // Focus first item when menu opens
    requestAnimationFrame(() => {
      const items = getMenuItems();
      items[0]?.focus();
    });

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(target) &&
        profileButtonRef.current &&
        !profileButtonRef.current.contains(target)
      ) {
        closeProfileMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeProfileMenu(true);
        return;
      }

      const items = getMenuItems();
      if (items.length === 0) return;
      const activeIdx = items.findIndex((el) => el === document.activeElement);

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const nextIdx = activeIdx >= 0 ? (activeIdx + 1) % items.length : 0;
        items[nextIdx]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        const prevIdx =
          activeIdx >= 0 ? (activeIdx - 1 + items.length) % items.length : items.length - 1;
        items[prevIdx]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        items[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        items[items.length - 1]?.focus();
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeProfileMenu, profileMenuOpen]);

  const mutedSet = useMemo(
    () => new Set(myProfile?.mutedUserIds ?? []),
    [myProfile],
  );

  const followingSet = useMemo(() => {
    const s = new Set<string>();
    if (!snapshot || !signedInUser) return s;
    snapshot.follows
      .filter((f) => f.followerUid === signedInUser.uid)
      .forEach((f) => s.add(f.targetProfileId));
    return s;
  }, [signedInUser, snapshot]);

  const myActiveGroupIds = useMemo(() => {
    const s = new Set<string>();
    if (!snapshot || !signedInUser) return s;
    snapshot.memberships
      .filter((m) => m.userId === signedInUser.uid && m.status === 'active')
      .forEach((m) => s.add(m.groupId));
    return s;
  }, [signedInUser, snapshot]);

  const myJoinedGroups = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.groups.filter((g) => myActiveGroupIds.has(g.id));
  }, [myActiveGroupIds, snapshot]);

  const activeMembersByGroup = useMemo(() => {
    const map = new Map<string, Set<string>>();
    if (!snapshot) return map;
    snapshot.memberships
      .filter((m) => m.status === 'active')
      .forEach((m) => {
        if (!map.has(m.groupId)) map.set(m.groupId, new Set());
        map.get(m.groupId)!.add(m.userId);
      });
    return map;
  }, [snapshot]);

  const sharesActiveGroupWith = useCallback(
    (otherUid: string): boolean => {
      for (const gid of myActiveGroupIds) {
        if (activeMembersByGroup.get(gid)?.has(otherUid)) return true;
      }
      return false;
    },
    [activeMembersByGroup, myActiveGroupIds],
  );

  const likedPostIdSet = useMemo(() => {
    const s = new Set<string>();
    if (!snapshot) return s;
    snapshot.myLikes.forEach((l) => s.add(l.postId));
    return s;
  }, [snapshot]);

  const openReportsCount = useMemo(
    () => (snapshot ? snapshot.reports.filter((r) => r.status === 'Open').length : 0),
    [snapshot],
  );

  const canVerifyFaculty = Boolean(
    myProfile?.accountType === 'faculty' || isStaffOrAdmin,
  );

  const profilesById = useMemo(() => {
    const map = new Map<string, CommunityProfileDoc>();
    snapshot?.profiles.forEach((p) => map.set(p.uid, p));
    return map;
  }, [snapshot]);

  const topicsList = useMemo(() => {
    if (snapshot && snapshot.topics.length > 0) return snapshot.topics;
    return OFFICIAL_COMMUNITY_TOPICS;
  }, [snapshot]);

  const topicLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    topicsList.forEach((t) => map.set(t.id, t.label));
    return map;
  }, [topicsList]);

  // Filtered Feed Posts
  const { visiblePosts, hiddenMutedPostsCount } = useMemo(() => {
    if (!snapshot || !signedInUser) {
      return { visiblePosts: [] as CommunityPostDoc[], hiddenMutedPostsCount: 0 };
    }
    let mutedCount = 0;
    const filtered = snapshot.posts.filter((post) => {
      // Group posts are visible only to active members of that group (or moderators)
      if (
        post.visibilityScope === 'group' &&
        post.groupId &&
        !myActiveGroupIds.has(post.groupId) &&
        !isModeratorOrAdmin
      ) {
        return false;
      }

      if (selectedTopic !== 'all' && post.topicId !== selectedTopic) {
        return false;
      }

      if (feedScope === 'find_teammates' && post.postType !== 'find_teammates') {
        return false;
      }
      if (feedScope === 'achievements' && post.postType !== 'achievement') {
        return false;
      }
      if (feedScope === 'my_feed') {
        const isMine = post.authorUid === signedInUser.uid;
        const fromFollowed = followingSet.has(post.authorUid);
        const fromJoinedGroup =
          post.visibilityScope === 'group' && myActiveGroupIds.has(post.groupId);
        if (!isMine && !fromFollowed && !fromJoinedGroup) {
          return false;
        }
      }

      if (mutedSet.has(post.authorUid)) {
        mutedCount += 1;
        return showMutedNotice;
      }
      return true;
    });
    return { visiblePosts: filtered, hiddenMutedPostsCount: mutedCount };
  }, [
    feedScope,
    followingSet,
    isModeratorOrAdmin,
    mutedSet,
    myActiveGroupIds,
    selectedTopic,
    showMutedNotice,
    signedInUser,
    snapshot,
  ]);

  const filteredPeople = useMemo(() => {
    if (!snapshot) return [];
    const q = peopleSearch.trim().toLowerCase();
    return snapshot.profiles.filter((p) => {
      if (peopleFilter === 'collaborate') {
        if (!p.openToCollaborate) return false;
      } else if (peopleFilter !== 'all' && p.accountType !== peopleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.realName.toLowerCase().includes(q) ||
        p.programme.toLowerCase().includes(q) ||
        p.skills.some((s) => s.toLowerCase().includes(q)) ||
        p.interests.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [peopleFilter, peopleSearch, snapshot]);

  const filteredGroups = useMemo(() => {
    if (!snapshot) return [];
    if (groupCategoryFilter === 'all') return snapshot.groups;
    return snapshot.groups.filter((g) => g.category === groupCategoryFilter);
  }, [groupCategoryFilter, snapshot]);

  const selectedGroup = useMemo(
    () => snapshot?.groups.find((g) => g.id === selectedGroupId) ?? null,
    [selectedGroupId, snapshot],
  );

  // Handlers
  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signedInUser) return;
    setStatusError(null);
    if (!onboarding18Plus || !onboardingGuidelines) {
      setStatusError(
        'Please confirm you are 18+ and accept the Community Guidelines to join.',
      );
      return;
    }
    if (!onboardingName.trim() || !onboardingProgramme.trim()) {
      setStatusError('Please enter your real name and programme or school.');
      return;
    }

    setOnboardingBusy(true);
    try {
      await createMyCommunityProfile({
        uid: signedInUser.uid,
        rollNumber: studentLink?.rollNumber || (isStaffOrAdmin ? 'STAFF' : 'VERIFIED'),
        accountType: onboardingAccountType,
        realName: onboardingName.trim(),
        programme: onboardingProgramme.trim(),
        year: onboardingYear.trim() || 'Current Student',
        bio: onboardingBio.trim(),
      });
      setStatusSuccess(
        'Welcome to Campus Community! Your contact details are hidden by default and all profile sections start set to Only me.',
      );
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to create your community profile.',
      );
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signedInUser || !myProfile) return;
    setStatusError(null);
    setStatusSuccess(null);

    if (!postTitle.trim() || !postBody.trim()) {
      setStatusError('Please enter a title and message for your post.');
      return;
    }
    if (postScope === 'group' && !postGroupId) {
      setStatusError('Please choose one of your joined groups.');
      return;
    }

    setPostingBusy(true);
    try {
      sanitizeHttpUrl(postLinkUrl);
      const grp = myJoinedGroups.find((g) => g.id === postGroupId);
      const created = await createCommunityPost({
        authorUid: signedInUser.uid,
        authorName: myProfile.realName,
        authorAccountType: myProfile.accountType,
        postType,
        topicId: postTopic,
        visibilityScope: postScope,
        groupId: grp?.id,
        groupName: grp?.name,
        title: postTitle,
        body: postBody,
        linkUrl: postLinkUrl,
        teammateKind,
        rolesNeeded,
        achievementCategory,
      });
      setSnapshot((prev) =>
        prev ? { ...prev, posts: [created, ...prev.posts] } : prev,
      );
      setPostTitle('');
      setPostBody('');
      setPostLinkUrl('');
      setRolesNeeded('');
      setComposerOpen(false);
      setStatusSuccess('Post published to Campus Community.');
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to publish post.',
      );
    } finally {
      setPostingBusy(false);
    }
  };

  const handleToggleComments = async (postId: string) => {
    const nextOpen = !expandedPostIds[postId];
    setExpandedPostIds((prev) => ({ ...prev, [postId]: nextOpen }));
    if (nextOpen && !commentsByPost[postId]) {
      try {
        const list = await loadCommentsForPost(postId, blockedSet);
        setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : 'Could not load replies.',
        );
      }
    }
  };

  const handleCreateComment = async (post: CommunityPostDoc) => {
    if (!signedInUser || !myProfile) return;
    const draft = commentDrafts[post.id] ?? { body: '', linkUrl: '' };
    if (!draft.body.trim()) return;
    setStatusError(null);
    setCommentBusyPostId(post.id);
    try {
      sanitizeHttpUrl(draft.linkUrl);
      const created = await createCommunityComment({
        post,
        authorUid: signedInUser.uid,
        authorName: myProfile.realName,
        authorAccountType: myProfile.accountType,
        body: draft.body,
        linkUrl: draft.linkUrl,
        postAuthorProfile: profilesById.get(post.authorUid),
      });
      setCommentsByPost((prev) => ({
        ...prev,
        [post.id]: [...(prev[post.id] ?? []), created],
      }));
      setCommentDrafts((prev) => ({
        ...prev,
        [post.id]: { body: '', linkUrl: '' },
      }));
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              posts: prev.posts.map((p) =>
                p.id === post.id ? { ...p, commentsCount: p.commentsCount + 1 } : p,
              ),
            }
          : prev,
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to post reply.',
      );
    } finally {
      setCommentBusyPostId(null);
    }
  };

  const handleToggleLike = async (post: CommunityPostDoc) => {
    if (!signedInUser || !myProfile) return;
    const currentlyLiked = likedPostIdSet.has(post.id);
    try {
      const nextLiked = await toggleCommunityPostLike({
        post,
        userId: signedInUser.uid,
        userName: myProfile.realName,
        currentlyLiked,
        authorProfile: profilesById.get(post.authorUid),
      });
      setSnapshot((prev) => {
        if (!prev) return prev;
        const myLikes = nextLiked
          ? [
              ...prev.myLikes,
              {
                id: `${post.id}__${signedInUser.uid}`,
                postId: post.id,
                userId: signedInUser.uid,
                isDemo: false,
              },
            ]
          : prev.myLikes.filter((l) => l.postId !== post.id);
        const posts = prev.posts.map((p) =>
          p.id === post.id
            ? {
                ...p,
                likesCount: nextLiked
                  ? p.likesCount + 1
                  : Math.max(0, p.likesCount - 1),
              }
            : p,
        );
        return { ...prev, myLikes, posts };
      });
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to update like.');
    }
  };

  const handleVerifyAchievement = async (post: CommunityPostDoc) => {
    if (!signedInUser) return;
    setStatusError(null);
    try {
      const verifierName =
        myProfile?.realName || signedInUser.displayName || 'Faculty Reviewer';
      await verifyAchievementByFaculty({
        post,
        facultyUid: signedInUser.uid,
        facultyName: verifierName,
        facultyEmail: signedInUser.email,
        canWriteModerationLog: isModeratorOrAdmin,
      });
      setStatusSuccess(`Marked "${post.title}" as Verified by faculty.`);
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Could not verify achievement.',
      );
    }
  };

  const handleToggleFollow = async (target: CommunityProfileDoc) => {
    if (!signedInUser || !myProfile) return;
    const currentlyFollowing = followingSet.has(target.uid);
    try {
      await toggleFollowCommunityProfile({
        followerUid: signedInUser.uid,
        followerName: myProfile.realName,
        targetProfile: target,
        currentlyFollowing,
      });
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Could not update follow status.',
      );
    }
  };

  const handleBlockUser = async (targetUid: string, targetName: string) => {
    if (!signedInUser || targetUid === signedInUser.uid) return;
    setStatusError(null);
    try {
      await blockCommunityUser({
        blockerUid: signedInUser.uid,
        targetUid,
        targetName,
      });
      setViewingProfile(null);
      setStatusSuccess(
        `Blocked ${targetName}. You can no longer see or interact with each other.`,
      );
      await refreshCommunity();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not block user.');
    }
  };

  const handleUnblockUser = async (targetUid: string) => {
    if (!signedInUser) return;
    try {
      await unblockCommunityUser({ blockerUid: signedInUser.uid, targetUid });
      setStatusSuccess('User unblocked.');
      await refreshCommunity();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not unblock user.');
    }
  };

  const handleToggleMute = async (targetUid: string, targetName?: string) => {
    if (!myProfile || targetUid === myProfile.uid) return;
    try {
      const next = await toggleMuteCommunityUser({ myProfile, targetUid });
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              profiles: prev.profiles.map((p) =>
                p.uid === myProfile.uid ? { ...p, mutedUserIds: next } : p,
              ),
            }
          : prev,
      );
      const isNowMuted = next.includes(targetUid);
      setStatusSuccess(
        isNowMuted
          ? `Muted ${targetName || 'user'}. Their posts are hidden from your feed.`
          : `Unmuted ${targetName || 'user'}.`,
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not update mute state.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myProfile || !signedInUser) return;
    setStatusError(null);
    setStatusSuccess(null);
    setSavingProfile(true);
    try {
      await updateMyCommunityProfile({
        uid: myProfile.uid,
        accountType: isAdmin ? myProfile.accountType : editAccountType,
        realName: editRealName,
        programme: editProgramme,
        year: editYear,
        bio: editBio,
        interests: editInterestsText.split(','),
        skills: editSkillsText.split(','),
        achievements: editAchievements,
        openToCollaborate: editOpenToCollaborate,
        contactHidden: editContactHidden,
        contactNote: editContactNote,
        sectionVisibility: editVisibility,
        notificationSettings: editNotifSettings,
        mutedUserIds: myProfile.mutedUserIds,
        isAdminCaller: isAdmin,
      });
      setStatusSuccess('Profile & privacy settings saved.');
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to save profile changes.',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAchievement = () => {
    setStatusError(null);
    if (!newAchTitle.trim() || !newAchIssuer.trim()) {
      setStatusError('Please enter both an achievement title and issuer/context.');
      return;
    }
    try {
      const cleanUrl = sanitizeHttpUrl(newAchLink);
      const nextItem: CommunityAchievementItem = {
        id: `ach-${Date.now().toString(36)}`,
        category: newAchCategory,
        title: newAchTitle.trim().slice(0, 120),
        issuerOrContext: newAchIssuer.trim().slice(0, 120),
        linkUrl: cleanUrl,
        year: newAchYear.trim().slice(0, 16),
      };
      setEditAchievements((prev) => [...prev, nextItem].slice(0, 20));
      setNewAchTitle('');
      setNewAchIssuer('');
      setNewAchLink('');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Invalid link URL.');
    }
  };

  const handleSaveNotificationSettings = async (
    nextSettings: CommunityNotificationSettings,
  ) => {
    if (!myProfile) return;
    setEditNotifSettings(nextSettings);
    try {
      await updateMyCommunityProfile({
        uid: myProfile.uid,
        accountType: myProfile.accountType,
        realName: myProfile.realName,
        programme: myProfile.programme,
        year: myProfile.year,
        bio: myProfile.bio,
        interests: myProfile.interests,
        skills: myProfile.skills,
        achievements: myProfile.achievements,
        openToCollaborate: myProfile.openToCollaborate,
        contactHidden: myProfile.contactHidden,
        contactNote: myProfile.contactNote,
        sectionVisibility: myProfile.sectionVisibility,
        notificationSettings: nextSettings,
        mutedUserIds: myProfile.mutedUserIds,
        isAdminCaller: isAdmin,
      });
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Could not update notification settings.',
      );
    }
  };

  const handleAdminCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signedInUser || !isAdmin) return;
    setStatusError(null);
    if (!adminNewName.trim() || !adminNewSchool.trim()) {
      setStatusError('Please enter the account name and school/department.');
      return;
    }
    setAdminNewBusy(true);
    try {
      await adminCreateFacultyOrClubProfile({
        moderatorUid: signedInUser.uid,
        moderatorEmail: signedInUser.email,
        accountType: adminNewType,
        realName: adminNewName,
        departmentOrSchool: adminNewSchool,
        designationOrTerm: adminNewTerm || (adminNewType === 'faculty' ? 'Faculty Member' : 'Official Campus Club'),
        bio: adminNewBio,
        interests: [],
        skills: [],
      });
      setAdminNewName('');
      setAdminNewSchool('');
      setAdminNewTerm('');
      setAdminNewBio('');
      setAdminCreateOpen(false);
      setStatusSuccess(`Official ${adminNewType} account created by Admin.`);
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Could not create official account.',
      );
    } finally {
      setAdminNewBusy(false);
    }
  };

  const handleCreateGroup = async (params: {
    name: string;
    category: CommunityGroupCategory;
    visibility: 'public' | 'private' | 'invite_only';
    description: string;
    rulesText: string;
  }) => {
    if (!signedInUser || !myProfile) return;
    const grp = await createCommunityGroup({
      creatorUid: signedInUser.uid,
      creatorName: myProfile.realName,
      ...params,
    });
    setSelectedGroupId(grp.id);
    setStatusSuccess(`Group "${grp.name}" created.`);
    await refreshCommunity();
  };

  const handleJoinOrRequest = async (group: CommunityGroupDoc) => {
    if (!signedInUser || !myProfile) return;
    setStatusError(null);
    try {
      const result = await joinOrRequestCommunityGroup({
        group,
        userId: signedInUser.uid,
        userName: myProfile.realName,
      });
      setStatusSuccess(
        result === 'active'
          ? `Joined "${group.name}".`
          : `Membership request sent to "${group.name}" admins.`,
      );
      await refreshCommunity();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to join group.');
    }
  };

  const handleInviteToGroup = async (group: CommunityGroupDoc) => {
    if (!signedInUser || !myProfile || !inviteTargetUid || !snapshot) return;
    const target = snapshot.profiles.find((p) => p.uid === inviteTargetUid);
    if (!target) return;
    setStatusError(null);
    try {
      await inviteMemberToGroup({
        group,
        inviterUid: signedInUser.uid,
        inviterName: myProfile.realName,
        targetProfile: target,
      });
      setInviteTargetUid('');
      setStatusSuccess(`Invite sent to ${target.realName}.`);
      await refreshCommunity();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to send group invite.');
    }
  };

  const handleMarkSingleNotificationRead = async (notifId: string) => {
    if (!signedInUser) return;
    setNotifItems((prev) =>
      prev.map((item) => (item.id === notifId ? { ...item, read: true } : item)),
    );
    try {
      await markCommunityNotificationRead(signedInUser.uid, notifId);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to mark notification as read.',
      );
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!signedInUser || notifMarkingAll) return;
    setNotifMarkingAll(true);
    try {
      await markAllCommunityNotificationsRead(signedInUser.uid);
      setNotifItems((prev) => prev.map((item) => ({ ...item, read: true })));
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to mark notifications as read.',
      );
    } finally {
      setNotifMarkingAll(false);
    }
  };

  const handleAdminCreateTestNotification = async () => {
    if (!signedInUser || !isAdmin || creatingTestNotif) return;
    setCreatingTestNotif(true);
    setStatusError(null);
    try {
      await createAdminTestNotification(
        signedInUser.uid,
        myProfile?.realName || signedInUser.displayName || 'Platform Admin',
      );
      setStatusSuccess('Test notification created.');
      await loadNotificationsInitial();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to create test notification.',
      );
    } finally {
      setCreatingTestNotif(false);
    }
  };

  const handleRespondInvite = async (
    groupId: string,
    accept: boolean,
    notifId?: string,
  ) => {
    if (!signedInUser) return;
    try {
      await respondToGroupInvite({ groupId, userId: signedInUser.uid, accept });
      if (notifId) {
        await markCommunityNotificationRead(signedInUser.uid, notifId);
        setNotifItems((prev) =>
          prev.map((item) => (item.id === notifId ? { ...item, read: true } : item)),
        );
      }
      setStatusSuccess(accept ? 'Group invitation accepted.' : 'Group invitation declined.');
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to respond to invitation.',
      );
    }
  };

  const handleModeratorAction = async (
    report: CommunityReportDoc,
    resolutionStatus: 'Resolved' | 'Dismissed',
    removeTargetContent: boolean,
  ) => {
    if (!signedInUser || !isModeratorOrAdmin) return;
    setStatusError(null);
    try {
      await moderatorResolveReport({
        report,
        moderatorUid: signedInUser.uid,
        moderatorEmail: signedInUser.email,
        resolutionStatus,
        resolutionNote: modNotes[report.id] || '',
        removeTargetContent,
      });
      setStatusSuccess(`Report marked ${resolutionStatus}.`);
      await refreshCommunity();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to process moderation action.',
      );
    }
  };

  // -------------------------------------------------------------------------
  // Gate 1: Unverified / Unlinked User Lock Screen
  // -------------------------------------------------------------------------
  if (!isVerifiedParticipant) {
    return (
      <div className="min-h-full bg-slate-50 px-3 py-6 sm:px-6 sm:py-8 dark:bg-slate-950">
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cCopy.backToHub}</span>
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {cCopy.pilotBadge}
            </span>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start gap-3.5 sm:gap-4">
              <span className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                <Users className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              </span>
              <div className="space-y-2 min-w-0">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-krmu-navy dark:text-white">
                  {cCopy.title}
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {cCopy.lockedSubtitle}
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {cCopy.safetyRulesHeading}
                </p>
                <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-300">
                  {cCopy.safetyRules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {cCopy.privacyDefaultHeading}
                </p>
                <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-300">
                  {cCopy.privacyDefaultRules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenStudentLogin}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-krmu-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                <span>{cCopy.verifyCta}</span>
              </button>
              {signedInUser && !studentLink && (
                <span className="text-xs text-amber-800 dark:text-amber-300">
                  Signed in as {signedInUser.email}
                </span>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Gate 2: Loading initial snapshot
  // -------------------------------------------------------------------------
  if (loading && !snapshot) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-50 p-8 dark:bg-slate-950">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <RefreshCw className="mx-auto h-6 w-6 animate-spin text-krmu-navy dark:text-krmu-gold" />
          <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            Loading {cCopy.title}...
          </p>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Gate 3: Sign-up Requires Accepting 18+ Verification & Community Guidelines
  // -------------------------------------------------------------------------
  if (snapshot && !myProfile) {
    return (
      <div className="min-h-full bg-slate-50 px-3 py-6 sm:px-6 sm:py-8 dark:bg-slate-950">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cCopy.backToHub}</span>
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {cCopy.pilotBadge}
            </span>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold text-krmu-navy dark:text-white">
                  {cCopy.joinHeading}
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 break-words">
                  <strong className="font-mono">
                    {studentLink?.rollNumber || userAccount?.role?.toUpperCase()}
                  </strong>{' '}
                  · <strong>{signedInUser?.email}</strong>
                </p>
              </div>
            </div>

            {/* Draft Community Guidelines */}
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-krmu-navy dark:text-krmu-gold">
                  {cCopy.guidelinesHeading}
                </h3>
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  {cCopy.guidelinesMeta}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {COMMUNITY_GUIDELINES_SECTIONS.map((sec) => (
                  <div
                    key={sec.title}
                    className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {sec.title}
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                      {sec.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={(e) => void handleCompleteOnboarding(e)} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onb-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Real Name
                  </label>
                  <input
                    id="onb-name"
                    type="text"
                    required
                    maxLength={120}
                    value={onboardingName}
                    onChange={(e) => setOnboardingName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="onb-type"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Student Standing
                  </label>
                  <select
                    id="onb-type"
                    value={onboardingAccountType}
                    onChange={(e) =>
                      setOnboardingAccountType(e.target.value as 'student' | 'senior')
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="student">Student</option>
                    <option value="senior">Senior / Peer Mentor</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="onb-programme"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Programme / School
                  </label>
                  <input
                    id="onb-programme"
                    type="text"
                    required
                    maxLength={160}
                    value={onboardingProgramme}
                    onChange={(e) => setOnboardingProgramme(e.target.value)}
                    placeholder="e.g., B.Tech. CSE (AI & ML)"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="onb-year"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Year / Batch
                  </label>
                  <input
                    id="onb-year"
                    type="text"
                    required
                    maxLength={60}
                    value={onboardingYear}
                    onChange={(e) => setOnboardingYear(e.target.value)}
                    placeholder="e.g., 2nd Year (2024-28)"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="onb-bio"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Short Bio (optional, private to &ldquo;Only me&rdquo; by default)
                </label>
                <textarea
                  id="onb-bio"
                  rows={2}
                  maxLength={500}
                  value={onboardingBio}
                  onChange={(e) => setOnboardingBio(e.target.value)}
                  placeholder="Share your study interests or hackathon goals..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                {cCopy.privacyDefaultBanner}
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onboarding18Plus}
                    onChange={(e) => setOnboarding18Plus(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-krmu-navy focus:ring-krmu-navy"
                  />
                  <span className="text-slate-700 dark:text-slate-200">
                    {cCopy.confirm18Plus}
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onboardingGuidelines}
                    onChange={(e) => setOnboardingGuidelines(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-krmu-navy focus:ring-krmu-navy"
                  />
                  <span className="text-slate-700 dark:text-slate-200">
                    {cCopy.confirmGuidelines}
                  </span>
                </label>
              </div>

              {statusError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
                  {statusError}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={onboardingBusy || !onboarding18Plus || !onboardingGuidelines}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{onboardingBusy ? cCopy.creatingProfile : cCopy.acceptAndEnter}</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    );
  }

  const hasDemoItems = Boolean(
    snapshot &&
      (snapshot.profiles.some((p) => p.isDemo) ||
        snapshot.groups.some((g) => g.isDemo) ||
        snapshot.posts.some((p) => p.isDemo)),
  );

  // -------------------------------------------------------------------------
  // Main Verified Campus Community Workspace
  // -------------------------------------------------------------------------
  return (
    <div className="min-h-full bg-slate-50 px-3 py-5 sm:px-6 sm:py-6 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Bar & Pilot Label */}
        <header className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                  <span>{cCopy.hubShort}</span>
                </button>
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {cCopy.pilotBadge}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  {cCopy.rulesSummary}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-krmu-navy dark:text-white">
                {cCopy.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {myProfile && (
                <div className="relative">
                  <button
                    ref={profileButtonRef}
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={profileMenuOpen}
                    onClick={() => setProfileMenuOpen((open) => !open)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' && !profileMenuOpen) {
                        e.preventDefault();
                        setProfileMenuOpen(true);
                      }
                    }}
                    className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activeSubScreen !== null || profileMenuOpen
                        ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                        : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-krmu-navy/40 dark:border-slate-800 dark:bg-slate-950 dark:text-white'
                    }`}
                  >
                    <span className="max-w-[160px] truncate">{myProfile.realName}</span>
                    {unreadNotifCount > 0 && unreadNotifBadge && (
                      <span
                        aria-label={`${unreadNotifBadge} unread notifications`}
                        className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums"
                      >
                        {unreadNotifBadge}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        profileMenuOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {profileMenuOpen && (
                    <>
                      {/* Mobile bottom-sheet backdrop */}
                      <div
                        className="fixed inset-0 z-40 bg-slate-950/40 sm:hidden"
                        aria-hidden="true"
                        onClick={() => closeProfileMenu(false)}
                      />
                      <div
                        ref={profileMenuRef}
                        role="menu"
                        aria-label="Community account menu"
                        className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-slate-200 bg-white p-2 pb-4 shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:mt-2 sm:w-64 sm:origin-top-right sm:rounded-xl sm:border sm:p-1.5 sm:shadow-lg dark:border-slate-700 dark:bg-slate-900"
                      >
                        <div className="border-b border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">
                            {myProfile.realName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="tabular-nums">{myProfile.followersCount}</span>{' '}
                            {cCopy.followersLabel}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setActiveSubScreen('profile');
                            closeProfileMenu(false);
                          }}
                          className={`mt-1 flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                            activeSubScreen === 'profile'
                              ? 'bg-krmu-gold-soft/70 font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-200'
                              : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          <UserCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{cCopy.tabs.profile}</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setActiveSubScreen('notifications');
                            closeProfileMenu(false);
                          }}
                          className={`mt-0.5 flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                            unreadNotifCount > 0
                              ? 'bg-amber-50 font-bold text-krmu-navy hover:bg-amber-100/80 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                              : activeSubScreen === 'notifications'
                                ? 'bg-slate-100 font-semibold text-slate-900 dark:bg-slate-800 dark:text-white'
                                : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Bell
                              className={`h-4 w-4 shrink-0 ${
                                unreadNotifCount > 0
                                  ? 'text-krmu-navy dark:text-krmu-gold'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{cCopy.tabs.notifications}</span>
                          </span>
                          {unreadNotifCount > 0 && unreadNotifBadge && (
                            <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                              {unreadNotifBadge}
                            </span>
                          )}
                        </button>

                        <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            closeProfileMenu(false);
                            onBackToHub();
                          }}
                          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Home className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                          <span>{cCopy.backToHubMenu}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => void refreshCommunity()}
                disabled={loading}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{cCopy.refresh}</span>
              </button>
            </div>
          </div>

          {/* Demo Notice */}
          {hasDemoItems && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
              <span>
                <strong>{cCopy.demoContentLabel}</strong> {cCopy.demoContentDesc}
              </span>
            </div>
          )}

          {/* Primary Segmented Navigation (Feed & Topics, People & Clubs, Groups, Moderation for moderator/admin only) */}
          <nav
            aria-label="Campus Community sections"
            className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5 dark:border-slate-800"
          >
            {(
              [
                { id: 'feed', label: cCopy.tabs.feed },
                { id: 'people', label: cCopy.tabs.people },
                { id: 'groups', label: cCopy.tabs.groups },
                ...(canSeeModerationTab
                  ? [
                      {
                        id: 'moderation' as CommunityPrimaryTab,
                        label:
                          openReportsCount > 0
                            ? `${cCopy.tabs.moderation} (${openReportsCount})`
                            : cCopy.tabs.moderation,
                      },
                    ]
                  : []),
              ] as Array<{ id: CommunityPrimaryTab; label: string }>
            ).map((tab) => {
              const isTabActive = activeSubScreen === null && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveSubScreen(null);
                    setActiveTab(tab.id);
                  }}
                  aria-current={isTabActive ? 'page' : undefined}
                  className={
                    isTabActive
                      ? 'min-h-[38px] rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950'
                      : 'min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Feedback Banners */}
        {statusError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <span>{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError(null)}
              className="font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}
        {statusSuccess && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <span>{statusSuccess}</span>
            <button
              type="button"
              onClick={() => setStatusSuccess(null)}
              className="font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* =================================================================
            TAB 1: FEED & TOPICS
           ================================================================= */}
        {activeSubScreen === null && activeTab === 'feed' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Topic Sidebar */}
            <aside className="space-y-4 lg:col-span-4">
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Feed View
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Campus' },
                      { id: 'my_feed', label: 'Following & Groups' },
                      { id: 'find_teammates', label: 'Find Teammates' },
                      { id: 'achievements', label: 'Achievements' },
                    ] as Array<{ id: FeedScope; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFeedScope(item.id)}
                      className={
                        feedScope === item.id
                          ? 'rounded-xl bg-krmu-navy px-2.5 py-2 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950'
                          : 'rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:border-krmu-navy/40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                      }
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Topic Threads
                </h3>
                <div className="mt-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => setSelectedTopic('all')}
                    className={`w-full rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                      selectedTopic === 'all'
                        ? 'bg-krmu-gold-soft/80 font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-200'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    All Topics
                  </button>
                  {topicsList.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setSelectedTopic(topic.id)}
                      className={`w-full rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                        selectedTopic === topic.id
                          ? 'bg-krmu-gold-soft/80 font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-200'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <p className="font-medium">{topic.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {topic.description}
                      </p>
                    </button>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Pilot Format Guardrails
                </p>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                  Text and verified <span className="font-mono">http(s)://</span> links only. Image uploads, file attachments, direct messaging, and relationship status are disabled.
                </p>
              </section>
            </aside>

            {/* Main Feed Column */}
            <div className="space-y-4 lg:col-span-8">
              {/* Composer Bar */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Share an Update, Link, Achievement, or Teammate Call
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Text and HTTPS links only · Moderated under Community Guidelines
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setComposerOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{composerOpen ? 'Hide Composer' : 'New Post'}</span>
                  </button>
                </div>

                {composerOpen && (
                  <form
                    onSubmit={(e) => void handleCreatePost(e)}
                    className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="post-type"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Post Type
                        </label>
                        <select
                          id="post-type"
                          value={postType}
                          onChange={(e) => setPostType(e.target.value as CommunityPostType)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          <option value="discussion">Text Discussion</option>
                          <option value="link">Resource Link</option>
                          <option value="find_teammates">Find Teammates</option>
                          <option value="achievement">Achievement (Cert / Project)</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="post-topic"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Topic Thread
                        </label>
                        <select
                          id="post-topic"
                          value={postTopic}
                          onChange={(e) => setPostTopic(e.target.value as CommunityTopicId)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {topicsList.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="post-audience"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Audience
                        </label>
                        <select
                          id="post-audience"
                          value={postScope === 'campus' ? 'campus' : postGroupId}
                          onChange={(e) => {
                            if (e.target.value === 'campus') {
                              setPostScope('campus');
                              setPostGroupId('');
                            } else {
                              setPostScope('group');
                              setPostGroupId(e.target.value);
                            }
                          }}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          <option value="campus">Campus-wide</option>
                          {myJoinedGroups.map((g) => (
                            <option key={g.id} value={g.id}>
                              Group: {g.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {postType === 'find_teammates' && (
                      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
                        <div>
                          <label
                            htmlFor="teammate-kind"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            Team Activity
                          </label>
                          <select
                            id="teammate-kind"
                            value={teammateKind}
                            onChange={(e) =>
                              setTeammateKind(e.target.value as CommunityTeammateKind)
                            }
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          >
                            <option value="project">Semester / Capstone Project</option>
                            <option value="hackathon">Hackathon Team</option>
                            <option value="study_group">Study Group</option>
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="teammate-roles"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            Roles / Skills Needed
                          </label>
                          <input
                            id="teammate-roles"
                            type="text"
                            maxLength={200}
                            value={rolesNeeded}
                            onChange={(e) => setRolesNeeded(e.target.value)}
                            placeholder="e.g., Frontend React dev, UI/UX, Pitch presenter"
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>
                    )}

                    {postType === 'achievement' && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                        <label
                          htmlFor="ach-category"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Achievement Category (Eligible for &ldquo;Verified by faculty&rdquo; badge)
                        </label>
                        <select
                          id="ach-category"
                          value={achievementCategory}
                          onChange={(e) =>
                            setAchievementCategory(
                              e.target.value as CommunityAchievementCategory,
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <option value="project">Academic / Technical Project</option>
                          <option value="certificate">Verified Course Certificate</option>
                        </select>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="post-title"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Title
                      </label>
                      <input
                        id="post-title"
                        type="text"
                        required
                        maxLength={180}
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        placeholder="Clear headline..."
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="post-body"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Body (Text only)
                      </label>
                      <textarea
                        id="post-body"
                        rows={3}
                        required
                        maxLength={2000}
                        value={postBody}
                        onChange={(e) => setPostBody(e.target.value)}
                        placeholder="Write your question, update, project summary, or call for teammates..."
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="post-link"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Reference Link (optional https:// URL — no file or image uploads)
                      </label>
                      <input
                        id="post-link"
                        type="url"
                        maxLength={500}
                        value={postLinkUrl}
                        onChange={(e) => setPostLinkUrl(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setComposerOpen(false)}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={postingBusy}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{postingBusy ? 'Publishing...' : 'Publish Post'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </section>

              {hiddenMutedPostsCount > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <span>
                    <span className="tabular-nums">{hiddenMutedPostsCount}</span> post(s) from muted accounts hidden.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMutedNotice((v) => !v)}
                    className="font-semibold text-krmu-navy underline dark:text-krmu-gold"
                  >
                    {showMutedNotice ? 'Hide muted posts' : 'Show anyway'}
                  </button>
                </div>
              )}

              {/* Posts List */}
              {visiblePosts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  No posts match your current filter. Try switching to <strong>All Campus</strong> or start a new discussion.
                </div>
              ) : (
                <div className="space-y-4">
                  {visiblePosts.map((post) => {
                    const isOwn = post.authorUid === signedInUser?.uid;
                    const authorProfile = profilesById.get(post.authorUid);
                    const isLiked = likedPostIdSet.has(post.id);
                    const isMuted = mutedSet.has(post.authorUid);
                    const expanded = Boolean(expandedPostIds[post.id]);
                    const loadedComments = commentsByPost[post.id] ?? [];
                    const displayedCommentCount = Math.max(
                      post.commentsCount,
                      loadedComments.length,
                    );
                    const draft = commentDrafts[post.id] ?? { body: '', linkUrl: '' };

                    return (
                      <article
                        key={post.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        {/* Author Header */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-xs font-bold text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                              {getInitials(post.authorName)}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                {authorProfile ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingProfile(authorProfile)}
                                    className="font-semibold text-sm text-slate-900 hover:underline dark:text-white"
                                  >
                                    {post.authorName}
                                  </button>
                                ) : (
                                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                                    {post.authorName}
                                  </span>
                                )}
                                {post.isDemo && (
                                  <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                                    Demo
                                  </span>
                                )}
                                {post.facultyVerified && (
                                  <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-900 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-200">
                                    <BadgeCheck className="h-3 w-3" />
                                    Verified by faculty
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="capitalize">{post.authorAccountType}</span>
                                {' · '}
                                {topicLabelMap.get(post.topicId) ?? post.topicId}
                                {post.visibilityScope === 'group' && post.groupName
                                  ? ` · Group: ${post.groupName}`
                                  : ' · Campus-wide'}
                                {' · '}
                                {formatDateShort(post.createdAtIso)}
                              </p>
                            </div>
                          </div>

                          {/* Safety Controls on Every Post */}
                          {!isOwn && (
                            <div className="flex items-center gap-1 text-[11px]">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleMute(post.authorUid, post.authorName)
                                }
                                title={isMuted ? 'Unmute author' : 'Mute author'}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <VolumeX className="h-3 w-3" />
                                <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleBlockUser(post.authorUid, post.authorName)
                                }
                                title="Block author"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-300 dark:hover:bg-rose-950/40"
                              >
                                <Ban className="h-3 w-3" />
                                <span>Block</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setReportingTarget({
                                    type: 'post',
                                    id: post.id,
                                    authorUid: post.authorUid,
                                    label: post.title,
                                  })
                                }
                                title="Report post"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <Flag className="h-3 w-3" />
                                <span>Report</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Special Callouts for Teammates / Achievements / Shares */}
                        {post.postType === 'find_teammates' && (
                          <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/35 dark:text-sky-200">
                            <span className="font-semibold">
                              Find Teammates ({post.teammateKind.replace('_', ' ') || 'project'}):
                            </span>{' '}
                            {post.rolesNeeded || 'Open collaboration roles'}
                          </div>
                        )}

                        {post.postType === 'achievement' && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                            <span>
                              <strong>
                                {post.achievementCategory === 'certificate'
                                  ? 'Certificate Achievement'
                                  : 'Student Project Achievement'}
                              </strong>
                              {post.facultyVerified && post.verifiedByFacultyName
                                ? ` · Verified by ${post.verifiedByFacultyName}`
                                : ' · Pending optional faculty review'}
                            </span>
                            {canVerifyFaculty && !post.facultyVerified && (
                              <button
                                type="button"
                                onClick={() => void handleVerifyAchievement(post)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                              >
                                <BadgeCheck className="h-3.5 w-3.5" />
                                <span>Mark Verified by Faculty</span>
                              </button>
                            )}
                          </div>
                        )}

                        {post.sharedFromPostId && post.sharedPreview && (
                          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                            Shared from: {post.sharedPreview}
                          </div>
                        )}

                        {/* Post Content */}
                        <h4 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
                          {post.title}
                        </h4>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {post.body}
                        </p>

                        {post.linkUrl && (
                          <a
                            href={post.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-krmu-navy hover:border-krmu-navy/50 dark:border-slate-700 dark:bg-slate-950 dark:text-krmu-gold"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            <span>{formatDomain(post.linkUrl)}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}

                        {/* Engagement Bar */}
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => void handleToggleLike(post)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-medium transition-colors ${
                              isLiked
                                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                            }`}
                          >
                            <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
                            <span className="tabular-nums">{post.likesCount}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleToggleComments(post.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span className="tabular-nums">{displayedCommentCount}</span>
                            <span>Replies</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSharingPost(post)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                            <span className="tabular-nums">{post.sharesCount}</span>
                            <span>Share</span>
                          </button>
                        </div>

                        {/* Comments Drawer */}
                        {expanded && (
                          <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                            {loadedComments.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                No replies yet. Start a respectful discussion below.
                              </p>
                            ) : (
                              <ul className="space-y-2.5">
                                {loadedComments.map((cmt) => {
                                  const isOwnComment =
                                    cmt.authorUid === signedInUser?.uid;
                                  return (
                                    <li
                                      key={cmt.id}
                                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-semibold text-slate-900 dark:text-white">
                                            {cmt.authorName}
                                          </span>
                                          <span className="text-[11px] capitalize text-slate-500">
                                            · {cmt.authorAccountType} · {formatDateShort(cmt.createdAtIso)}
                                          </span>
                                          {cmt.isDemo && (
                                            <span className="rounded border border-amber-300 bg-amber-50 px-1 py-0.2 text-[10px] font-bold uppercase text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                                              Demo
                                            </span>
                                          )}
                                        </div>
                                        {!isOwnComment && (
                                          <div className="flex items-center gap-1 text-[11px]">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleToggleMute(
                                                  cmt.authorUid,
                                                  cmt.authorName,
                                                )
                                              }
                                              className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                                            >
                                              Mute
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleBlockUser(
                                                  cmt.authorUid,
                                                  cmt.authorName,
                                                )
                                              }
                                              className="rounded px-1.5 py-0.5 text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-950/50"
                                            >
                                              Block
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setReportingTarget({
                                                  type: 'comment',
                                                  id: cmt.id,
                                                  authorUid: cmt.authorUid,
                                                  label: cmt.body.slice(0, 60),
                                                })
                                              }
                                              className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                                            >
                                              Report
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                      <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                                        {cmt.body}
                                      </p>
                                      {cmt.linkUrl && (
                                        <a
                                          href={cmt.linkUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-krmu-navy underline dark:text-krmu-gold"
                                        >
                                          <span>{formatDomain(cmt.linkUrl)}</span>
                                          <ExternalLink className="h-3 w-3" />
                                        </a>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}

                            {/* Reply Form */}
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <input
                                type="text"
                                maxLength={800}
                                value={draft.body}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: { ...draft, body: e.target.value },
                                  }))
                                }
                                placeholder="Write a text reply..."
                                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                              />
                              <input
                                type="url"
                                maxLength={500}
                                value={draft.linkUrl}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: { ...draft, linkUrl: e.target.value },
                                  }))
                                }
                                placeholder="Optional https:// link"
                                className="sm:w-48 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                disabled={
                                  commentBusyPostId === post.id || !draft.body.trim()
                                }
                                onClick={() => void handleCreateComment(post)}
                                className="rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                              >
                                {commentBusyPostId === post.id ? 'Sending...' : 'Reply'}
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 2: PEOPLE & CLUBS
           ================================================================= */}
        {activeSubScreen === null && activeTab === 'people' && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Follow Students, Seniors, Faculty &amp; Official Clubs
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Section visibility respects each member&apos;s privacy controls (Everyone / My groups / Only me). Faculty &amp; club accounts are created only by an Admin.
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setAdminCreateOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Admin: Create Faculty / Club</span>
                  </button>
                )}
              </div>

              {/* Admin Create Faculty/Club Panel */}
              {isAdmin && adminCreateOpen && (
                <form
                  onSubmit={(e) => void handleAdminCreateAccount(e)}
                  className="mt-4 space-y-3 rounded-xl border border-krmu-navy/20 bg-slate-50 p-4 dark:border-amber-500/30 dark:bg-slate-950"
                >
                  <p className="text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                    Create Official Faculty or Club Account (Admin Only)
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Account Type
                      </label>
                      <select
                        value={adminNewType}
                        onChange={(e) =>
                          setAdminNewType(e.target.value as 'faculty' | 'club')
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="faculty">Faculty</option>
                        <option value="club">Official Campus Club</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Display Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={adminNewName}
                        onChange={(e) => setAdminNewName(e.target.value)}
                        placeholder={
                          adminNewType === 'faculty'
                            ? 'e.g., Dr. A. Verma'
                            : 'e.g., KRMU Literary Society'
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        School / Department
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={160}
                        value={adminNewSchool}
                        onChange={(e) => setAdminNewSchool(e.target.value)}
                        placeholder="e.g., School of Engineering & Technology"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Designation / Term
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={adminNewTerm}
                        onChange={(e) => setAdminNewTerm(e.target.value)}
                        placeholder="e.g., Associate Professor / Active 2025-26"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Bio / Mandate
                    </label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={adminNewBio}
                      onChange={(e) => setAdminNewBio(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAdminCreateOpen(false)}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={adminNewBusy}
                      className="rounded-xl bg-krmu-navy px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                    >
                      {adminNewBusy ? 'Creating...' : 'Create Official Account'}
                    </button>
                  </div>
                </form>
              )}

              {/* Search & Role Filters */}
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={peopleSearch}
                    onChange={(e) => setPeopleSearch(e.target.value)}
                    placeholder="Search by name, programme, skill, or interest..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-krmu-navy focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'student', label: 'Students' },
                      { id: 'senior', label: 'Seniors' },
                      { id: 'faculty', label: 'Faculty' },
                      { id: 'club', label: 'Clubs' },
                      { id: 'collaborate', label: 'Open to Collaborate' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPeopleFilter(f.id)}
                      className={
                        peopleFilter === f.id
                          ? 'rounded-xl bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950'
                          : 'rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Directory Grid */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredPeople.map((person) => {
                const isSelf = person.uid === signedInUser?.uid;
                const isFollowing = followingSet.has(person.uid);
                const isMuted = mutedSet.has(person.uid);
                const sharedGroup = sharesActiveGroupWith(person.uid);
                const canSeeAcademic =
                  isSelf ||
                  person.sectionVisibility?.academic === 'everyone' ||
                  (person.sectionVisibility?.academic === 'my_groups' && sharedGroup);
                const canSeeCollab =
                  isSelf ||
                  person.sectionVisibility?.collaborate === 'everyone' ||
                  (person.sectionVisibility?.collaborate === 'my_groups' && sharedGroup);

                return (
                  <div
                    key={person.uid}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-xs font-bold text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                            {getInitials(person.realName)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                                {person.realName}
                              </h4>
                              {person.isDemo && (
                                <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                                  Demo
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="capitalize font-medium">{person.accountType}</span>
                              {' · '}
                              <span className="tabular-nums">{person.followersCount}</span> followers
                              {' · '}
                              <span className="tabular-nums">{person.followingCount}</span> following
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setViewingProfile(person)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-krmu-navy/40 dark:border-slate-700 dark:text-slate-200"
                        >
                          View Profile
                        </button>
                      </div>

                      <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        {canSeeAcademic ? (
                          <p>
                            {person.programme} · {person.year}
                          </p>
                        ) : (
                          <p className="inline-flex items-center gap-1 text-slate-400">
                            <Lock className="h-3 w-3" />
                            <span>Programme details private</span>
                          </p>
                        )}
                        {canSeeCollab && person.openToCollaborate && (
                          <p className="font-medium text-emerald-700 dark:text-emerald-300">
                            Open to collaborate
                          </p>
                        )}
                      </div>
                    </div>

                    {!isSelf && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => void handleToggleFollow(person)}
                          className={
                            isFollowing
                              ? 'rounded-xl border border-krmu-navy/30 bg-krmu-gold-soft/75 px-3.5 py-1.5 text-xs font-semibold text-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200'
                              : 'rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950'
                          }
                        >
                          {isFollowing ? 'Following' : 'Follow'}
                        </button>

                        <div className="flex items-center gap-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleMute(person.uid, person.realName)
                            }
                            className="rounded-lg border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                          >
                            {isMuted ? 'Unmute' : 'Mute'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleBlockUser(person.uid, person.realName)
                            }
                            className="rounded-lg border border-slate-200 px-2 py-1 text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-300"
                          >
                            Block
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setReportingTarget({
                                type: 'profile',
                                id: person.uid,
                                authorUid: person.uid,
                                label: person.realName,
                              })
                            }
                            className="rounded-lg border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                          >
                            Report
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 3: GROUPS
           ================================================================= */}
        {activeSubScreen === null && activeTab === 'groups' && snapshot && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                      Campus Groups
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Create or join by course, hobby, club, hostel, or project. Public, private, and invite-only types supported.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCreateGroupOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create Group</span>
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'course', label: 'Course' },
                      { id: 'hobby', label: 'Hobby' },
                      { id: 'club', label: 'Club' },
                      { id: 'hostel', label: 'Hostel' },
                      { id: 'project', label: 'Project' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setGroupCategoryFilter(c.id)}
                      className={
                        groupCategoryFilter === c.id
                          ? 'rounded-xl bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950'
                          : 'rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </section>

              <div className="space-y-3">
                {filteredGroups.map((grp) => {
                  const myMembership = snapshot.memberships.find(
                    (m) => m.groupId === grp.id && m.userId === signedInUser?.uid,
                  );
                  const isSelected = selectedGroup?.id === grp.id;

                  return (
                    <div
                      key={grp.id}
                      className={`rounded-2xl border bg-white p-5 shadow-xs transition-colors dark:bg-slate-900 ${
                        isSelected
                          ? 'border-krmu-navy dark:border-krmu-gold'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                              {grp.name}
                            </h4>
                            {grp.isDemo && (
                              <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                                Demo
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="capitalize">{grp.category}</span>
                            {' · '}
                            <span className="capitalize">
                              {grp.visibility.replace('_', '-')}
                            </span>
                            {' · '}
                            <span className="tabular-nums">{grp.memberCount}</span> members
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedGroupId(grp.id)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 dark:border-slate-700 dark:text-slate-200"
                          >
                            Details &amp; Rules
                          </button>

                          {!myMembership && grp.visibility !== 'invite_only' && (
                            <button
                              type="button"
                              onClick={() => void handleJoinOrRequest(grp)}
                              className="rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                            >
                              {grp.visibility === 'public' ? 'Join Group' : 'Request Join'}
                            </button>
                          )}

                          {!myMembership && grp.visibility === 'invite_only' && (
                            <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                              Invite-only
                            </span>
                          )}

                          {myMembership?.status === 'pending' && (
                            <span className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200">
                              Approval Pending
                            </span>
                          )}

                          {myMembership?.status === 'invited' && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleRespondInvite(grp.id, true)}
                                className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Accept Invite
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRespondInvite(grp.id, false)}
                                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                              >
                                Decline
                              </button>
                            </div>
                          )}

                          {myMembership?.status === 'active' && (
                            <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                              {myMembership.role === 'admin' ? 'Group Admin' : 'Member'}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {grp.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Selected Group Drawer */}
            <aside className="lg:col-span-5">
              {selectedGroup ? (
                (() => {
                  const groupMemberships = snapshot.memberships.filter(
                    (m) => m.groupId === selectedGroup.id,
                  );
                  const activeMembers = groupMemberships.filter(
                    (m) => m.status === 'active',
                  );
                  const pendingRequests = groupMemberships.filter(
                    (m) => m.status === 'pending',
                  );
                  const myMembership = groupMemberships.find(
                    (m) => m.userId === signedInUser?.uid,
                  );
                  const isGroupAdmin =
                    myMembership?.role === 'admin' && myMembership?.status === 'active';

                  const invitableProfiles = snapshot.profiles.filter(
                    (p) =>
                      !p.isDemo &&
                      !groupMemberships.some((m) => m.userId === p.uid),
                  );

                  return (
                    <section className="sticky top-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                            {selectedGroup.name}
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            Created by {selectedGroup.creatorName} ·{' '}
                            <span className="capitalize">
                              {selectedGroup.visibility.replace('_', '-')}
                            </span>
                          </p>
                        </div>
                        {myMembership && myMembership.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              void leaveCommunityGroup({ membership: myMembership }).then(
                                refreshCommunity,
                              )
                            }
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-300"
                          >
                            Leave
                          </button>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                        <p className="font-semibold text-slate-800 dark:text-slate-100">
                          Group Rules
                        </p>
                        <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-300">
                          {selectedGroup.rulesText}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          Active Members &amp; Admins ({activeMembers.length})
                        </p>
                        <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-xs">
                          {activeMembers.map((m) => (
                            <li
                              key={m.id}
                              className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950"
                            >
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {m.userName}
                              </span>
                              <span className="text-[11px] capitalize text-slate-500">
                                {m.role}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Group Admin Controls: Pending Requests & Invites */}
                      {isGroupAdmin && (
                        <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <div>
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              Pending Requests ({pendingRequests.length})
                            </p>
                            {pendingRequests.length === 0 ? (
                              <p className="mt-1 text-[11px] text-slate-500">
                                No pending join requests.
                              </p>
                            ) : (
                              <ul className="mt-2 space-y-1.5 text-xs">
                                {pendingRequests.map((req) => (
                                  <li
                                    key={req.id}
                                    className="flex items-center justify-between rounded-lg border border-slate-200 p-2 dark:border-slate-700"
                                  >
                                    <span>{req.userName}</span>
                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void approveOrDeclineGroupRequest({
                                            membership: req,
                                            approve: true,
                                          }).then(refreshCommunity)
                                        }
                                        className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void approveOrDeclineGroupRequest({
                                            membership: req,
                                            approve: false,
                                          }).then(refreshCommunity)
                                        }
                                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 dark:border-slate-700 dark:text-slate-300"
                                      >
                                        Decline
                                      </button>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                              Invite Verified Member
                            </label>
                            <div className="mt-1.5 flex gap-2">
                              <select
                                value={inviteTargetUid}
                                onChange={(e) => setInviteTargetUid(e.target.value)}
                                className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                              >
                                <option value="">Select member...</option>
                                {invitableProfiles.map((p) => (
                                  <option key={p.uid} value={p.uid}>
                                    {p.realName} ({p.accountType})
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!inviteTargetUid}
                                onClick={() => void handleInviteToGroup(selectedGroup)}
                                className="rounded-xl bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                              >
                                Invite
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </section>
                  );
                })()
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  Select a group &ldquo;Details &amp; Rules&rdquo; button to inspect admins, member lists, rules, and invite/approval controls.
                </div>
              )}
            </aside>
          </div>
        )}

        {/* =================================================================
            SUB-SCREEN: NOTIFICATIONS (In-App Notifications + Notification Settings only)
           ================================================================= */}
        {activeSubScreen === 'notifications' && snapshot && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveSubScreen(null)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to {cCopy.tabs[activeTab]}</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  disabled={creatingTestNotif}
                  onClick={() => void handleAdminCreateTestNotification()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200"
                >
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{creatingTestNotif ? 'Creating...' : cCopy.createTestNotification}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {cCopy.tabs.notifications}
                    </h3>
                  </div>
                  {(unreadNotifCount > 0 || notifItems.some((n) => !n.read)) && (
                    <button
                      type="button"
                      disabled={notifMarkingAll}
                      onClick={() => void handleMarkAllNotificationsRead()}
                      className="text-xs font-semibold text-krmu-navy underline disabled:opacity-50 dark:text-krmu-gold"
                    >
                      {notifMarkingAll ? 'Marking...' : cCopy.markAllRead}
                    </button>
                  )}
                </div>

                {notifLoading ? (
                  <p className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                    Loading notifications...
                  </p>
                ) : notifItems.length === 0 ? (
                  <p className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                    {cCopy.noNotificationsYet}
                  </p>
                ) : (
                  <div className="space-y-3">
                    <ul className="space-y-2.5">
                      {notifItems.map((n) => (
                        <li
                          key={n.id}
                          onClick={() => {
                            if (!n.read) {
                              void handleMarkSingleNotificationRead(n.id);
                            }
                          }}
                          className={`rounded-xl border p-3.5 text-xs transition-colors ${
                            n.read
                              ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                              : 'cursor-pointer border-krmu-navy/30 border-l-4 border-l-krmu-gold bg-krmu-gold-soft/40 dark:border-amber-500/35 dark:border-l-krmu-gold dark:bg-amber-500/10'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              {!n.read && (
                                <span
                                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-600"
                                  aria-label="Unread notification"
                                />
                              )}
                              <div>
                                <p className="font-medium text-slate-900 dark:text-white">
                                  {n.text}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  {n.type.replace(/_/g, ' ')} · {formatDateShort(n.createdAtIso)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {n.type === 'group_invite' &&
                                !myActiveGroupIds.has(n.targetId) && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void handleRespondInvite(n.targetId, true, n.id);
                                      }}
                                      className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void handleRespondInvite(n.targetId, false, n.id);
                                      }}
                                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 dark:border-slate-700 dark:text-slate-300"
                                    >
                                      Decline
                                    </button>
                                  </>
                                )}
                              {!n.read && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleMarkSingleNotificationRead(n.id);
                                  }}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                >
                                  Mark read
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {notifHasMore && (
                      <div className="pt-1 text-center">
                        <button
                          type="button"
                          disabled={notifLoadingMore}
                          onClick={() => void loadMoreNotifications()}
                          className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {notifLoadingMore ? 'Loading...' : cCopy.loadMore}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Notification Settings */}
              <div className="space-y-4 lg:col-span-5">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Notification Settings
                  </h3>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {(
                      [
                        { key: 'likes', label: 'Post likes' },
                        { key: 'replies', label: 'Replies to my posts' },
                        { key: 'follows', label: 'New followers' },
                        { key: 'groupInvites', label: 'Group invitations' },
                      ] as Array<{
                        key: keyof CommunityNotificationSettings;
                        label: string;
                      }>
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 cursor-pointer dark:border-slate-800 dark:bg-slate-950"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {item.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={editNotifSettings[item.key]}
                          onChange={(e) => {
                            const next = {
                              ...editNotifSettings,
                              [item.key]: e.target.checked,
                            };
                            void handleSaveNotificationSettings(next);
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-krmu-navy"
                        />
                      </label>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            SUB-SCREEN: MY PROFILE & PRIVACY (+ Safety and blocking)
           ================================================================= */}
        {activeSubScreen === 'profile' && myProfile && snapshot && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveSubScreen(null)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to {cCopy.tabs[activeTab]}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="grid grid-cols-1 gap-5 lg:grid-cols-12"
            >
              {/* Left Column: Profile Fields & Achievements */}
              <div className="space-y-4 lg:col-span-7">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Edit My Profile
                  </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Roll number: <span className="font-mono font-semibold">{myProfile.rollNumber}</span> · Account type:{' '}
                  <span className="capitalize font-semibold">{myProfile.accountType}</span>
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      Real Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={editRealName}
                      onChange={(e) => setEditRealName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  {(myProfile.accountType === 'student' ||
                    myProfile.accountType === 'senior') && (
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-200">
                        Standing
                      </label>
                      <select
                        value={editAccountType}
                        onChange={(e) =>
                          setEditAccountType(e.target.value as 'student' | 'senior')
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="student">Student</option>
                        <option value="senior">Senior / Peer Mentor</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      Programme / School
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={editProgramme}
                      onChange={(e) => setEditProgramme(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      Year / Batch
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={editYear}
                      onChange={(e) => setEditYear(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="mt-3 space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      Bio (Text only)
                    </label>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-200">
                        Interests (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={editInterestsText}
                        onChange={(e) => setEditInterestsText(e.target.value)}
                        placeholder="AI, Debate, Entrepreneurship"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-200">
                        Skills (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={editSkillsText}
                        onChange={(e) => setEditSkillsText(e.target.value)}
                        placeholder="Python, UI Design, Public Speaking"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 cursor-pointer dark:border-slate-800 dark:bg-slate-950">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Open to collaborate
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Signal interest in projects, hackathons, and study groups
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={editOpenToCollaborate}
                      onChange={(e) => setEditOpenToCollaborate(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-krmu-navy"
                    />
                  </label>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                    <label className="flex items-center justify-between cursor-pointer">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Hide contact details (default ON)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Keep contact information hidden regardless of other settings
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={editContactHidden}
                        onChange={(e) => setEditContactHidden(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-krmu-navy"
                      />
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      disabled={editContactHidden}
                      value={editContactNote}
                      onChange={(e) => setEditContactNote(e.target.value)}
                      placeholder={
                        editContactHidden
                          ? 'Contact note hidden'
                          : 'Optional campus email / club room handle (no phone numbers recommended)'
                      }
                      className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              </section>

              {/* Achievements Builder (Text + Link) */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Certificates &amp; Projects (Text + Link)
                  </h3>
                </div>

                {editAchievements.length > 0 && (
                  <ul className="mt-3 space-y-2 text-xs">
                    {editAchievements.map((ach) => (
                      <li
                        key={ach.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {ach.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {ach.category} · {ach.issuerOrContext} {ach.year ? `· ${ach.year}` : ''}
                          </p>
                          {ach.linkUrl && (
                            <p className="mt-0.5 text-[11px] text-krmu-navy dark:text-krmu-gold">
                              {ach.linkUrl}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditAchievements((prev) =>
                              prev.filter((item) => item.id !== ach.id),
                            )
                          }
                          className="rounded-lg p-1 text-rose-700 hover:bg-rose-50 dark:text-rose-300"
                          aria-label={`Remove ${ach.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                  <select
                    value={newAchCategory}
                    onChange={(e) =>
                      setNewAchCategory(e.target.value as 'certificate' | 'project')
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="project">Project</option>
                    <option value="certificate">Certificate</option>
                  </select>
                  <input
                    type="text"
                    maxLength={16}
                    value={newAchYear}
                    onChange={(e) => setNewAchYear(e.target.value)}
                    placeholder="Year (e.g., 2025)"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={newAchTitle}
                    onChange={(e) => setNewAchTitle(e.target.value)}
                    placeholder="Title (e.g., Smart Campus Accessibility App)"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={newAchIssuer}
                    onChange={(e) => setNewAchIssuer(e.target.value)}
                    placeholder="Issuer / Hackathon / Course"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={newAchLink}
                    onChange={(e) => setNewAchLink(e.target.value)}
                    placeholder="Optional https:// link"
                    className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddAchievement}
                  className="mt-2.5 inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Achievement to Profile</span>
                </button>
              </section>
            </div>

            {/* Right Column: Per-Section Visibility Controls */}
            <aside className="space-y-4 lg:col-span-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Per-Section Privacy Controls
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Every section defaults to <strong>Only me</strong> (most private). Choose who can see each section.
                </p>

                <div className="mt-4 space-y-3 text-xs">
                  {SECTION_LABELS.map((sec) => (
                    <div
                      key={sec.key}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {sec.label}
                          </p>
                          <p className="text-[11px] text-slate-500">{sec.hint}</p>
                        </div>
                        <select
                          aria-label={`Visibility for ${sec.label}`}
                          value={editVisibility[sec.key]}
                          onChange={(e) =>
                            setEditVisibility((prev) => ({
                              ...prev,
                              [sec.key]: e.target.value as ProfileVisibility,
                            }))
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="only_me">Only me</option>
                          <option value="my_groups">My groups</option>
                          <option value="everyone">Everyone</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-krmu-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <Check className="h-4 w-4" />
                    <span>{savingProfile ? 'Saving...' : 'Save Profile & Privacy'}</span>
                  </button>
                  <p className="text-center text-[11px] text-slate-500">
                    Pilot rule: No direct messages, no file uploads, no relationship status.
                  </p>
                </div>
              </section>

              {/* Safety and blocking (Blocked & Muted Accounts) */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Ban className="h-4 w-4 text-rose-700 dark:text-rose-400" />
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {cCopy.safetyAndBlocking}
                  </h3>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Blocked users cannot see or interact with each other anywhere in Campus Community.
                </p>

                <div className="mt-3 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      Blocked ({snapshot.blocksByMe.length})
                    </p>
                    {snapshot.blocksByMe.length === 0 ? (
                      <p className="mt-1 text-slate-500">No blocked users.</p>
                    ) : (
                      <ul className="mt-1.5 space-y-1.5">
                        {snapshot.blocksByMe.map((b) => (
                          <li
                            key={b.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
                          >
                            <span>{b.blockedName}</span>
                            <button
                              type="button"
                              onClick={() => void handleUnblockUser(b.blockedProfileId)}
                              className="font-semibold text-krmu-navy underline dark:text-krmu-gold"
                            >
                              Unblock
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      Muted ({myProfile.mutedUserIds.length})
                    </p>
                    {myProfile.mutedUserIds.length === 0 ? (
                      <p className="mt-1 text-slate-500">No muted users.</p>
                    ) : (
                      <ul className="mt-1.5 space-y-1.5">
                        {myProfile.mutedUserIds.map((uid) => {
                          const prof = profilesById.get(uid);
                          return (
                            <li
                              key={uid}
                              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
                            >
                              <span>{prof?.realName || uid}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleMute(uid, prof?.realName)
                                }
                                className="font-semibold text-krmu-navy underline dark:text-krmu-gold"
                              >
                                Unmute
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            </aside>
          </form>
          </div>
        )}

        {/* =================================================================
            TAB 4: MODERATION QUEUE & LOG (Moderators & Admin only)
           ================================================================= */}
        {activeSubScreen === null && activeTab === 'moderation' && canSeeModerationTab && snapshot && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-700 dark:text-rose-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Safety Reports Queue ({snapshot.reports.length})
                </h3>
              </div>

              {snapshot.reports.length === 0 ? (
                <p className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  No reports filed yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {snapshot.reports.map((rpt) => (
                    <div
                      key={rpt.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {rpt.targetType.toUpperCase()} · {rpt.reason.replace(/_/g, ' ')}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            rpt.status === 'Open'
                              ? 'bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200'
                              : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200'
                          }`}
                        >
                          {rpt.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Target ID: <span className="font-mono">{rpt.targetId}</span> · Author:{' '}
                        <span className="font-mono">{rpt.targetAuthorUid}</span> ·{' '}
                        {formatDateShort(rpt.createdAtIso)}
                      </p>
                      {rpt.details && (
                        <p className="mt-2 text-slate-700 dark:text-slate-300">
                          {rpt.details}
                        </p>
                      )}

                      {rpt.status === 'Open' ? (
                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                          <input
                            type="text"
                            maxLength={400}
                            value={modNotes[rpt.id] ?? ''}
                            onChange={(e) =>
                              setModNotes((prev) => ({
                                ...prev,
                                [rpt.id]: e.target.value,
                              }))
                            }
                            placeholder="Moderator resolution note..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                          />
                          <div className="flex flex-wrap gap-2">
                            {(rpt.targetType === 'post' ||
                              rpt.targetType === 'comment') && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleModeratorAction(rpt, 'Resolved', true)
                                }
                                className="rounded-lg bg-rose-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-800"
                              >
                                Resolve &amp; Remove {rpt.targetType}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void handleModeratorAction(rpt, 'Resolved', false)
                              }
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                            >
                              Resolve (Keep Content)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleModeratorAction(rpt, 'Dismissed', false)
                              }
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ) : (
                        rpt.resolutionNote && (
                          <p className="mt-2 text-[11px] text-slate-500">
                            Resolution: {rpt.resolutionNote}
                          </p>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Immutable Moderation Log */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Immutable Moderation Log
                </h3>
              </div>
              {snapshot.moderationLog.length === 0 ? (
                <p className="text-xs text-slate-500">No moderation entries recorded yet.</p>
              ) : (
                <ul className="max-h-[480px] space-y-2 overflow-y-auto text-xs">
                  {snapshot.moderationLog.map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {entry.action.replace(/_/g, ' ')}
                      </p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                        {entry.note}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        By {entry.moderatorEmail || entry.moderatorUid} ·{' '}
                        {formatDateShort(entry.createdAtIso)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Modals */}
      {viewingProfile && signedInUser && (
        <ProfileDetailModal
          profile={viewingProfile}
          viewerUid={signedInUser.uid}
          sharesActiveGroup={sharesActiveGroupWith(viewingProfile.uid)}
          isFollowing={followingSet.has(viewingProfile.uid)}
          isMuted={mutedSet.has(viewingProfile.uid)}
          onClose={() => setViewingProfile(null)}
          onToggleFollow={() => void handleToggleFollow(viewingProfile)}
          onToggleMute={() =>
            void handleToggleMute(viewingProfile.uid, viewingProfile.realName)
          }
          onBlock={() =>
            void handleBlockUser(viewingProfile.uid, viewingProfile.realName)
          }
          onReport={() => {
            const p = viewingProfile;
            setViewingProfile(null);
            setReportingTarget({
              type: 'profile',
              id: p.uid,
              authorUid: p.uid,
              label: p.realName,
            });
          }}
        />
      )}

      {sharingPost && signedInUser && myProfile && (
        <CommunityShareModal
          post={sharingPost}
          joinedGroups={myJoinedGroups}
          onClose={() => setSharingPost(null)}
          onShare={async (params) => {
            await sharePostInPlatform({
              sourcePost: sharingPost,
              authorUid: signedInUser.uid,
              authorName: myProfile.realName,
              authorAccountType: myProfile.accountType,
              ...params,
            });
            setStatusSuccess('Shared inside Campus Community.');
            await refreshCommunity();
          }}
        />
      )}

      {reportingTarget && signedInUser && (
        <CommunityReportModal
          target={reportingTarget}
          onClose={() => setReportingTarget(null)}
          onSubmit={async (reason: CommunityReportReason, details: string) => {
            await submitCommunityReport({
              reporterUid: signedInUser.uid,
              targetType: reportingTarget.type,
              targetId: reportingTarget.id,
              targetAuthorUid: reportingTarget.authorUid,
              reason,
              details,
            });
            setStatusSuccess(
              'Report submitted to campus moderators. You can also Block or Mute this user anytime.',
            );
            await refreshCommunity();
          }}
        />
      )}

      {createGroupOpen && (
        <CreateGroupModal
          onClose={() => setCreateGroupOpen(false)}
          onCreate={handleCreateGroup}
        />
      )}
    </div>
  );
}
