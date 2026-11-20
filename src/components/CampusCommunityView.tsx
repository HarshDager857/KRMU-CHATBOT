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
  GraduationCap,
  Heart,
  Home,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  COMMUNITY_GUIDELINES_SECTIONS,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SECTION_VISIBILITY,
  OFFICIAL_COMMUNITY_TOPICS,
  formatCommunityPostTitle,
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
  CommunityGuidelinesModal,
  CommunityReportModal,
  CommunityShareModal,
  ConfirmBlockModal,
  CreateGroupModal,
  GroupDetailModal,
  PostComposerModal,
  ProfileDetailModal,
} from './CampusCommunityModals';
import {
  CardActionMenu,
  DirectoryGridSkeleton,
  ExpandablePostBody,
  FEED_TOPIC_ORDER,
  FeedSkeletonList,
  formatRelativeTime,
  resolveCommunityItemDateIso,
  type CardActionMenuItem,
} from './CampusCommunityHelpers';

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
  const [feedVisibleCount, setFeedVisibleCount] = useState(10);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState<boolean>(() => {
    try {
      return (
        window.localStorage.getItem('krmu_community_demo_banner_dismissed_v1') === '1'
      );
    } catch {
      return false;
    }
  });
  const [pilotRulesOpen, setPilotRulesOpen] = useState(false);
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [topicMenuOpen, setTopicMenuOpen] = useState(false);
  const pilotChipRef = useRef<HTMLButtonElement | null>(null);
  const pilotPopoverRef = useRef<HTMLDivElement | null>(null);
  const topicMenuWrapRef = useRef<HTMLDivElement | null>(null);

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
  const [newAchYear, setNewAchYear] = useState(String(new Date().getFullYear()));
  const [newAchLink, setNewAchLink] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Modals
  const [viewingProfile, setViewingProfile] = useState<CommunityProfileDoc | null>(null);
  const [sharingPost, setSharingPost] = useState<CommunityPostDoc | null>(null);
  const [blockConfirmTarget, setBlockConfirmTarget] = useState<{
    uid: string;
    name: string;
  } | null>(null);
  const [blockingBusy, setBlockingBusy] = useState(false);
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

  // Reset pagination count when feed filters change
  useEffect(() => {
    setFeedVisibleCount(10);
  }, [feedScope, selectedTopic]);

  // Pilot rules popover outside-click & Escape
  useEffect(() => {
    if (!pilotRulesOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        pilotPopoverRef.current &&
        !pilotPopoverRef.current.contains(target) &&
        pilotChipRef.current &&
        !pilotChipRef.current.contains(target)
      ) {
        setPilotRulesOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPilotRulesOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pilotRulesOpen]);

  // Topic dropdown outside-click & Escape
  useEffect(() => {
    if (!topicMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (topicMenuWrapRef.current && !topicMenuWrapRef.current.contains(e.target as Node)) {
        setTopicMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTopicMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [topicMenuOpen]);

  const dismissDemoBanner = () => {
    setDemoBannerDismissed(true);
    try {
      window.localStorage.setItem('krmu_community_demo_banner_dismissed_v1', '1');
    } catch {
      // ignore storage errors
    }
  };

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
    const raw =
      snapshot && snapshot.topics.length > 0 ? snapshot.topics : OFFICIAL_COMMUNITY_TOPICS;
    const orderIdx = new Map<string, number>(
      FEED_TOPIC_ORDER.map((id, idx) => [id, idx]),
    );
    return [...raw].sort(
      (a, b) => (orderIdx.get(a.id) ?? 99) - (orderIdx.get(b.id) ?? 99),
    );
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

  const requestBlockUser = (targetUid: string, targetName: string) => {
    if (!signedInUser || targetUid === signedInUser.uid) return;
    setBlockConfirmTarget({ uid: targetUid, name: targetName });
  };

  const handleConfirmBlockUser = async () => {
    if (!signedInUser || !blockConfirmTarget) return;
    const { uid: targetUid, name: targetName } = blockConfirmTarget;
    if (targetUid === signedInUser.uid) return;
    setStatusError(null);
    setBlockingBusy(true);
    try {
      await blockCommunityUser({
        blockerUid: signedInUser.uid,
        targetUid,
        targetName,
      });
      setBlockConfirmTarget(null);
      setViewingProfile(null);
      setStatusSuccess(
        `Blocked ${targetName}. You can no longer see or interact with each other.`,
      );
      await refreshCommunity();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not block user.');
    } finally {
      setBlockingBusy(false);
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
  // Initial load falls through to workspace shell with clean skeleton loaders
  // -------------------------------------------------------------------------
  const isInitialLoading = loading && !snapshot;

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
  const displayedPosts = visiblePosts.slice(0, feedVisibleCount);
  const hasMorePosts = visiblePosts.length > feedVisibleCount;
  const activeTopicLabel =
    selectedTopic === 'all'
      ? 'All topics'
      : topicLabelMap.get(selectedTopic) ?? 'Topic';

  const getPostTypeTag = (
    post: CommunityPostDoc,
  ): { label: string; className: string } | null => {
    if (post.postType === 'achievement') {
      return {
        label: 'Achievement',
        className:
          'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200',
      };
    }
    if (post.postType === 'find_teammates') {
      return {
        label: 'Find teammates',
        className:
          'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700/70 dark:bg-sky-950/60 dark:text-sky-200',
      };
    }
    if (post.visibilityScope === 'group') {
      return {
        label: 'Group note',
        className:
          'border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-700/70 dark:bg-indigo-950/60 dark:text-indigo-200',
      };
    }
    if (post.postType === 'link') {
      return {
        label: 'Link',
        className:
          'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
      };
    }
    return null;
  };

  return (
    <div className="min-h-full bg-slate-50 dark:bg-slate-950">
      {/* Compact Single-Row Header */}
      <header className="relative z-30 border-b border-slate-200 bg-white px-2 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 sm:h-14 max-w-6xl items-center justify-between gap-1 sm:gap-2">
          <div className="flex min-w-0 items-center gap-1 sm:gap-2.5">
            <button
              type="button"
              onClick={onBackToHub}
              aria-label={cCopy.backToHub}
              title={cCopy.backToHub}
              className="inline-flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </button>
            <h2 className="font-display min-w-0 truncate text-[11.5px] sm:text-lg font-bold tracking-tight text-krmu-navy dark:text-white">
              {cCopy.title}
            </h2>
            <div className="relative shrink-0">
              <button
                ref={pilotChipRef}
                type="button"
                aria-expanded={pilotRulesOpen}
                aria-haspopup="dialog"
                onClick={() => setPilotRulesOpen((o) => !o)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[11px] font-semibold text-amber-900 whitespace-nowrap hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
              >
                <Lock className="hidden sm:inline h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                <span>{cCopy.pilotBadge}</span>
              </button>

              {pilotRulesOpen && (
                <div
                  ref={pilotPopoverRef}
                  role="dialog"
                  aria-label="Pilot rules"
                  className="fixed left-3 right-3 top-14 z-40 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-72 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Pilot rules
                    </p>
                    <button
                      type="button"
                      onClick={() => setPilotRulesOpen(false)}
                      aria-label="Close pilot rules"
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <li>· 18+ verified students</li>
                    <li>· Text and links only</li>
                    <li>· No direct messages</li>
                    <li>· No relationship status</li>
                    <li>
                      · Moderated under{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setPilotRulesOpen(false);
                          setGuidelinesOpen(true);
                        }}
                        className="font-semibold text-krmu-navy underline hover:text-krmu-navy-light dark:text-krmu-gold"
                      >
                        Community Guidelines
                      </button>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => void refreshCommunity()}
              disabled={loading}
              aria-label={cCopy.refresh}
              title={cCopy.refresh}
              className="inline-flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>

            {myProfile && (
              <div className="relative">
                <button
                  ref={profileButtonRef}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Community account menu"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && !profileMenuOpen) {
                      e.preventDefault();
                      setProfileMenuOpen(true);
                    }
                  }}
                  className={`inline-flex h-7 sm:h-9 items-center gap-1 sm:gap-1.5 rounded-xl border px-1 sm:px-2.5 text-xs font-semibold transition-colors ${
                    activeSubScreen !== null || profileMenuOpen
                      ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-950 dark:text-white'
                  }`}
                >
                  <span className="flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-lg bg-krmu-navy/10 text-[10px] font-bold text-krmu-navy dark:bg-krmu-gold/20 dark:text-krmu-gold">
                    {getInitials(myProfile.realName)}
                  </span>
                  <span className="hidden sm:inline max-w-[130px] truncate">
                    {myProfile.realName}
                  </span>
                  {unreadNotifCount > 0 && unreadNotifBadge && (
                    <span
                      aria-label={`${unreadNotifBadge} unread notifications`}
                      className="inline-flex min-w-[14px] sm:min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 py-0.5 text-[8.5px] sm:text-[10px] font-bold leading-none text-white tabular-nums"
                    >
                      {unreadNotifBadge}
                    </span>
                  )}
                  <ChevronDown
                    className={`hidden sm:inline h-3.5 w-3.5 shrink-0 transition-transform ${
                      profileMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <>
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
                        <Home
                          className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                          aria-hidden="true"
                        />
                        <span>{cCopy.backToHubMenu}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Single Sticky Tab Bar Directly Under Header */}
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
        <nav
          aria-label="Campus Community sections"
          className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                className={`min-h-[42px] shrink-0 border-b-2 px-3 py-2 text-xs sm:text-sm transition-colors ${
                  isTabActive
                    ? 'border-krmu-navy font-semibold text-krmu-navy dark:border-krmu-gold dark:text-krmu-gold'
                    : 'border-transparent font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Content Container */}
      <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
        {/* Thin Dismissible Demo Notice */}
        {activeSubScreen === null && hasDemoItems && !demoBannerDismissed && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
            <span>
              <strong className="font-semibold">{cCopy.demoContentLabel}</strong>{' '}
              {cCopy.demoContentDesc}
            </span>
            <button
              type="button"
              onClick={dismissDemoBanner}
              aria-label="Dismiss demo notice"
              className="shrink-0 rounded-lg p-1 text-amber-800 hover:bg-amber-200/60 dark:text-amber-200 dark:hover:bg-amber-900/50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Feedback Banners */}
        {statusError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <span>{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError(null)}
              className="shrink-0 font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}
        {statusSuccess && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <span>{statusSuccess}</span>
            <button
              type="button"
              onClick={() => setStatusSuccess(null)}
              className="shrink-0 font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* =================================================================
            TAB 1: FEED
           ================================================================= */}
        {activeSubScreen === null && activeTab === 'feed' && (
          <div className="lg:grid lg:grid-cols-[200px_minmax(0,720px)] xl:grid-cols-[220px_minmax(0,720px)_220px] lg:justify-center lg:gap-6">
            {/* Slim Sticky Desktop Topics Left Column */}
            <aside className="hidden lg:block" aria-label="Topic filter">
              <div className="sticky top-14 space-y-1">
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Topics
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedTopic('all')}
                  className={`w-full rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                    selectedTopic === 'all'
                      ? 'bg-krmu-gold-soft/80 font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-200'
                      : 'font-medium text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  All topics
                </button>
                {topicsList.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopic(topic.id)}
                    className={`w-full rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                      selectedTopic === topic.id
                        ? 'bg-krmu-gold-soft/80 font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-200'
                        : 'font-medium text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            </aside>

            {/* Centered ~720px Feed Column */}
            <div className="mx-auto w-full max-w-[720px] space-y-4">
              {/* One Compact Row: Segmented Feed Controls + Mobile Topic Dropdown */}
              <div className="flex items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Feed filter"
                  className="inline-flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-0.5 whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-slate-800 dark:bg-slate-900"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'my_feed', label: 'Following' },
                      { id: 'find_teammates', label: 'Teammates' },
                      { id: 'achievements', label: 'Achievements' },
                    ] as Array<{ id: FeedScope; label: string }>
                  ).map((item) => {
                    const active = feedScope === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setFeedScope(item.id)}
                        className={`shrink-0 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white font-semibold text-krmu-navy shadow-2xs dark:bg-slate-800 dark:text-krmu-gold'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Topic Dropdown (Mobile / Tablet only; desktop uses left sticky column) */}
                <div ref={topicMenuWrapRef} className="relative shrink-0 lg:hidden">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={topicMenuOpen}
                    onClick={() => setTopicMenuOpen((o) => !o)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-krmu-navy/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <span className="max-w-[96px] truncate">
                      {selectedTopic === 'all' ? 'Topic' : activeTopicLabel}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                        topicMenuOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {topicMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Filter by topic"
                      className="absolute right-0 z-30 mt-1.5 w-64 max-w-[calc(100vw-1.5rem)] origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={selectedTopic === 'all'}
                        onClick={() => {
                          setSelectedTopic('all');
                          setTopicMenuOpen(false);
                        }}
                        className={`flex w-full flex-col rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                          selectedTopic === 'all'
                            ? 'bg-krmu-gold-soft/80 font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-200'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="font-semibold">All topics</span>
                      </button>
                      {topicsList.map((topic) => {
                        const active = selectedTopic === topic.id;
                        return (
                          <button
                            key={topic.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setSelectedTopic(topic.id);
                              setTopicMenuOpen(false);
                            }}
                            className={`mt-0.5 flex w-full flex-col rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                              active
                                ? 'bg-krmu-gold-soft/80 font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-200'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-semibold">{topic.label}</span>
                            <span className="mt-0.5 text-[11px] font-normal leading-snug text-slate-500 dark:text-slate-400">
                              {topic.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Compact Single-Row Composer Bar */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="min-w-0 flex-1 text-left text-xs sm:text-sm text-slate-500 hover:text-slate-800 truncate dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Share an update, link, achievement or teammate call
                </button>
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New post</span>
                </button>
              </div>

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

              {/* Posts List / Skeleton / Empty State */}
              {isInitialLoading ? (
                <FeedSkeletonList />
              ) : visiblePosts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    No posts yet. Be the first to share something.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setComposerOpen(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>New post</span>
                    </button>
                    {(feedScope !== 'all' || selectedTopic !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setFeedScope('all');
                          setSelectedTopic('all');
                        }}
                        className="min-h-[38px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Show all posts
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {displayedPosts.map((post) => {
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
                    const displayTitle = formatCommunityPostTitle(
                      post.title,
                      post.isDemo,
                    );
                    const postDateIso = resolveCommunityItemDateIso(
                      post.id,
                      post.createdAtIso,
                      post.isDemo,
                    );
                    const typeTag = getPostTypeTag(post);

                    const menuItems: CardActionMenuItem[] = [];
                    if (
                      canVerifyFaculty &&
                      post.postType === 'achievement' &&
                      !post.facultyVerified
                    ) {
                      menuItems.push({
                        id: 'verify',
                        label: 'Mark verified',
                        tone: 'positive',
                        onClick: () => void handleVerifyAchievement(post),
                      });
                    }
                    if (!isOwn) {
                      menuItems.push({
                        id: 'mute',
                        label: isMuted ? 'Unmute author' : 'Mute author',
                        onClick: () =>
                          void handleToggleMute(post.authorUid, post.authorName),
                      });
                      menuItems.push({
                        id: 'block',
                        label: 'Block author',
                        tone: 'danger',
                        onClick: () => requestBlockUser(post.authorUid, post.authorName),
                      });
                      menuItems.push({
                        id: 'report',
                        label: 'Report post',
                        onClick: () =>
                          setReportingTarget({
                            type: 'post',
                            id: post.id,
                            authorUid: post.authorUid,
                            label: displayTitle,
                          }),
                      });
                    }

                    return (
                      <article
                        key={post.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        {/* Top Header: Avatar + Name + Demo Badge + Single Meta Line | Right Tag + 3-dot Menu */}
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-krmu-navy text-xs font-bold text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                            {getInitials(post.authorName)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5 pt-0.5">
                                {authorProfile ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingProfile(authorProfile)}
                                    className="truncate text-left text-sm font-semibold text-slate-900 hover:underline dark:text-white"
                                  >
                                    {post.authorName}
                                  </button>
                                ) : (
                                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                    {post.authorName}
                                  </span>
                                )}
                                {post.isDemo && (
                                  <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                                    Demo
                                  </span>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                {typeTag && (
                                  <span
                                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${typeTag.className}`}
                                  >
                                    {typeTag.label}
                                  </span>
                                )}
                                <CardActionMenu
                                  label={`Actions for post by ${post.authorName}`}
                                  items={menuItems}
                                />
                              </div>
                            </div>

                            <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
                              <span className="capitalize">{post.authorAccountType}</span>
                              {' · '}
                              {topicLabelMap.get(post.topicId) ?? post.topicId}
                              {post.visibilityScope === 'group' && post.groupName
                                ? ` · ${post.groupName}`
                                : ' · Campus-wide'}
                              {' · '}
                              <span className="tabular-nums">
                                {formatRelativeTime(postDateIso)}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Title */}
                        <h4 className="mt-3 font-display text-[17px] sm:text-lg font-bold leading-snug text-slate-900 dark:text-white">
                          {displayTitle}
                        </h4>

                        {/* Concise Sub-info for Achievements / Teammates / Shared Notes (no loud full-width boxes) */}
                        {post.postType === 'achievement' && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                post.facultyVerified
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-200'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {post.facultyVerified && (
                                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>
                                {post.facultyVerified
                                  ? 'Verified by faculty'
                                  : 'Pending review'}
                              </span>
                            </span>
                            {post.facultyVerified && post.verifiedByFacultyName && (
                              <span className="text-slate-500 dark:text-slate-400">
                                by {post.verifiedByFacultyName}
                              </span>
                            )}
                          </div>
                        )}

                        {post.postType === 'find_teammates' && (
                          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-semibold text-sky-800 dark:text-sky-300">
                              {post.teammateKind.replace('_', ' ') || 'Project'}:
                            </span>{' '}
                            {post.rolesNeeded || 'Open collaboration roles'}
                          </p>
                        )}

                        {post.sharedFromPostId && post.sharedPreview && (
                          <p className="mt-1.5 border-l-2 border-slate-200 pl-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                            Shared from: {post.sharedPreview}
                          </p>
                        )}

                        {/* 16px Body with 3-Line Clamp & Read More Toggle */}
                        <ExpandablePostBody body={post.body} />

                        {/* Link Chip */}
                        {post.linkUrl && (
                          <a
                            href={post.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-krmu-navy hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-950 dark:text-krmu-gold"
                          >
                            <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{formatDomain(post.linkUrl)}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        )}

                        {/* Footer: Like, Reply, Share */}
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => void handleToggleLike(post)}
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1.5 font-medium transition-colors ${
                              isLiked
                                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="tabular-nums">{post.likesCount}</span>
                            <span>Like</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleToggleComments(post.id)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="tabular-nums">{displayedCommentCount}</span>
                            <span>Reply</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSharingPost(post)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                                  const commentDateIso = resolveCommunityItemDateIso(
                                    cmt.id,
                                    cmt.createdAtIso,
                                    cmt.isDemo,
                                  );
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
                                            · {cmt.authorAccountType} ·{' '}
                                            <span className="tabular-nums">
                                              {formatRelativeTime(commentDateIso)}
                                            </span>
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
                                                requestBlockUser(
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
                                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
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

                  {hasMorePosts && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setFeedVisibleCount((c) => c + 10)}
                        className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-5 py-2 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Load more
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 2: PEOPLE AND CLUBS
           ================================================================= */}
        {activeSubScreen === null && activeTab === 'people' && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                    People and Clubs
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Connect with verified students, seniors, faculty, and official campus clubs.
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setAdminCreateOpen((v) => !v)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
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
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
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
                <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                          ? 'shrink-0 rounded-xl bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950'
                          : 'shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Directory Grid: 1 col mobile, 2–3 cols desktop */}
            {isInitialLoading ? (
              <DirectoryGridSkeleton />
            ) : filteredPeople.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No people or clubs match this filter yet.
                </p>
                {(peopleSearch.trim() !== '' || peopleFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setPeopleSearch('');
                      setPeopleFilter('all');
                    }}
                    className="mt-3 min-h-[38px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredPeople.map((person) => {
                  const isSelf = person.uid === signedInUser?.uid;
                  const isFollowing = followingSet.has(person.uid);
                  const isMuted = mutedSet.has(person.uid);
                  const sharedGroup = sharesActiveGroupWith(person.uid);
                  const canSeeAcademic =
                    isSelf ||
                    person.sectionVisibility?.academic === 'everyone' ||
                    (person.sectionVisibility?.academic === 'my_groups' && sharedGroup);
                  const canSeeBio =
                    isSelf ||
                    person.sectionVisibility?.bio === 'everyone' ||
                    (person.sectionVisibility?.bio === 'my_groups' && sharedGroup);
                  const canSeeCollab =
                    isSelf ||
                    person.sectionVisibility?.collaborate === 'everyone' ||
                    (person.sectionVisibility?.collaborate === 'my_groups' && sharedGroup);

                  const personMenuItems: CardActionMenuItem[] = [
                    {
                      id: 'view',
                      label: 'View profile',
                      onClick: () => setViewingProfile(person),
                    },
                  ];
                  if (!isSelf) {
                    personMenuItems.push(
                      {
                        id: 'mute',
                        label: isMuted ? 'Unmute' : 'Mute',
                        onClick: () =>
                          void handleToggleMute(person.uid, person.realName),
                      },
                      {
                        id: 'block',
                        label: 'Block',
                        tone: 'danger',
                        onClick: () => requestBlockUser(person.uid, person.realName),
                      },
                      {
                        id: 'report',
                        label: 'Report',
                        onClick: () =>
                          setReportingTarget({
                            type: 'profile',
                            id: person.uid,
                            authorUid: person.uid,
                            label: person.realName,
                          }),
                      },
                    );
                  }

                  const shortDesc =
                    (canSeeBio && person.bio) ||
                    (canSeeAcademic
                      ? `${person.programme} · ${person.year}`
                      : 'Programme details kept private');

                  return (
                    <article
                      key={person.uid}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-krmu-navy text-xs font-bold text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                              {getInitials(person.realName)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setViewingProfile(person)}
                                  className="min-w-0 truncate text-left font-display text-base font-bold text-slate-900 hover:underline dark:text-white"
                                >
                                  {person.realName}
                                </button>
                                {person.isDemo && (
                                  <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                                    Demo
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                <span className="capitalize font-medium">
                                  {person.accountType}
                                </span>
                                {' · '}
                                <span className="tabular-nums">
                                  {person.followersCount}
                                </span>{' '}
                                {person.followersCount === 1 ? 'follower' : 'followers'}
                              </p>
                            </div>
                          </div>

                          <CardActionMenu
                            label={`Actions for ${person.realName}`}
                            items={personMenuItems}
                          />
                        </div>

                        <p className="mt-3 line-clamp-2 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                          {shortDesc}
                        </p>

                        {canSeeCollab && person.openToCollaborate && (
                          <p className="mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            Open to collaborate
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        {!isSelf ? (
                          <button
                            type="button"
                            onClick={() => void handleToggleFollow(person)}
                            className={
                              isFollowing
                                ? 'min-h-[36px] rounded-xl border border-krmu-navy/30 bg-krmu-gold-soft/75 px-3.5 py-1.5 text-xs font-semibold text-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200'
                                : 'min-h-[36px] rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950'
                            }
                          >
                            {isFollowing ? 'Following' : 'Follow'}
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Your profile
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setViewingProfile(person)}
                          className="text-xs font-semibold text-slate-600 hover:text-krmu-navy dark:text-slate-300 dark:hover:text-krmu-gold"
                        >
                          View profile
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            TAB 3: GROUPS
           ================================================================= */}
        {activeSubScreen === null && activeTab === 'groups' && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                    Campus Groups
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Join or create study circles, club spaces, and project cohorts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateGroupOpen(true)}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Create Group</span>
                </button>
              </div>

              <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                        ? 'shrink-0 rounded-xl bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950'
                        : 'shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Groups Grid: 1 col mobile, 2–3 cols desktop */}
            {isInitialLoading || !snapshot ? (
              <DirectoryGridSkeleton />
            ) : filteredGroups.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No groups in this category yet.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateGroupOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Create Group</span>
                  </button>
                  {groupCategoryFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setGroupCategoryFilter('all')}
                      className="min-h-[38px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Show all groups
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredGroups.map((grp) => {
                  const myMembership = snapshot.memberships.find(
                    (m) => m.groupId === grp.id && m.userId === signedInUser?.uid,
                  );

                  const groupMenuItems: CardActionMenuItem[] = [
                    {
                      id: 'details',
                      label: 'Details & rules',
                      onClick: () => setSelectedGroupId(grp.id),
                    },
                  ];
                  if (myMembership && myMembership.role !== 'admin') {
                    groupMenuItems.push({
                      id: 'leave',
                      label: 'Leave group',
                      tone: 'danger',
                      onClick: () =>
                        void leaveCommunityGroup({ membership: myMembership }).then(
                          refreshCommunity,
                        ),
                    });
                  }

                  return (
                    <article
                      key={grp.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedGroupId(grp.id)}
                                className="min-w-0 truncate text-left font-display text-base font-bold text-slate-900 hover:underline dark:text-white"
                              >
                                {grp.name}
                              </button>
                              {grp.isDemo && (
                                <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                                  Demo
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              <span className="capitalize">{grp.category}</span>
                              {' · '}
                              <span className="capitalize">
                                {grp.visibility.replace('_', '-')}
                              </span>
                              {' · '}
                              <span className="tabular-nums">{grp.memberCount}</span>{' '}
                              {grp.memberCount === 1 ? 'member' : 'members'}
                            </p>
                          </div>

                          <CardActionMenu
                            label={`Actions for ${grp.name}`}
                            items={groupMenuItems}
                          />
                        </div>

                        <p className="mt-3 line-clamp-3 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                          {grp.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        {!myMembership && grp.visibility !== 'invite_only' ? (
                          <button
                            type="button"
                            onClick={() => void handleJoinOrRequest(grp)}
                            className="min-h-[36px] rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                          >
                            {grp.visibility === 'public' ? 'Join' : 'Request Join'}
                          </button>
                        ) : myMembership?.status === 'invited' ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleRespondInvite(grp.id, true)}
                              className="min-h-[36px] rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRespondInvite(grp.id, false)}
                              className="text-xs font-medium text-slate-600 hover:underline dark:text-slate-300"
                            >
                              Decline
                            </button>
                          </div>
                        ) : myMembership?.status === 'pending' ? (
                          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Pending approval
                          </span>
                        ) : myMembership?.status === 'active' ? (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            {myMembership.role === 'admin' ? 'Group Admin' : 'Joined'}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Invite-only
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedGroupId(grp.id)}
                          className="text-xs font-semibold text-slate-600 hover:text-krmu-navy dark:text-slate-300 dark:hover:text-krmu-gold"
                        >
                          Details &amp; rules
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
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
                  Roll or admission number: <span className="font-mono font-semibold">{myProfile.rollNumber}</span> · Account type:{' '}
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
        {activeSubScreen === null && activeTab === 'moderation' && canSeeModerationTab && (
          isInitialLoading || !snapshot ? (
            <FeedSkeletonList />
          ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-700 dark:text-rose-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Safety Reports Queue ({snapshot.reports.length})
                </h3>
              </div>

              {snapshot.reports.length === 0 ? (
                <p className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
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
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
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
          )
        )}
      </div>

      {/* Modals */}
      <PostComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSubmit={(e) => void handleCreatePost(e)}
        postType={postType}
        setPostType={setPostType}
        postTopic={postTopic}
        setPostTopic={setPostTopic}
        postScope={postScope}
        setPostScope={setPostScope}
        postGroupId={postGroupId}
        setPostGroupId={setPostGroupId}
        postTitle={postTitle}
        setPostTitle={setPostTitle}
        postBody={postBody}
        setPostBody={setPostBody}
        postLinkUrl={postLinkUrl}
        setPostLinkUrl={setPostLinkUrl}
        teammateKind={teammateKind}
        setTeammateKind={setTeammateKind}
        rolesNeeded={rolesNeeded}
        setRolesNeeded={setRolesNeeded}
        achievementCategory={achievementCategory}
        setAchievementCategory={setAchievementCategory}
        topicsList={topicsList}
        joinedGroups={myJoinedGroups}
        postingBusy={postingBusy}
        error={statusError}
      />

      {guidelinesOpen && (
        <CommunityGuidelinesModal onClose={() => setGuidelinesOpen(false)} />
      )}

      {selectedGroup && snapshot && signedInUser && (
        <GroupDetailModal
          group={selectedGroup}
          memberships={snapshot.memberships}
          profiles={snapshot.profiles}
          viewerUid={signedInUser.uid}
          inviteTargetUid={inviteTargetUid}
          setInviteTargetUid={setInviteTargetUid}
          onClose={() => setSelectedGroupId(null)}
          onLeave={(membership) =>
            void leaveCommunityGroup({ membership }).then(refreshCommunity)
          }
          onApproveDecline={(membership, approve) =>
            void approveOrDeclineGroupRequest({ membership, approve }).then(
              refreshCommunity,
            )
          }
          onInvite={(grp) => void handleInviteToGroup(grp)}
          onJoinOrRequest={(grp) => void handleJoinOrRequest(grp)}
          onRespondInvite={(groupId, accept) =>
            void handleRespondInvite(groupId, accept)
          }
        />
      )}

      {blockConfirmTarget && (
        <ConfirmBlockModal
          targetName={blockConfirmTarget.name}
          busy={blockingBusy}
          onCancel={() => setBlockConfirmTarget(null)}
          onConfirm={() => void handleConfirmBlockUser()}
        />
      )}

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
            requestBlockUser(viewingProfile.uid, viewingProfile.realName)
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
