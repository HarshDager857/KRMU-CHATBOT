import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { trackDailyStat } from './dailyStatsClient';
import {
  COMMUNITY_GUIDELINES_VERSION,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SECTION_VISIBILITY,
  DEMO_COMMUNITY_COMMENTS,
  DEMO_COMMUNITY_FOLLOWS,
  DEMO_COMMUNITY_GROUPS,
  DEMO_COMMUNITY_MEMBERSHIPS,
  DEMO_COMMUNITY_POSTS,
  DEMO_COMMUNITY_PROFILES,
  OFFICIAL_COMMUNITY_TOPICS,
} from '../data/communityPilot';
import {
  isValidCommunityId,
  sanitizeHttpUrl,
  type CommunityAccountType,
  type CommunityAchievementCategory,
  type CommunityAchievementItem,
  type CommunityBlockDoc,
  type CommunityCommentDoc,
  type CommunityFollowDoc,
  type CommunityGroupCategory,
  type CommunityGroupDoc,
  type CommunityGroupVisibility,
  type CommunityLikeDoc,
  type CommunityMembershipDoc,
  type CommunityModerationLogDoc,
  type CommunityNotificationDoc,
  type CommunityNotificationItem,
  type CommunityNotificationSettings,
  type CommunityNotificationType,
  type CommunityPostDoc,
  type CommunityPostType,
  type CommunityProfileDoc,
  type CommunityReportDoc,
  type CommunityReportReason,
  type CommunityReportTargetType,
  type CommunitySectionVisibility,
  type CommunitySnapshot,
  type CommunityTeammateKind,
  type CommunityTopicDoc,
  type CommunityTopicId,
} from '../types/community';

function makeCommunityDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function formatTimestampIso(value: unknown): string {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as Timestamp).toDate === 'function'
  ) {
    try {
      return (value as Timestamp).toDate().toISOString();
    } catch {
      // Ignore conversion errors
    }
  }
  return new Date().toISOString();
}

function normalizeNotificationDoc(
  id: string,
  data: Partial<CommunityNotificationDoc>,
): CommunityNotificationItem {
  const validType: CommunityNotificationType =
    data.type === 'like' ||
    data.type === 'reply' ||
    data.type === 'follow' ||
    data.type === 'group_invite' ||
    data.type === 'faculty_verification'
      ? data.type
      : 'reply';
  return {
    id,
    type: validType,
    actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
    actorName: typeof data.actorName === 'string' ? data.actorName : 'Community Member',
    targetType: typeof data.targetType === 'string' ? data.targetType : 'post',
    targetId: typeof data.targetId === 'string' ? data.targetId : '',
    text: typeof data.text === 'string' ? data.text : '',
    read: Boolean(data.read),
    createdAt: data.createdAt,
    createdAtIso: formatTimestampIso(data.createdAt),
  };
}

async function createCommunityNotification(params: {
  recipientUid: string;
  actorUid: string;
  actorName: string;
  type: CommunityNotificationType;
  targetType: string;
  targetId: string;
  text: string;
  recipientSettings?: CommunityNotificationSettings;
}): Promise<void> {
  if (!params.recipientUid || params.recipientUid === params.actorUid) return;
  if (!isValidCommunityId(params.recipientUid) || !isValidCommunityId(params.targetId)) return;

  if (params.recipientSettings) {
    if (params.type === 'like' && !params.recipientSettings.likes) return;
    if (params.type === 'reply' && !params.recipientSettings.replies) return;
    if (params.type === 'follow' && !params.recipientSettings.follows) return;
    if (params.type === 'group_invite' && !params.recipientSettings.groupInvites) return;
  }

  const id = makeCommunityDocId('notif');
  const cleanText = params.text.trim().slice(0, 140) || 'New Campus Community activity.';
  const payload: CommunityNotificationDoc = {
    type: params.type,
    actorUid: params.actorUid,
    actorName: params.actorName.trim().slice(0, 120) || 'Community Member',
    targetType: params.targetType.trim().slice(0, 40) || 'post',
    targetId: params.targetId,
    text: cleanText,
    read: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', params.recipientUid, 'notifications', id), payload);
  } catch (error) {
    // Notifications must not break primary interaction if blocked or target is demo-only
    console.warn(
      'Community notification skipped:',
      error instanceof Error ? error.message : String(error),
    );
  }
}

export async function createAdminTestNotification(
  uid: string,
  actorName: string,
): Promise<void> {
  if (!isValidCommunityId(uid)) return;
  const id = makeCommunityDocId('notif');
  const payload: CommunityNotificationDoc = {
    type: 'faculty_verification',
    actorUid: uid,
    actorName: actorName.trim().slice(0, 120) || 'Platform Admin',
    targetType: 'system',
    targetId: 'admin_test',
    text: 'Test notification: unread indicator and badge counters are working.'.slice(0, 140),
    read: false,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/notifications/${id}`);
  }
}

export interface UnreadNotificationSummary {
  count: number;
  badgeLabel: string | null;
}

/**
 * Single lightweight realtime listener for the unread badge.
 * Queries ONLY read == false with limit(10) — displays "9+" when 10 docs are returned.
 */
export function subscribeToUnreadNotifications(
  uid: string,
  onUpdate: (summary: UnreadNotificationSummary) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const unreadQuery = query(
    collection(db, 'users', uid, 'notifications'),
    where('read', '==', false),
    limit(10),
  );
  return onSnapshot(
    unreadQuery,
    (snap) => {
      const size = snap.size;
      const badgeLabel = size >= 10 ? '9+' : size > 0 ? String(size) : null;
      onUpdate({ count: size, badgeLabel });
    },
    (error) => {
      console.warn(
        'Unread notifications listener error:',
        error instanceof Error ? error.message : String(error),
      );
      onError?.(error);
    },
  );
}

export interface NotificationPageResult {
  items: CommunityNotificationItem[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function loadUserNotificationsPage(params: {
  uid: string;
  blockedUidSet?: Set<string>;
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<NotificationPageResult> {
  const safePageSize = Math.max(1, Math.min(20, params.pageSize ?? 20));
  const baseRef = collection(db, 'users', params.uid, 'notifications');
  const q = params.cursor
    ? query(baseRef, orderBy('createdAt', 'desc'), startAfter(params.cursor), limit(safePageSize))
    : query(baseRef, orderBy('createdAt', 'desc'), limit(safePageSize));

  try {
    const snap = await getDocs(q);
    const items = snap.docs
      .map((d) => normalizeNotificationDoc(d.id, d.data() as Partial<CommunityNotificationDoc>))
      .filter((n) => !params.blockedUidSet?.has(n.actorUid));
    const nextCursor = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return {
      items,
      nextCursor,
      hasMore: snap.docs.length === safePageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${params.uid}/notifications`);
  }
}

export async function ensureCommunitySeedData(): Promise<void> {
  // 1. Seed official topics if missing
  try {
    const firstTopicSnap = await getDoc(doc(db, 'topics', OFFICIAL_COMMUNITY_TOPICS[0].id));
    if (!firstTopicSnap.exists()) {
      await Promise.all(
        OFFICIAL_COMMUNITY_TOPICS.map(async (topic) => {
          const ref = doc(db, 'topics', topic.id);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              ...topic,
              updatedAt: serverTimestamp(),
            });
          }
        }),
      );
    }
  } catch (error) {
    console.warn(
      'Topics seed check warning:',
      error instanceof Error ? error.message : String(error),
    );
  }

  // 2. Seed Demo Profiles, Groups, Memberships, Follows, Posts & Comments if any tier is missing
  try {
    const [
      profilesMarker,
      groupsMarker,
      membershipsMarker,
      followsMarker,
      postsMarker,
      commentsMarker,
    ] = await Promise.all([
      getDoc(doc(db, 'profiles', DEMO_COMMUNITY_PROFILES[0].uid)),
      getDoc(doc(db, 'groups', DEMO_COMMUNITY_GROUPS[0].id)),
      getDoc(doc(db, 'memberships', DEMO_COMMUNITY_MEMBERSHIPS[0].id)),
      getDoc(doc(db, 'follows', DEMO_COMMUNITY_FOLLOWS[0].id)),
      getDoc(doc(db, 'posts', DEMO_COMMUNITY_POSTS[0].id)),
      getDoc(doc(db, 'comments', DEMO_COMMUNITY_COMMENTS[0].id)),
    ]);

    if (
      profilesMarker.exists() &&
      groupsMarker.exists() &&
      membershipsMarker.exists() &&
      followsMarker.exists() &&
      postsMarker.exists() &&
      commentsMarker.exists()
    ) {
      return;
    }

    if (!profilesMarker.exists()) {
      await Promise.all(
        DEMO_COMMUNITY_PROFILES.map(async (profile) => {
          const ref = doc(db, 'profiles', profile.uid);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              ...profile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }),
      );
    }

    if (!groupsMarker.exists()) {
      await Promise.all(
        DEMO_COMMUNITY_GROUPS.map(async (group) => {
          const ref = doc(db, 'groups', group.id);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              ...group,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }),
      );
    }

    await Promise.all([
      ...(membershipsMarker.exists()
        ? []
        : DEMO_COMMUNITY_MEMBERSHIPS.map(async (m) => {
            const ref = doc(db, 'memberships', m.id);
            const snap = await getDoc(ref);
            if (!snap.exists()) {
              await setDoc(ref, {
                ...m,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          })),
      ...(followsMarker.exists()
        ? []
        : DEMO_COMMUNITY_FOLLOWS.map(async (f) => {
            const ref = doc(db, 'follows', f.id);
            const snap = await getDoc(ref);
            if (!snap.exists()) {
              await setDoc(ref, {
                ...f,
                createdAt: serverTimestamp(),
              });
            }
          })),
      ...(postsMarker.exists()
        ? []
        : DEMO_COMMUNITY_POSTS.map(async (p) => {
            const ref = doc(db, 'posts', p.id);
            const snap = await getDoc(ref);
            if (!snap.exists()) {
              await setDoc(ref, {
                ...p,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          })),
    ]);

    if (!commentsMarker.exists()) {
      await Promise.all(
        DEMO_COMMUNITY_COMMENTS.map(async (c) => {
          const ref = doc(db, 'comments', c.id);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              ...c,
              createdAt: serverTimestamp(),
            });
          }
        }),
      );
    }
  } catch (error) {
    console.warn(
      'Demo community seed warning:',
      error instanceof Error ? error.message : String(error),
    );
  }
}

export async function loadCommunitySnapshot(
  viewerUid: string,
  isModeratorOrAdmin: boolean,
): Promise<CommunitySnapshot> {
  const [
    profilesSnap,
    groupsSnap,
    activeMembershipsSnap,
    myMembershipsSnap,
    followsSnap,
    postsSnap,
    myLikesSnap,
    topicsSnap,
    blocksByMeSnap,
    blocksAgainstMeSnap,
    reportsSnap,
    modLogSnap,
  ] = await Promise.all([
    getDocs(
      query(
        collection(db, 'profiles'),
        where('age18PlusVerified', '==', true),
        where('guidelinesAccepted', '==', true),
      ),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'profiles')),
    getDocs(
      query(
        collection(db, 'groups'),
        where('visibility', 'in', ['public', 'private', 'invite_only']),
      ),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'groups')),
    getDocs(
      query(collection(db, 'memberships'), where('status', '==', 'active')),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'memberships')),
    getDocs(
      query(collection(db, 'memberships'), where('userId', '==', viewerUid)),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'memberships')),
    getDocs(
      query(
        collection(db, 'follows'),
        where('targetAccountType', 'in', ['student', 'senior', 'faculty', 'club']),
      ),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'follows')),
    getDocs(
      query(collection(db, 'posts'), where('removed', '==', false)),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'posts')),
    getDocs(
      query(collection(db, 'likes'), where('userId', '==', viewerUid)),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'likes')),
    getDocs(
      query(collection(db, 'topics'), where('active', '==', true)),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'topics')),
    getDocs(
      query(collection(db, 'blocks'), where('blockerUid', '==', viewerUid)),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'blocks')),
    getDocs(
      query(collection(db, 'blocks'), where('blockedProfileId', '==', viewerUid)),
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'blocks')),
    (isModeratorOrAdmin
      ? getDocs(collection(db, 'reports'))
      : getDocs(query(collection(db, 'reports'), where('reporterUid', '==', viewerUid)))
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'reports')),
    isModeratorOrAdmin
      ? getDocs(collection(db, 'moderation_log')).catch((e) =>
          handleFirestoreError(e, OperationType.LIST, 'moderation_log'),
        )
      : Promise.resolve(null),
  ]);

  const blocksByMe: CommunityBlockDoc[] = blocksByMeSnap.docs.map(
    (d) => d.data() as CommunityBlockDoc,
  );
  const blocksAgainstMe: CommunityBlockDoc[] = blocksAgainstMeSnap.docs.map(
    (d) => d.data() as CommunityBlockDoc,
  );

  const blockedUidSet = new Set<string>();
  blocksByMe.forEach((b) => blockedUidSet.add(b.blockedProfileId));
  blocksAgainstMe.forEach((b) => blockedUidSet.add(b.blockerUid));

  const membershipMap = new Map<string, CommunityMembershipDoc>();
  activeMembershipsSnap.docs.forEach((d) => {
    const m = d.data() as CommunityMembershipDoc;
    membershipMap.set(m.id, m);
  });
  myMembershipsSnap.docs.forEach((d) => {
    const m = d.data() as CommunityMembershipDoc;
    membershipMap.set(m.id, m);
  });

  // Load pending/invited memberships for groups where viewer is an active group admin
  const adminGroupIds = Array.from(membershipMap.values())
    .filter((m) => m.userId === viewerUid && m.role === 'admin' && m.status === 'active')
    .map((m) => m.groupId);

  if (adminGroupIds.length > 0 && !isModeratorOrAdmin) {
    const adminGroupSnaps = await Promise.all(
      adminGroupIds.map((gid) =>
        getDocs(query(collection(db, 'memberships'), where('groupId', '==', gid))).catch(
          (e) => handleFirestoreError(e, OperationType.LIST, 'memberships'),
        ),
      ),
    );
    adminGroupSnaps.forEach((snap) => {
      snap.docs.forEach((d) => {
        const m = d.data() as CommunityMembershipDoc;
        membershipMap.set(m.id, m);
      });
    });
  } else if (isModeratorOrAdmin) {
    const allMembershipsSnap = await getDocs(collection(db, 'memberships')).catch((e) =>
      handleFirestoreError(e, OperationType.LIST, 'memberships'),
    );
    allMembershipsSnap.docs.forEach((d) => {
      const m = d.data() as CommunityMembershipDoc;
      membershipMap.set(m.id, m);
    });
  }

  const memberships = Array.from(membershipMap.values()).filter(
    (m) => m.userId === viewerUid || !blockedUidSet.has(m.userId),
  );

  const profiles = profilesSnap.docs
    .map((d) => d.data() as CommunityProfileDoc)
    .filter((p) => p.uid === viewerUid || !blockedUidSet.has(p.uid))
    .sort((a, b) => a.realName.localeCompare(b.realName));

  const groups = groupsSnap.docs
    .map((d) => d.data() as CommunityGroupDoc)
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  const follows = followsSnap.docs
    .map((d) => d.data() as CommunityFollowDoc)
    .filter(
      (f) => !blockedUidSet.has(f.followerUid) && !blockedUidSet.has(f.targetProfileId),
    );

  const posts = postsSnap.docs
    .map((d) => d.data() as CommunityPostDoc)
    .filter((p) => !blockedUidSet.has(p.authorUid))
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  const myLikes = myLikesSnap.docs.map((d) => d.data() as CommunityLikeDoc);

  const topics = topicsSnap.docs
    .map((d) => d.data() as CommunityTopicDoc)
    .sort((a, b) => a.label.localeCompare(b.label));

  const reports = reportsSnap.docs
    .map((d) => d.data() as CommunityReportDoc)
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  const moderationLog = modLogSnap
    ? modLogSnap.docs
        .map((d) => d.data() as CommunityModerationLogDoc)
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
    : [];

  return {
    profiles,
    groups,
    memberships,
    follows,
    posts,
    myLikes,
    topics,
    blocksByMe,
    blocksAgainstMe,
    reports,
    moderationLog,
  };
}

export async function createMyCommunityProfile(params: {
  uid: string;
  rollNumber: string;
  accountType: 'student' | 'senior';
  realName: string;
  programme: string;
  year: string;
  bio?: string;
  interests?: string[];
  skills?: string[];
  openToCollaborate?: boolean;
}): Promise<CommunityProfileDoc> {
  const path = `profiles/${params.uid}`;
  const nowIso = new Date().toISOString();
  const docData: CommunityProfileDoc = {
    uid: params.uid,
    rollNumber: params.rollNumber.trim().slice(0, 64),
    accountType: params.accountType,
    realName: params.realName.trim().slice(0, 120) || 'KRMU Student',
    programme: params.programme.trim().slice(0, 160) || 'KRMU Programme',
    year: params.year.trim().slice(0, 60) || 'Current Student',
    bio: (params.bio ?? '').trim().slice(0, 500),
    interests: (params.interests ?? []).map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 20),
    skills: (params.skills ?? []).map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 25),
    achievements: [],
    openToCollaborate: Boolean(params.openToCollaborate),
    contactHidden: true,
    contactNote: '',
    sectionVisibility: { ...DEFAULT_SECTION_VISIBILITY },
    notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    mutedUserIds: [],
    followersCount: 0,
    followingCount: 0,
    age18PlusVerified: true,
    guidelinesAccepted: true,
    guidelinesAcceptedAtIso: `${COMMUNITY_GUIDELINES_VERSION}|${nowIso}`.slice(0, 40),
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'profiles', params.uid), docData);
    trackDailyStat('community_joined', { action: 'profile_created' });
    return docData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMyCommunityProfile(params: {
  uid: string;
  accountType: 'student' | 'senior' | 'faculty' | 'club';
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
  isAdminCaller?: boolean;
}): Promise<void> {
  const path = `profiles/${params.uid}`;
  const cleanAchievements: CommunityAchievementItem[] = params.achievements
    .slice(0, 20)
    .map((item) => ({
      id: (item.id || makeCommunityDocId('ach')).slice(0, 64),
      category: item.category === 'certificate' ? 'certificate' : 'project',
      title: item.title.trim().slice(0, 120),
      issuerOrContext: item.issuerOrContext.trim().slice(0, 120),
      linkUrl: sanitizeHttpUrl(item.linkUrl),
      year: item.year.trim().slice(0, 16),
    }));

  const safeAccountType =
    params.isAdminCaller
      ? params.accountType
      : params.accountType === 'senior'
        ? 'senior'
        : 'student';

  try {
    await updateDoc(doc(db, 'profiles', params.uid), {
      accountType: safeAccountType,
      realName: params.realName.trim().slice(0, 120) || 'KRMU Member',
      programme: params.programme.trim().slice(0, 160) || 'KRMU Programme',
      year: params.year.trim().slice(0, 60) || 'Current Student',
      bio: params.bio.trim().slice(0, 500),
      interests: params.interests.map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 20),
      skills: params.skills.map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 25),
      achievements: cleanAchievements,
      openToCollaborate: Boolean(params.openToCollaborate),
      contactHidden: Boolean(params.contactHidden),
      contactNote: params.contactNote.trim().slice(0, 140),
      sectionVisibility: params.sectionVisibility,
      notificationSettings: params.notificationSettings,
      mutedUserIds: params.mutedUserIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminCreateFacultyOrClubProfile(params: {
  moderatorUid: string;
  moderatorEmail: string;
  accountType: 'faculty' | 'club';
  realName: string;
  departmentOrSchool: string;
  designationOrTerm: string;
  bio: string;
  interests: string[];
  skills: string[];
}): Promise<CommunityProfileDoc> {
  const slug = params.realName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const profileId = `${params.accountType}-${slug || 'krmu'}-${Date.now().toString(36)}`;
  const path = `profiles/${profileId}`;
  const nowIso = new Date().toISOString();

  const profile: CommunityProfileDoc = {
    uid: profileId,
    rollNumber: `${params.accountType.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`.slice(0, 64),
    accountType: params.accountType,
    realName: params.realName.trim().slice(0, 120),
    programme: params.departmentOrSchool.trim().slice(0, 160),
    year: params.designationOrTerm.trim().slice(0, 60),
    bio: params.bio.trim().slice(0, 500),
    interests: params.interests.map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 20),
    skills: params.skills.map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 25),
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
    followersCount: 0,
    followingCount: 0,
    age18PlusVerified: true,
    guidelinesAccepted: true,
    guidelinesAcceptedAtIso: nowIso,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'profiles', profileId), profile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const logId = makeCommunityDocId('modlog');
  try {
    await setDoc(doc(db, 'moderation_log', logId), {
      id: logId,
      moderatorUid: params.moderatorUid,
      moderatorEmail: params.moderatorEmail.slice(0, 254),
      action: 'create_faculty_club_account',
      targetType: 'profile',
      targetId: profileId,
      note: `Created official ${params.accountType} account: ${profile.realName}`.slice(0, 400),
      createdAtIso: nowIso,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `moderation_log/${logId}`);
  }
  trackDailyStat('community_moderation_action', {
    action: 'create_faculty_club_account',
  });
  return profile;
}

export async function toggleFollowCommunityProfile(params: {
  followerUid: string;
  followerName: string;
  targetProfile: CommunityProfileDoc;
  currentlyFollowing: boolean;
}): Promise<boolean> {
  const followId = `${params.followerUid}__${params.targetProfile.uid}`;
  const followPath = `follows/${followId}`;
  const targetPath = `profiles/${params.targetProfile.uid}`;
  const myPath = `profiles/${params.followerUid}`;
  const followRef = doc(db, 'follows', followId);
  const targetRef = doc(db, 'profiles', params.targetProfile.uid);
  const myRef = doc(db, 'profiles', params.followerUid);

  const followSnap = await getDoc(followRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, followPath),
  );
  const targetSnap = await getDoc(targetRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, targetPath),
  );
  const mySnap = await getDoc(myRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, myPath),
  );

  const currentFollowersCount = targetSnap.exists()
    ? ((targetSnap.data() as CommunityProfileDoc).followersCount ?? 0)
    : 0;
  const currentFollowingCount = mySnap.exists()
    ? ((mySnap.data() as CommunityProfileDoc).followingCount ?? 0)
    : 0;

  const isCurrentlyFollowing = followSnap.exists();

  if (isCurrentlyFollowing) {
    try {
      await deleteDoc(followRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, followPath);
    }
    if (targetSnap.exists() && currentFollowersCount > 0) {
      try {
        await updateDoc(targetRef, {
          followersCount: currentFollowersCount - 1,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, targetPath);
      }
    }
    if (mySnap.exists() && currentFollowingCount > 0) {
      try {
        await updateDoc(myRef, {
          followingCount: currentFollowingCount - 1,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, myPath);
      }
    }
    return false;
  }

  const followDoc: CommunityFollowDoc = {
    id: followId,
    followerUid: params.followerUid,
    targetProfileId: params.targetProfile.uid,
    targetAccountType: params.targetProfile.accountType,
    isDemo: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(followRef, followDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, followPath);
  }

  if (targetSnap.exists()) {
    try {
      await updateDoc(targetRef, {
        followersCount: currentFollowersCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, targetPath);
    }
  }
  if (mySnap.exists()) {
    try {
      await updateDoc(myRef, {
        followingCount: currentFollowingCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, myPath);
    }
  }

  await createCommunityNotification({
    recipientUid: params.targetProfile.uid,
    actorUid: params.followerUid,
    actorName: params.followerName,
    type: 'follow',
    targetType: 'profile',
    targetId: params.followerUid,
    text: `${params.followerName} started following your profile.`,
    recipientSettings: params.targetProfile.notificationSettings,
  });

  return true;
}

export async function createCommunityGroup(params: {
  creatorUid: string;
  creatorName: string;
  name: string;
  category: CommunityGroupCategory;
  visibility: CommunityGroupVisibility;
  description: string;
  rulesText: string;
}): Promise<CommunityGroupDoc> {
  const groupId = makeCommunityDocId('grp');
  const nowIso = new Date().toISOString();
  const groupDoc: CommunityGroupDoc = {
    id: groupId,
    name: params.name.trim().slice(0, 100),
    category: params.category,
    visibility: params.visibility,
    description: params.description.trim().slice(0, 500),
    rulesText: params.rulesText.trim().slice(0, 1000),
    creatorUid: params.creatorUid,
    creatorName: params.creatorName.trim().slice(0, 120),
    memberCount: 1,
    isDemo: false,
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const membershipId = `${groupId}__${params.creatorUid}`;
  const membershipDoc: CommunityMembershipDoc = {
    id: membershipId,
    groupId,
    userId: params.creatorUid,
    userName: params.creatorName.trim().slice(0, 120),
    role: 'admin',
    status: 'active',
    invitedByUid: '',
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'groups', groupId), groupDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}`);
  }
  try {
    await setDoc(doc(db, 'memberships', membershipId), membershipDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `memberships/${membershipId}`);
  }
  return groupDoc;
}

export async function joinOrRequestCommunityGroup(params: {
  group: CommunityGroupDoc;
  userId: string;
  userName: string;
}): Promise<'active' | 'pending'> {
  if (params.group.visibility === 'invite_only') {
    throw new Error('This group is invite-only. A group admin must send you an invite.');
  }
  const membershipId = `${params.group.id}__${params.userId}`;
  const membershipPath = `memberships/${membershipId}`;
  const membershipRef = doc(db, 'memberships', membershipId);

  const existingSnap = await getDoc(membershipRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, membershipPath),
  );
  if (existingSnap.exists()) {
    const existing = existingSnap.data() as CommunityMembershipDoc;
    if (existing.status === 'active') return 'active';
    if (existing.status === 'pending') return 'pending';
    if (existing.status === 'invited') {
      await respondToGroupInvite({
        groupId: params.group.id,
        userId: params.userId,
        accept: true,
      });
      return 'active';
    }
  }

  const status: 'active' | 'pending' =
    params.group.visibility === 'public' ? 'active' : 'pending';

  const payload: CommunityMembershipDoc = {
    id: membershipId,
    groupId: params.group.id,
    userId: params.userId,
    userName: params.userName.trim().slice(0, 120),
    role: 'member',
    status,
    invitedByUid: '',
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(membershipRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, membershipPath);
  }

  if (status === 'active') {
    const groupPath = `groups/${params.group.id}`;
    const groupRef = doc(db, 'groups', params.group.id);
    const groupSnap = await getDoc(groupRef).catch((error) =>
      handleFirestoreError(error, OperationType.GET, groupPath),
    );
    if (groupSnap.exists()) {
      const count = (groupSnap.data() as CommunityGroupDoc).memberCount ?? 0;
      try {
        await updateDoc(groupRef, {
          memberCount: count + 1,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, groupPath);
      }
    }
    trackDailyStat('community_joined', { action: 'group_joined' });
  }
  return status;
}

export async function inviteMemberToGroup(params: {
  group: CommunityGroupDoc;
  inviterUid: string;
  inviterName: string;
  targetProfile: CommunityProfileDoc;
}): Promise<void> {
  const membershipId = `${params.group.id}__${params.targetProfile.uid}`;
  const membershipPath = `memberships/${membershipId}`;
  const membershipRef = doc(db, 'memberships', membershipId);

  const existingSnap = await getDoc(membershipRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, membershipPath),
  );
  if (existingSnap.exists()) {
    const existing = existingSnap.data() as CommunityMembershipDoc;
    if (existing.status === 'active') {
      throw new Error(`${params.targetProfile.realName} is already an active member.`);
    }
    if (existing.status === 'invited') {
      throw new Error(`${params.targetProfile.realName} already has a pending invite.`);
    }
    if (existing.status === 'pending') {
      await approveOrDeclineGroupRequest({ membership: existing, approve: true });
      return;
    }
  }

  const payload: CommunityMembershipDoc = {
    id: membershipId,
    groupId: params.group.id,
    userId: params.targetProfile.uid,
    userName: params.targetProfile.realName.trim().slice(0, 120),
    role: 'member',
    status: 'invited',
    invitedByUid: params.inviterUid,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(membershipRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, membershipPath);
  }

  await createCommunityNotification({
    recipientUid: params.targetProfile.uid,
    actorUid: params.inviterUid,
    actorName: params.inviterName,
    type: 'group_invite',
    targetType: 'group',
    targetId: params.group.id,
    text: `${params.inviterName} invited you to join "${params.group.name}".`,
    recipientSettings: params.targetProfile.notificationSettings,
  });
}

export async function respondToGroupInvite(params: {
  groupId: string;
  userId: string;
  accept: boolean;
}): Promise<void> {
  const membershipId = `${params.groupId}__${params.userId}`;
  const path = `memberships/${membershipId}`;

  if (params.accept) {
    try {
      await updateDoc(doc(db, 'memberships', membershipId), {
        status: 'active',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }

    const groupPath = `groups/${params.groupId}`;
    const groupRef = doc(db, 'groups', params.groupId);
    const groupSnap = await getDoc(groupRef).catch((error) =>
      handleFirestoreError(error, OperationType.GET, groupPath),
    );
    if (groupSnap.exists()) {
      const count = (groupSnap.data() as CommunityGroupDoc).memberCount ?? 0;
      try {
        await updateDoc(groupRef, {
          memberCount: count + 1,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, groupPath);
      }
    }
    trackDailyStat('community_joined', { action: 'invite_accepted' });
  } else {
    try {
      await deleteDoc(doc(db, 'memberships', membershipId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function approveOrDeclineGroupRequest(params: {
  membership: CommunityMembershipDoc;
  approve: boolean;
}): Promise<void> {
  const path = `memberships/${params.membership.id}`;
  if (params.approve) {
    try {
      await updateDoc(doc(db, 'memberships', params.membership.id), {
        status: 'active',
        role: params.membership.role,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }

    const groupPath = `groups/${params.membership.groupId}`;
    const groupRef = doc(db, 'groups', params.membership.groupId);
    const groupSnap = await getDoc(groupRef).catch((error) =>
      handleFirestoreError(error, OperationType.GET, groupPath),
    );
    if (groupSnap.exists()) {
      const count = (groupSnap.data() as CommunityGroupDoc).memberCount ?? 0;
      try {
        await updateDoc(groupRef, {
          memberCount: count + 1,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, groupPath);
      }
    }
    trackDailyStat('community_joined', { action: 'request_approved' });
  } else {
    try {
      await deleteDoc(doc(db, 'memberships', params.membership.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function leaveCommunityGroup(params: {
  membership: CommunityMembershipDoc;
}): Promise<void> {
  const path = `memberships/${params.membership.id}`;
  try {
    await deleteDoc(doc(db, 'memberships', params.membership.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  if (params.membership.status === 'active') {
    const groupPath = `groups/${params.membership.groupId}`;
    const groupRef = doc(db, 'groups', params.membership.groupId);
    const groupSnap = await getDoc(groupRef).catch((error) =>
      handleFirestoreError(error, OperationType.GET, groupPath),
    );
    if (groupSnap.exists()) {
      const count = (groupSnap.data() as CommunityGroupDoc).memberCount ?? 0;
      if (count > 0) {
        try {
          await updateDoc(groupRef, {
            memberCount: count - 1,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, groupPath);
        }
      }
    }
  }
}

export async function createCommunityPost(params: {
  authorUid: string;
  authorName: string;
  authorAccountType: CommunityAccountType;
  postType: CommunityPostType;
  topicId: CommunityTopicId;
  visibilityScope: 'campus' | 'group';
  groupId?: string;
  groupName?: string;
  title: string;
  body: string;
  linkUrl?: string;
  teammateKind?: CommunityTeammateKind;
  rolesNeeded?: string;
  achievementCategory?: CommunityAchievementCategory;
}): Promise<CommunityPostDoc> {
  const cleanUrl = sanitizeHttpUrl(params.linkUrl ?? '');
  const id = makeCommunityDocId('post');
  const nowIso = new Date().toISOString();

  const postDoc: CommunityPostDoc = {
    id,
    authorUid: params.authorUid,
    authorName: params.authorName.trim().slice(0, 120),
    authorAccountType: params.authorAccountType,
    postType: params.postType,
    topicId: params.topicId,
    visibilityScope: params.visibilityScope,
    groupId: params.visibilityScope === 'group' ? (params.groupId ?? '').slice(0, 128) : '',
    groupName: params.visibilityScope === 'group' ? (params.groupName ?? '').slice(0, 100) : '',
    title: params.title.trim().slice(0, 180),
    body: params.body.trim().slice(0, 2000),
    linkUrl: cleanUrl,
    teammateKind: params.postType === 'find_teammates' ? (params.teammateKind || 'project') : '',
    rolesNeeded:
      params.postType === 'find_teammates' ? (params.rolesNeeded ?? '').trim().slice(0, 200) : '',
    achievementCategory:
      params.postType === 'achievement' ? (params.achievementCategory || 'project') : '',
    facultyVerified: false,
    verifiedByFacultyUid: '',
    verifiedByFacultyName: '',
    sharedFromPostId: '',
    sharedPreview: '',
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    removed: false,
    isDemo: false,
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'posts', id), postDoc);
    trackDailyStat('community_post_created', { postType: params.postType });
    return postDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${id}`);
  }
}

export async function sharePostInPlatform(params: {
  sourcePost: CommunityPostDoc;
  authorUid: string;
  authorName: string;
  authorAccountType: CommunityAccountType;
  note: string;
  visibilityScope: 'campus' | 'group';
  groupId?: string;
  groupName?: string;
}): Promise<CommunityPostDoc> {
  const id = makeCommunityDocId('share');
  const nowIso = new Date().toISOString();
  const preview = `${params.sourcePost.authorName}: "${params.sourcePost.title}"`.slice(0, 300);

  const shareDoc: CommunityPostDoc = {
    id,
    authorUid: params.authorUid,
    authorName: params.authorName.trim().slice(0, 120),
    authorAccountType: params.authorAccountType,
    postType: params.sourcePost.linkUrl ? 'link' : 'discussion',
    topicId: params.sourcePost.topicId,
    visibilityScope: params.visibilityScope,
    groupId: params.visibilityScope === 'group' ? (params.groupId ?? '').slice(0, 128) : '',
    groupName: params.visibilityScope === 'group' ? (params.groupName ?? '').slice(0, 100) : '',
    title: `Shared: ${params.sourcePost.title}`.slice(0, 180),
    body:
      params.note.trim().slice(0, 1800) ||
      `Shared from ${params.sourcePost.authorName}'s post in Campus Community.`,
    linkUrl: params.sourcePost.linkUrl || '',
    teammateKind: '',
    rolesNeeded: '',
    achievementCategory: '',
    facultyVerified: false,
    verifiedByFacultyUid: '',
    verifiedByFacultyName: '',
    sharedFromPostId: params.sourcePost.id,
    sharedPreview: preview,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    removed: false,
    isDemo: false,
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'posts', id), shareDoc);
    trackDailyStat('community_post_created', { postType: 'shared_post' });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${id}`);
  }

  const srcPath = `posts/${params.sourcePost.id}`;
  const srcRef = doc(db, 'posts', params.sourcePost.id);
  const srcSnap = await getDoc(srcRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, srcPath),
  );
  if (srcSnap.exists()) {
    const shares = (srcSnap.data() as CommunityPostDoc).sharesCount ?? 0;
    try {
      await updateDoc(srcRef, {
        sharesCount: shares + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, srcPath);
    }
  }
  return shareDoc;
}

export async function toggleCommunityPostLike(params: {
  post: CommunityPostDoc;
  userId: string;
  userName: string;
  currentlyLiked: boolean;
  authorProfile?: CommunityProfileDoc;
}): Promise<boolean> {
  const likeId = `${params.post.id}__${params.userId}`;
  const likePath = `likes/${likeId}`;
  const postPath = `posts/${params.post.id}`;
  const likeRef = doc(db, 'likes', likeId);
  const postRef = doc(db, 'posts', params.post.id);

  const likeSnap = await getDoc(likeRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, likePath),
  );
  const postSnap = await getDoc(postRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, postPath),
  );
  const currentLikes = postSnap.exists()
    ? ((postSnap.data() as CommunityPostDoc).likesCount ?? 0)
    : params.post.likesCount;

  if (likeSnap.exists()) {
    try {
      await deleteDoc(likeRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, likePath);
    }
    if (postSnap.exists() && currentLikes > 0) {
      try {
        await updateDoc(postRef, {
          likesCount: currentLikes - 1,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, postPath);
      }
    }
    return false;
  }

  const likeDoc: CommunityLikeDoc = {
    id: likeId,
    postId: params.post.id,
    userId: params.userId,
    isDemo: false,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(likeRef, likeDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, likePath);
  }

  if (postSnap.exists()) {
    try {
      await updateDoc(postRef, {
        likesCount: currentLikes + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, postPath);
    }
  }

  await createCommunityNotification({
    recipientUid: params.post.authorUid,
    actorUid: params.userId,
    actorName: params.userName,
    type: 'like',
    targetType: 'post',
    targetId: params.post.id,
    text: `${params.userName} liked your post "${params.post.title.slice(0, 70)}".`,
    recipientSettings: params.authorProfile?.notificationSettings,
  });
  return true;
}

export async function loadCommentsForPost(
  postId: string,
  blockedUidSet: Set<string>,
): Promise<CommunityCommentDoc[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'comments'),
        where('postId', '==', postId),
        where('removed', '==', false),
      ),
    );
    return snap.docs
      .map((d) => d.data() as CommunityCommentDoc)
      .filter((c) => !blockedUidSet.has(c.authorUid))
      .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `comments?postId=${postId}`);
  }
}

export async function createCommunityComment(params: {
  post: CommunityPostDoc;
  authorUid: string;
  authorName: string;
  authorAccountType: CommunityAccountType;
  body: string;
  linkUrl?: string;
  postAuthorProfile?: CommunityProfileDoc;
}): Promise<CommunityCommentDoc> {
  const cleanUrl = sanitizeHttpUrl(params.linkUrl ?? '');
  const id = makeCommunityDocId('cmt');
  const nowIso = new Date().toISOString();

  const commentDoc: CommunityCommentDoc = {
    id,
    postId: params.post.id,
    authorUid: params.authorUid,
    authorName: params.authorName.trim().slice(0, 120),
    authorAccountType: params.authorAccountType,
    body: params.body.trim().slice(0, 800),
    linkUrl: cleanUrl,
    removed: false,
    isDemo: false,
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'comments', id), commentDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `comments/${id}`);
  }

  const postPath = `posts/${params.post.id}`;
  const postRef = doc(db, 'posts', params.post.id);
  const postSnap = await getDoc(postRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, postPath),
  );
  if (postSnap.exists()) {
    const currentComments = (postSnap.data() as CommunityPostDoc).commentsCount ?? 0;
    try {
      await updateDoc(postRef, {
        commentsCount: currentComments + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, postPath);
    }
  }

  await createCommunityNotification({
    recipientUid: params.post.authorUid,
    actorUid: params.authorUid,
    actorName: params.authorName,
    type: 'reply',
    targetType: 'post',
    targetId: params.post.id,
    text: `${params.authorName} replied to "${params.post.title.slice(0, 70)}".`,
    recipientSettings: params.postAuthorProfile?.notificationSettings,
  });
  return commentDoc;
}

export async function verifyAchievementByFaculty(params: {
  post: CommunityPostDoc;
  facultyUid: string;
  facultyName: string;
  facultyEmail: string;
  canWriteModerationLog: boolean;
}): Promise<void> {
  const path = `posts/${params.post.id}`;
  const nowIso = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'posts', params.post.id), {
      facultyVerified: true,
      verifiedByFacultyUid: params.facultyUid,
      verifiedByFacultyName: params.facultyName.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    if (params.canWriteModerationLog) {
      const logId = makeCommunityDocId('modlog');
      await setDoc(doc(db, 'moderation_log', logId), {
        id: logId,
        moderatorUid: params.facultyUid,
        moderatorEmail: params.facultyEmail.slice(0, 254),
        action: 'verify_faculty_achievement',
        targetType: 'post',
        targetId: params.post.id,
        note: `Verified achievement "${params.post.title.slice(0, 100)}" as ${params.facultyName}`.slice(
          0,
          400,
        ),
        createdAtIso: nowIso,
        createdAt: serverTimestamp(),
      });
    }
    await createCommunityNotification({
      recipientUid: params.post.authorUid,
      actorUid: params.facultyUid,
      actorName: params.facultyName,
      type: 'faculty_verification',
      targetType: 'post',
      targetId: params.post.id,
      text: `${params.facultyName} added "Verified by faculty" to "${params.post.title.slice(0, 60)}".`,
    });
    trackDailyStat('community_moderation_action', {
      action: 'verify_faculty_achievement',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markCommunityNotificationRead(
  uid: string,
  notificationId: string,
): Promise<void> {
  if (!isValidCommunityId(uid) || !isValidCommunityId(notificationId)) return;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `users/${uid}/notifications/${notificationId}`,
    );
  }
}

export async function markAllCommunityNotificationsRead(uid: string): Promise<number> {
  if (!isValidCommunityId(uid)) return 0;
  try {
    const unreadQuery = query(
      collection(db, 'users', uid, 'notifications'),
      where('read', '==', false),
    );
    const snap = await getDocs(unreadQuery);
    if (snap.empty) return 0;

    // Commit read: true updates in Firestore batches of up to 20 docs
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 20) {
      const chunk = docs.slice(i, i + 20);
      const batch = writeBatch(db);
      chunk.forEach((d) => {
        batch.update(d.ref, { read: true });
      });
      await batch.commit();
    }
    return docs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}

export async function blockCommunityUser(params: {
  blockerUid: string;
  targetUid: string;
  targetName: string;
}): Promise<CommunityBlockDoc> {
  const blockId = `${params.blockerUid}__${params.targetUid}`;
  const blockPath = `blocks/${blockId}`;
  const blockRef = doc(db, 'blocks', blockId);
  const existingBlock = await getDoc(blockRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, blockPath),
  );
  if (existingBlock.exists()) {
    return existingBlock.data() as CommunityBlockDoc;
  }

  const nowIso = new Date().toISOString();
  const blockDoc: CommunityBlockDoc = {
    id: blockId,
    blockerUid: params.blockerUid,
    blockedProfileId: params.targetUid,
    blockedName: params.targetName.trim().slice(0, 120),
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(blockRef, blockDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, blockPath);
  }

  // Clean up directional follow if present
  const followId = `${params.blockerUid}__${params.targetUid}`;
  const followPath = `follows/${followId}`;
  const followRef = doc(db, 'follows', followId);
  const followSnap = await getDoc(followRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, followPath),
  );
  if (followSnap.exists()) {
    try {
      await deleteDoc(followRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, followPath);
    }
  }
  return blockDoc;
}

export async function unblockCommunityUser(params: {
  blockerUid: string;
  targetUid: string;
}): Promise<void> {
  const blockId = `${params.blockerUid}__${params.targetUid}`;
  try {
    await deleteDoc(doc(db, 'blocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blocks/${blockId}`);
  }
}

export async function toggleMuteCommunityUser(params: {
  myProfile: CommunityProfileDoc;
  targetUid: string;
}): Promise<string[]> {
  const existing = new Set(params.myProfile.mutedUserIds);
  if (existing.has(params.targetUid)) {
    existing.delete(params.targetUid);
  } else {
    existing.add(params.targetUid);
  }
  const next = Array.from(existing).slice(0, 100);
  try {
    await updateDoc(doc(db, 'profiles', params.myProfile.uid), {
      mutedUserIds: next,
      updatedAt: serverTimestamp(),
    });
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${params.myProfile.uid}`);
  }
}

export async function submitCommunityReport(params: {
  reporterUid: string;
  targetType: CommunityReportTargetType;
  targetId: string;
  targetAuthorUid: string;
  reason: CommunityReportReason;
  details: string;
}): Promise<CommunityReportDoc> {
  const id = makeCommunityDocId('rpt');
  const nowIso = new Date().toISOString();
  const reportDoc: CommunityReportDoc = {
    id,
    reporterUid: params.reporterUid,
    targetType: params.targetType,
    targetId: params.targetId,
    targetAuthorUid: params.targetAuthorUid,
    reason: params.reason,
    details: params.details.trim().slice(0, 600),
    status: 'Open',
    resolutionNote: '',
    resolvedByUid: '',
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reports', id), reportDoc);
    trackDailyStat('community_report_submitted', { reason: params.reason });
    return reportDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

export async function moderatorResolveReport(params: {
  report: CommunityReportDoc;
  moderatorUid: string;
  moderatorEmail: string;
  resolutionStatus: 'Resolved' | 'Dismissed';
  resolutionNote: string;
  removeTargetContent: boolean;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const cleanNote =
    params.resolutionNote.trim().slice(0, 400) ||
    `${params.resolutionStatus} by moderator`;

  if (params.removeTargetContent) {
    if (params.report.targetType === 'post') {
      const postPath = `posts/${params.report.targetId}`;
      try {
        await updateDoc(doc(db, 'posts', params.report.targetId), {
          removed: true,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, postPath);
      }
      const removeLogId = makeCommunityDocId('modlog');
      try {
        await setDoc(doc(db, 'moderation_log', removeLogId), {
          id: removeLogId,
          moderatorUid: params.moderatorUid,
          moderatorEmail: params.moderatorEmail.slice(0, 254),
          action: 'remove_post',
          targetType: 'post',
          targetId: params.report.targetId,
          note: cleanNote,
          createdAtIso: nowIso,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `moderation_log/${removeLogId}`);
      }
    } else if (params.report.targetType === 'comment') {
      const commentPath = `comments/${params.report.targetId}`;
      try {
        await updateDoc(doc(db, 'comments', params.report.targetId), {
          removed: true,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, commentPath);
      }
      const removeLogId = makeCommunityDocId('modlog');
      try {
        await setDoc(doc(db, 'moderation_log', removeLogId), {
          id: removeLogId,
          moderatorUid: params.moderatorUid,
          moderatorEmail: params.moderatorEmail.slice(0, 254),
          action: 'remove_comment',
          targetType: 'comment',
          targetId: params.report.targetId,
          note: cleanNote,
          createdAtIso: nowIso,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `moderation_log/${removeLogId}`);
      }
    }
  }

  try {
    await updateDoc(doc(db, 'reports', params.report.id), {
      status: params.resolutionStatus,
      resolutionNote: cleanNote,
      resolvedByUid: params.moderatorUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.id}`);
  }

  const logId = makeCommunityDocId('modlog');
  try {
    await setDoc(doc(db, 'moderation_log', logId), {
      id: logId,
      moderatorUid: params.moderatorUid,
      moderatorEmail: params.moderatorEmail.slice(0, 254),
      action: params.resolutionStatus === 'Resolved' ? 'resolve_report' : 'dismiss_report',
      targetType: 'report',
      targetId: params.report.id,
      note: cleanNote,
      createdAtIso: nowIso,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `moderation_log/${logId}`);
  }
  if (params.removeTargetContent && params.report.targetType === 'post') {
    trackDailyStat('community_moderation_action', { action: 'remove_post' });
  } else if (params.removeTargetContent && params.report.targetType === 'comment') {
    trackDailyStat('community_moderation_action', { action: 'remove_comment' });
  }
  trackDailyStat('community_moderation_action', {
    action: params.resolutionStatus === 'Resolved' ? 'resolve_report' : 'dismiss_report',
  });
}
